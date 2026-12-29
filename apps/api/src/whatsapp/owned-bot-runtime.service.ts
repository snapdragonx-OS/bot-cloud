import { isOwnedBotLifecycleConflict, type DrizzleOwnedBotRepository } from '@bot-cloud/database';
import {
  createBotExecutionContext,
  type BotExecutionContext,
  type OwnedBotService,
  type OwnedBotSessionManager,
  type PairingMethod,
} from '@bot-cloud/server-core';

import type { InboundWhatsAppMessage } from './baileys.transport.js';
import type { EncryptedBotAuthStore } from './bot-auth-store.js';
import type { BotTransportRegistry } from './bot-transport-registry.js';
import type { ProviderIdentity } from '@bot-cloud/contracts';
import { isFreshInboundEvent } from './inbound-freshness.js';

const MAX_RECONNECT_ATTEMPTS = 3;
const DEFAULT_PAIRING_TTL_MS = 120_000;

export class OwnedBotRuntimeService {
  private readonly reconnectAttempts = new Map<string, number>();
  private readonly activeGenerations = new Map<string, number>();
  private readonly readyGenerations = new Map<string, number>();
  private readonly readyBoundariesMs = new Map<string, number>();
  private readonly generationVersions = new Map<string, Map<number, number>>();
  /** Serialisasi ini berlaku per proses; deployment multi-instance memerlukan distributed lock/lease. */
  private readonly lifecycleQueues = new Map<string, Promise<unknown>>();

  constructor(
    private readonly ownedBotService: OwnedBotService,
    private readonly ownedBotRepository: Pick<
      DrizzleOwnedBotRepository,
      'listByStatus' | 'findByUserAccountId' | 'claimLifecycleVersion'
    >,
    private readonly sessionManager: OwnedBotSessionManager,
    private readonly registry: BotTransportRegistry,
    private readonly authStore: EncryptedBotAuthStore,
    private readonly onInboundExecution: (
      context: BotExecutionContext,
      message: InboundWhatsAppMessage,
    ) => Promise<void>,
    private readonly pairingCallbacks: {
      readonly onQr?: (userAccountId: string, botId: string, qr: string) => Promise<void>;
      readonly onPairingCode?: (userAccountId: string, botId: string, code: string) => Promise<void>;
    } = {},
    private readonly onOperationalError: (error: Error, context: string) => void = () => undefined,
    private readonly isApiProcessReady: () => boolean = () => true,
    private readonly getApiProcessReadyBoundaryMs: () => number | undefined = () => 0,
  ) {}

  async handleSessionCreated(botId: string, generation: number): Promise<void> {
    this.activeGenerations.set(botId, generation);
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    try {
      const lifecycleVersion = await this.ownedBotRepository.claimLifecycleVersion(botId);
      const versions = new Map<number, number>();
      versions.set(generation, lifecycleVersion);
      this.generationVersions.set(botId, versions);
      this.sessionManager.setPairingLifecycleVersion(botId, lifecycleVersion);
    } catch (error) {
      if (this.activeGenerations.get(botId) === generation) this.activeGenerations.delete(botId);
      throw error;
    }
  }

  async findByUserAccountId(userAccountId: string) {
    return this.ownedBotRepository.findByUserAccountId(userAccountId);
  }

  async getBotStatus(
    userAccountId: string,
    botId: string,
  ): Promise<{
    readonly recordStatus: 'PAIRING' | 'CONNECTED' | 'DISCONNECTED';
    readonly sessionStatus: string;
    readonly pairingStatus?: string;
  }> {
    const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
    if (!record || record.id !== botId) throw new Error('Unauthorized: OWN BOT does not belong to this user.');
    const session = this.sessionManager.getSession(botId);
    const pairing = this.sessionManager.getPairing(botId);
    return {
      recordStatus: record.status,
      sessionStatus: session?.status ?? 'NOT_RUNNING',
      ...(pairing ? { pairingStatus: pairing.status } : {}),
    };
  }

  async recoverBot(userAccountId: string, botId: string): Promise<void> {
    await this.enqueueLifecycle(botId, async () => {
      const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!record || record.id !== botId) throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      const stored = await this.authStore.load(botId);
      if (!stored) throw new Error('No saved OWN BOT credentials. Start pairing again.');
      const creds = JSON.parse(stored.credsJson) as { readonly registered?: boolean };
      if (!creds.registered) throw new Error('OWN BOT credentials are not paired. Start pairing again.');
      await this.sessionManager.startSession(botId);
    });
  }

  async requestDualPairing(input: {
    readonly userAccountId: string;
    readonly phoneNumber?: string;
    readonly method: PairingMethod;
    readonly now?: Date;
  }): Promise<{ readonly botId: string; readonly expiresAt: Date }> {
    const now = input.now ?? new Date();
    const record = await this.ownedBotService.requestPairing({
      userAccountId: input.userAccountId,
      ...(input.phoneNumber ? { phoneNumber: input.phoneNumber } : {}),
      now,
    });

    const expiresAt = new Date(now.getTime() + DEFAULT_PAIRING_TTL_MS);
    try {
      await this.enqueueLifecycle(record.id, () =>
        this.sessionManager.startPairing({
          botId: record.id,
          userAccountId: input.userAccountId,
          method: input.method,
          ...(record.lifecycleVersion !== undefined ? { lifecycleVersion: record.lifecycleVersion } : {}),
          ...(input.phoneNumber ? { phoneNumber: input.phoneNumber } : {}),
          expiresAt,
        }),
      );
    } catch (error) {
      try {
        await this.ownedBotService.disconnect({
          userAccountId: input.userAccountId,
          ...(record.lifecycleVersion !== undefined ? { expectedLifecycleVersion: record.lifecycleVersion } : {}),
        });
      } catch {
        this.onOperationalError(new Error(`OWN BOT pairing cleanup failed for ${record.id}.`), 'pairing-start-cleanup');
      }
      throw error;
    }

    return { botId: record.id, expiresAt };
  }

  async cancelPairing(userAccountId: string, botId: string): Promise<void> {
    await this.enqueueLifecycle(botId, async () => {
      const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!record || record.id !== botId) {
        throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      }
      await this.sessionManager.cancelPairing(botId);
      await this.ownedBotService.disconnect({
        userAccountId,
        ...(record.lifecycleVersion !== undefined ? { expectedLifecycleVersion: record.lifecycleVersion } : {}),
      });
    });
  }

  async disconnectBot(userAccountId: string, botId: string): Promise<void> {
    await this.enqueueLifecycle(botId, async () => {
      const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!record || record.id !== botId) {
        throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      }
      this.reconnectAttempts.delete(botId);
      await this.sessionManager.stopSession(botId);
      await this.ownedBotService.disconnect({ userAccountId });
      await this.authStore.revoke(botId);
    });
  }

  async restoreConnectedSessions(): Promise<{
    readonly restored: readonly string[];
    readonly failed: readonly string[];
  }> {
    const connected = await this.ownedBotRepository.listByStatus('CONNECTED');
    const restored: string[] = [];
    const failed: string[] = [];

    for (const bot of connected) {
      try {
        await this.sessionManager.startSession(bot.id);
        this.reconnectAttempts.set(bot.id, 0);
        restored.push(bot.id);
      } catch {
        failed.push(bot.id);
        this.onOperationalError(new Error(`OWN BOT restoration failed for ${bot.id}.`), 'startup-restoration');
        this.onOperationalError(
          new Error(`OWN BOT restoration cleanup failed for ${bot.id}.`),
          'startup-restoration-cleanup',
        );
      }
    }

    return { restored, failed };
  }

  async handleDisconnect(botId: string): Promise<'RECONNECTED' | 'SKIPPED' | 'MAX_RETRIES_EXCEEDED'> {
    return this.enqueueLifecycle(botId, () => this.handleDisconnectNow(botId));
  }

  private async handleDisconnectNow(botId: string): Promise<'RECONNECTED' | 'SKIPPED' | 'MAX_RETRIES_EXCEEDED'> {
    const session = this.sessionManager.getSession(botId);
    if (!session || session.status === 'STOPPED' || session.status === 'AUTH_FAILED') {
      return 'SKIPPED';
    }

    const attempts = this.reconnectAttempts.get(botId) ?? 0;
    if (attempts >= MAX_RECONNECT_ATTEMPTS) {
      await this.sessionManager.handleAuthFailure(botId);
      return 'MAX_RETRIES_EXCEEDED';
    }

    this.reconnectAttempts.set(botId, attempts + 1);
    await this.sessionManager.reconnectSession(botId);
    return 'RECONNECTED';
  }

  async handleInboundMessage(message: InboundWhatsAppMessage): Promise<void> {
    if (message.botId === 'master-bot') {
      throw new Error('OWN BOT runtime cannot process master-bot messages.');
    }
    if (!this.isApiProcessReady()) {
      throw new Error('API process is not READY; OWN BOT inbound message rejected.');
    }
    const generation = message.socketGeneration;
    if (generation === undefined || !this.isActiveGeneration(message.botId, generation)) {
      throw new Error(`OWN BOT "${message.botId}" inbound event belongs to an inactive socket generation.`);
    }
    if (this.readyGenerations.get(message.botId) !== generation) {
      throw new Error(`OWN BOT "${message.botId}" is not READY; inbound message rejected.`);
    }
    const botReadyBoundaryMs = this.readyBoundariesMs.get(message.botId);
    const processReadyBoundaryMs = this.getApiProcessReadyBoundaryMs();
    const effectiveReadyBoundaryMs =
      botReadyBoundaryMs === undefined || processReadyBoundaryMs === undefined
        ? undefined
        : Math.max(botReadyBoundaryMs, processReadyBoundaryMs);
    if (!isFreshInboundEvent(message.providerTimestampMs, effectiveReadyBoundaryMs)) {
      throw new Error(
        `OWN BOT "${message.botId}" inbound event is stale or its provider timestamp is unavailable; message rejected.`,
      );
    }
    const session = this.sessionManager.getSession(message.botId);
    if (session?.status !== 'CONNECTED') {
      throw new Error(`OWN BOT "${message.botId}" is not READY; inbound message rejected.`);
    }
    const sender = this.registry.get(message.botId);
    if (!sender) {
      throw new Error(`No active transport registered for OWN BOT "${message.botId}".`);
    }

    const context = createBotExecutionContext({
      botId: message.botId,
      botKind: 'OWN_BOT',
      chatJid: message.chatJid,
      isGroup: message.isGroup,
      sender: message.sender,
      ...(message.participantIdentity ? { participantIdentity: message.participantIdentity } : {}),
      outboundSender: sender,
    });

    await this.onInboundExecution(context, message);
  }

  async handlePairingQr(botId: string, generation: number, qr: string): Promise<void> {
    if (!this.isActiveGeneration(botId, generation)) return;
    const pairing = this.sessionManager.getPairing(botId);
    if (pairing?.status === 'PENDING' && pairing.method === 'QR_CODE') {
      await this.pairingCallbacks.onQr?.(pairing.userAccountId, botId, qr);
    }
  }

  async handlePairingCode(botId: string, generation: number, code: string): Promise<void> {
    if (!this.isActiveGeneration(botId, generation)) return;
    const pairing = this.sessionManager.getPairing(botId);
    if (pairing?.status === 'PENDING' && pairing.method === 'PAIRING_CODE') {
      await this.pairingCallbacks.onPairingCode?.(pairing.userAccountId, botId, code);
    }
  }

  async handleConnection(
    botId: string,
    generation: number,
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: ProviderIdentity,
  ): Promise<void> {
    if (!this.isActiveGeneration(botId, generation)) return;
    // Revoke inbound eligibility synchronously; do not wait behind lifecycle/database work.
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    await this.enqueueLifecycle(botId, () => this.handleConnectionNow(botId, generation, state, identity));
  }

  private async handleConnectionNow(
    botId: string,
    generation: number,
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: ProviderIdentity,
  ): Promise<void> {
    if (!this.isActiveGeneration(botId, generation)) return;
    // READY is granted only after the open transition has been persisted successfully.
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    const pairing = this.sessionManager.getPairing(botId);
    const lifecycleVersion = this.generationVersions.get(botId)?.get(generation);
    const record = await this.findRecordByBotId(botId);
    if (!record) return;
    if (!this.isActiveGeneration(botId, generation)) return;
    if (lifecycleVersion === undefined) return;
    if (state === 'open') {
      if (!identity) {
        if (!this.isActiveGeneration(botId, generation)) return;
        this.sessionManager.failPairing(botId);
        await this.stopForLifecycleFailure(
          botId,
          generation,
          `OWN BOT socket ${botId} opened without provider identity.`,
        );
        if (!this.isActiveGeneration(botId, generation)) return;
        try {
          if (!this.isActiveGeneration(botId, generation)) return;
          await this.ownedBotService.disconnect({
            userAccountId: record.userAccountId,
            expectedLifecycleVersion: lifecycleVersion,
          });
        } catch {
          this.onOperationalError(
            new Error(`OWN BOT identity-less open cleanup failed for ${botId}.`),
            'open-without-identity-cleanup',
          );
        }
        throw new Error(`OWN BOT socket "${botId}" opened without provider identity.`);
      }
      const phone = identity.value.split('@')[0] ?? '';
      try {
        if (!this.isActiveGeneration(botId, generation)) return;
        if (pairing?.status === 'PENDING') this.sessionManager.completePairing(botId);
        else if (pairing && pairing.status !== 'COMPLETED') {
          throw new Error(`Pairing session for "${botId}" is ${pairing.status}.`);
        }
        if (!this.isActiveGeneration(botId, generation)) return;
        this.sessionManager.markConnected(botId, this.registry.get(botId));
        if (!this.isActiveGeneration(botId, generation)) return;
        await this.ownedBotService.markConnected({
          botId,
          userAccountId: record.userAccountId,
          providerIdentity: identity,
          verifiedPhoneNumber: phone.startsWith('+') ? phone : `+${phone}`,
          expectedLifecycleVersion: lifecycleVersion,
        });
        if (!this.isActiveGeneration(botId, generation)) return;
        this.readyBoundariesMs.set(botId, Date.now());
        this.readyGenerations.set(botId, generation);
        this.reconnectAttempts.delete(botId);
      } catch (error) {
        if (isOwnedBotLifecycleConflict(error)) {
          this.onOperationalError(
            new Error(`OWN BOT stale lifecycle write rejected for ${botId}.`),
            'stale-lifecycle-write',
          );
          return;
        }
        if (!this.isActiveGeneration(botId, generation)) return;
        this.sessionManager.failPairing(botId);
        await this.stopForLifecycleFailure(botId, generation, `OWN BOT connection cleanup failed for ${botId}.`);
        if (!this.isActiveGeneration(botId, generation)) return;
        try {
          if (!this.isActiveGeneration(botId, generation)) return;
          await this.ownedBotService.disconnect({
            userAccountId: record.userAccountId,
            expectedLifecycleVersion: lifecycleVersion,
          });
        } catch {
          this.onOperationalError(
            new Error(`OWN BOT connection persistence cleanup failed for ${botId}.`),
            'connection-cleanup',
          );
        }
        throw new Error(`OWN BOT connection state could not be persisted for "${botId}".`);
      }
      return;
    }
    if (state === 'close') {
      try {
        if (!this.isActiveGeneration(botId, generation)) return;
        if (this.sessionManager.getSession(botId)?.status === 'STOPPED') return;
        this.sessionManager.markDisconnected(botId);
        if (!this.isActiveGeneration(botId, generation)) return;
        await this.ownedBotService.disconnect({
          userAccountId: record.userAccountId,
          expectedLifecycleVersion: lifecycleVersion,
        });
        if (!this.isActiveGeneration(botId, generation)) return;
        this.registry.stop(botId);
      } catch (error) {
        if (isOwnedBotLifecycleConflict(error)) {
          this.onOperationalError(
            new Error(`OWN BOT stale lifecycle write rejected for ${botId}.`),
            'stale-lifecycle-write',
          );
          return;
        }
        throw error;
      }
    }
    if (state === 'auth_failed') {
      try {
        if (!this.isActiveGeneration(botId, generation)) return;
        await this.sessionManager.handleAuthFailure(botId);
        if (!this.isActiveGeneration(botId, generation)) return;
        await this.ownedBotService.disconnect({
          userAccountId: record.userAccountId,
          expectedLifecycleVersion: lifecycleVersion,
        });
      } catch (error) {
        if (isOwnedBotLifecycleConflict(error)) {
          this.onOperationalError(
            new Error(`OWN BOT stale lifecycle write rejected for ${botId}.`),
            'stale-lifecycle-write',
          );
          return;
        }
        throw error;
      }
    }
  }

  async handlePairingExpired(pairing: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly lifecycleVersion?: number;
  }): Promise<void> {
    await this.enqueueLifecycle(pairing.botId, async () => {
      const record = await this.ownedBotRepository.findByUserAccountId(pairing.userAccountId);
      if (record?.id !== pairing.botId) return;
      await this.ownedBotService.disconnect({
        userAccountId: pairing.userAccountId,
        ...(pairing.lifecycleVersion !== undefined ? { expectedLifecycleVersion: pairing.lifecycleVersion } : {}),
      });
    });
  }

  private isActiveGeneration(botId: string, generation: number): boolean {
    return this.activeGenerations.get(botId) === generation;
  }

  private async stopForLifecycleFailure(botId: string, generation: number, message: string): Promise<void> {
    if (!this.isActiveGeneration(botId, generation)) return;
    try {
      await this.sessionManager.stopSession(botId);
    } catch {
      this.onOperationalError(new Error(message), 'lifecycle-cleanup');
    }
  }

  private async enqueueLifecycle<T>(botId: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.lifecycleQueues.get(botId) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(operation);
    this.lifecycleQueues.set(botId, current);
    try {
      return await current;
    } finally {
      if (this.lifecycleQueues.get(botId) === current) this.lifecycleQueues.delete(botId);
    }
  }

  private async findRecordByBotId(botId: string) {
    for (const status of ['PAIRING', 'CONNECTED', 'DISCONNECTED'] as const) {
      const found = (await this.ownedBotRepository.listByStatus(status)).find((bot) => bot.id === botId);
      if (found) return found;
    }
    return undefined;
  }

  async shutdown(): Promise<void> {
    this.readyGenerations.clear();
    this.readyBoundariesMs.clear();
    this.activeGenerations.clear();
    this.registry.stopAll();
  }
}
