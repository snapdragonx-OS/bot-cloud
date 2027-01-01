import { isOwnedBotLifecycleConflict, type DrizzleOwnedBotRepository } from '@bot-cloud/database';
import {
  createBotExecutionContext,
  type BotExecutionContext,
  type OwnedBotService,
  type OwnedBotSessionManager,
  type PairingMethod,
} from '@bot-cloud/server-core';

import type { InboundWhatsAppMessage } from '../transport/baileys.transport.js';
import { AuthStateIntegrityError, type EncryptedBotAuthStore } from '../auth/bot-auth-store.js';
import type { BotTransportRegistry } from '../transport/bot-transport-registry.js';
import type { ProviderIdentity } from '@bot-cloud/contracts';
import { isFreshInboundEvent } from '../inbound/inbound-freshness.js';
import { extractPhoneNumberFromBaileysIdentity } from '../transport/baileys.transport.js';

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_RETRY_DELAY_MS = 30_000;
const DEFAULT_PAIRING_TTL_MS = 120_000;

export interface OwnedBotRuntimeLease {
  acquire(botId: string): Promise<boolean>;
  isHeld(botId: string): boolean;
  release(botId: string): Promise<void>;
  releaseAll(): Promise<void>;
  setOnLost(handler: (botId: string, error: Error) => void | Promise<void>): void;
}

export class OwnedBotRuntimeService {
  private readonly reconnectAttempts = new Map<string, number>();
  private readonly reconnectRetryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly activeGenerations = new Map<string, number>();
  private readonly readyGenerations = new Map<string, number>();
  private readonly readyBoundariesMs = new Map<string, number>();
  private readonly generationVersions = new Map<string, Map<number, number>>();
  private readonly lifecycleQueues = new Map<string, Promise<unknown>>();
  private readonly pendingCredentialWrites = new Map<string, number>();
  private readonly readyAfterCredentialPersistence = new Map<string, number>();
  private shuttingDown = false;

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
      readonly onRevoked?: (botId: string) => void;
    } = {},
    private readonly onOperationalError: (error: Error, context: string) => void = () => undefined,
    private readonly isApiProcessReady: () => boolean = () => true,
    private readonly getApiProcessReadyBoundaryMs: () => number | undefined = () => 0,
    private readonly runtimeLease?: OwnedBotRuntimeLease,
  ) {
    this.runtimeLease?.setOnLost((botId, error) => this.handleRuntimeLeaseLost(botId, error));
  }

  private hasRuntimeLease(botId: string): boolean {
    return !this.runtimeLease || this.runtimeLease.isHeld(botId);
  }

  private async requireRuntimeLease(botId: string): Promise<void> {
    if (this.hasRuntimeLease(botId)) return;
    if (this.runtimeLease && (await this.runtimeLease.acquire(botId))) return;
    throw new Error(`OWN BOT "${botId}" is owned by another API instance.`);
  }

  private async handleRuntimeLeaseLost(botId: string, error: Error): Promise<void> {
    this.onOperationalError(
      new Error(`OWN BOT runtime lease was lost for ${botId}; local transport is being stopped.`, { cause: error }),
      'runtime-lease-lost',
    );
    try {
      await this.enqueueLifecycle(botId, async () => {
        await this.disposeSessionSafely(botId, 'runtime-lease-lost');
      });
    } catch (cleanupError) {
      this.onOperationalError(
        cleanupError instanceof Error ? cleanupError : new Error(`OWN BOT lease-loss cleanup failed for ${botId}.`),
        'runtime-lease-lost-cleanup',
      );
    }
  }

  async handleSessionCreated(botId: string, generation: number): Promise<void> {
    if (!this.hasRuntimeLease(botId)) throw new Error(`OWN BOT runtime lease is not held for "${botId}".`);
    this.activeGenerations.set(botId, generation);
    this.pendingCredentialWrites.delete(botId);
    this.readyAfterCredentialPersistence.delete(botId);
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
    readonly recordStatus: 'PAIRING' | 'CONNECTED';
    readonly sessionStatus: string;
    readonly pairingStatus?: string;
  }> {
    const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
    if (!record || record.id !== botId) throw new Error('Unauthorized: OWN BOT does not belong to this user.');
    const session = this.sessionManager.getSession(botId);
    const pairing = this.sessionManager.getPairing(botId);
    return {
      recordStatus: record.status,
      sessionStatus:
        session?.status === 'DISCONNECTED' || session?.status === 'STARTING'
          ? 'RECONNECTING'
          : session?.status === 'AUTH_FAILED'
            ? 'RECOVERY_REQUIRED'
            : session?.status === 'STOPPED'
              ? 'NOT_RUNNING'
              : (session?.status ?? 'NOT_RUNNING'),
      ...(pairing ? { pairingStatus: pairing.status } : {}),
    };
  }

  async recoverBot(userAccountId: string, botId: string): Promise<void> {
    await this.enqueueLifecycle(botId, async () => {
      const authorized = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!authorized || authorized.id !== botId) {
        throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      }
      await this.requireRuntimeLease(botId);
      const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!record || record.id !== botId) throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      const currentSession = this.sessionManager.getSession(botId);
      this.clearReconnectRetry(botId);
      if (currentSession?.status === 'CONNECTED' || currentSession?.status === 'STARTING') return;
      let stored: Awaited<ReturnType<EncryptedBotAuthStore['load']>>;
      try {
        stored = await this.authStore.load(botId);
      } catch (error) {
        if (!(error instanceof AuthStateIntegrityError) && currentSession?.status === 'DISCONNECTED') {
          this.scheduleReconnectRetry(botId);
        }
        throw error;
      }
      if (!stored) {
        throw new Error(
          'OWN BOT authentication state is unavailable. Revoke this bot before starting a new pairing lifecycle.',
        );
      }
      let creds: { readonly me?: { readonly id?: string } };
      try {
        creds = JSON.parse(stored.credsJson) as { readonly me?: { readonly id?: string } };
      } catch (error) {
        throw new AuthStateIntegrityError('Stored OWN BOT credentials are malformed.', { cause: error });
      }
      // Baileys QR-linked devices can legitimately have registered=false.
      // The persisted linked-device identity is the session-presence signal.
      if (!creds.me?.id) {
        throw new AuthStateIntegrityError('Stored OWN BOT credentials have no linked-device identity.');
      }
      try {
        await this.sessionManager.startSession(botId);
      } catch (error) {
        if (!(error instanceof AuthStateIntegrityError)) this.scheduleReconnectRetry(botId);
        throw error;
      }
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
    let leaseAcquired = !this.runtimeLease;
    try {
      if (this.runtimeLease && !(await this.runtimeLease.acquire(record.id))) {
        throw new Error(`OWN BOT "${record.id}" is owned by another API instance.`);
      }
      leaseAcquired = true;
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
      if (leaseAcquired) {
        try {
          await this.disposeSessionSafely(record.id, 'pairing-start-cleanup');
          await this.ownedBotService.abandonPairing({ userAccountId: input.userAccountId, botId: record.id });
        } catch {
          this.onOperationalError(
            new Error(`OWN BOT pairing cleanup failed for ${record.id}.`),
            'pairing-start-cleanup',
          );
        } finally {
          await this.runtimeLease?.release(record.id);
        }
      }
      throw error;
    }

    return { botId: record.id, expiresAt };
  }

  async cancelPairing(userAccountId: string, botId: string): Promise<void> {
    await this.enqueueLifecycle(botId, async () => {
      const authorized = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!authorized || authorized.id !== botId) {
        throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      }
      await this.requireRuntimeLease(botId);
      const record = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!record || record.id !== botId) {
        throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      }
      if (record.status !== 'PAIRING') {
        throw new Error('Only an incomplete pairing can be cancelled. Revoke a connected OWN BOT instead.');
      }

      // A pairing may outlive the process that created its in-memory timer/session.
      // Cancel it when present; otherwise dispose any stale adapter state and delete
      // the incomplete canonical identity so the USER can start a fresh pairing.
      if (this.sessionManager.getPairing(botId)?.status === 'PENDING') {
        await this.sessionManager.cancelPairing(botId);
      }
      this.activeGenerations.delete(botId);
      this.readyGenerations.delete(botId);
      this.readyBoundariesMs.delete(botId);
      this.generationVersions.delete(botId);
      this.reconnectAttempts.delete(botId);
      await this.disposeSessionSafely(botId, 'pairing-cancel-cleanup');
      await this.ownedBotService.abandonPairing({ userAccountId, botId });
      await this.runtimeLease?.release(botId);
    });
  }

  async revokeBot(userAccountId: string, botId: string): Promise<void> {
    const authorized = await this.ownedBotRepository.findByUserAccountId(userAccountId);
    if (!authorized) return;
    if (authorized.id !== botId) {
      throw new Error('Unauthorized: OWN BOT does not belong to this user.');
    }

    // Revoke inbound eligibility synchronously after ownership is verified.
    this.activeGenerations.delete(botId);
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    this.generationVersions.delete(botId);
    this.reconnectAttempts.delete(botId);

    await this.enqueueLifecycle(botId, async () => {
      await this.requireRuntimeLease(botId);
      const current = await this.ownedBotRepository.findByUserAccountId(userAccountId);
      if (!current) {
        await this.runtimeLease?.release(botId);
        return;
      }
      if (current.id !== botId) {
        throw new Error('Unauthorized: OWN BOT does not belong to this user.');
      }

      // Runtime routes and caches are removed even if the underlying socket close throws.
      await this.disposeSessionSafely(botId, 'revocation-transport-close');
      await this.ownedBotService.revoke({ userAccountId, botId });
      this.pairingCallbacks.onRevoked?.(botId);
      await this.runtimeLease?.release(botId);
    });
  }

  async restoreConnectedSessions(): Promise<{
    readonly restored: readonly string[];
    readonly abandoned: readonly string[];
    readonly failed: readonly string[];
  }> {
    const pendingPairings = await this.ownedBotRepository.listByStatus('PAIRING');
    const abandoned: string[] = [];
    const failed: string[] = [];

    // Pairing is provisional, not an established logical session. It cannot be
    // resumed after a process restart, so remove its canonical identity and auth
    // state before accepting new pairing requests.
    for (const bot of pendingPairings) {
      try {
        await this.enqueueLifecycle(bot.id, async () => {
          if (this.runtimeLease && !(await this.runtimeLease.acquire(bot.id))) return;
          const current = await this.ownedBotRepository.findByUserAccountId(bot.userAccountId);
          if (!current || current.id !== bot.id || current.status !== 'PAIRING') {
            await this.runtimeLease?.release(bot.id);
            return;
          }

          this.activeGenerations.delete(bot.id);
          this.readyGenerations.delete(bot.id);
          this.readyBoundariesMs.delete(bot.id);
          this.generationVersions.delete(bot.id);
          this.reconnectAttempts.delete(bot.id);
          await this.disposeSessionSafely(bot.id, 'startup-pairing-cleanup');
          await this.ownedBotService.abandonPairing({ userAccountId: bot.userAccountId, botId: bot.id });
          abandoned.push(bot.id);
          await this.runtimeLease?.release(bot.id);
        });
      } catch (error) {
        failed.push(bot.id);
        this.onOperationalError(
          error instanceof Error ? error : new Error(`OWN BOT pending pairing cleanup failed for ${bot.id}.`),
          'startup-pairing-cleanup',
        );
      }
    }

    const connected = await this.ownedBotRepository.listByStatus('CONNECTED');
    const restored: string[] = [];

    for (const bot of connected) {
      try {
        if (this.runtimeLease && !(await this.runtimeLease.acquire(bot.id))) continue;
        await this.sessionManager.startSession(bot.id);
        this.reconnectAttempts.set(bot.id, 0);
        restored.push(bot.id);
      } catch (error) {
        failed.push(bot.id);
        this.activeGenerations.delete(bot.id);
        this.readyGenerations.delete(bot.id);
        this.readyBoundariesMs.delete(bot.id);
        this.generationVersions.delete(bot.id);
        this.onOperationalError(
          error instanceof Error ? error : new Error(`OWN BOT restoration failed for ${bot.id}.`),
          'startup-restoration',
        );
        try {
          await this.disposeSessionSafely(bot.id, 'startup-restoration-cleanup');
        } catch (cleanupError) {
          this.onOperationalError(
            cleanupError instanceof Error
              ? cleanupError
              : new Error(`OWN BOT restoration cleanup failed for ${bot.id}.`),
            'startup-restoration-cleanup',
          );
        }
      }
    }

    return { restored, abandoned, failed };
  }

  async handleDisconnect(botId: string): Promise<'RECONNECTED' | 'SKIPPED' | 'MAX_RETRIES_EXCEEDED'> {
    if (!this.hasRuntimeLease(botId)) return 'SKIPPED';
    return this.enqueueLifecycle(botId, () => this.handleDisconnectNow(botId));
  }

  private async handleDisconnectNow(botId: string): Promise<'RECONNECTED' | 'SKIPPED' | 'MAX_RETRIES_EXCEEDED'> {
    const session = this.sessionManager.getSession(botId);
    if (!session || session.status === 'STOPPED' || session.status === 'AUTH_FAILED') {
      return 'SKIPPED';
    }

    this.activeGenerations.delete(botId);
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    this.generationVersions.delete(botId);

    let attempts = this.reconnectAttempts.get(botId) ?? 0;
    let lastReconnectError: unknown;
    while (attempts < MAX_RECONNECT_ATTEMPTS) {
      attempts += 1;
      this.reconnectAttempts.set(botId, attempts);
      try {
        await this.sessionManager.reconnectSession(botId);
        return 'RECONNECTED';
      } catch (error) {
        lastReconnectError = error;
        this.activeGenerations.delete(botId);
        this.readyGenerations.delete(botId);
        this.readyBoundariesMs.delete(botId);
        this.generationVersions.delete(botId);
        this.onOperationalError(
          error instanceof Error ? error : new Error('Unknown OWN BOT reconnect failure.'),
          'reconnect-attempt',
        );
      }
    }

    this.activeGenerations.delete(botId);
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    this.generationVersions.delete(botId);

    this.reconnectAttempts.delete(botId);
    if (lastReconnectError instanceof AuthStateIntegrityError) {
      // A corrupt record or key mismatch is not a transient transport outage.
      // Stop reconnect attempts, but preserve the logical bot and ciphertext.
      try {
        await this.sessionManager.handleAuthFailure(botId);
      } catch {
        await this.disposeSessionSafely(botId, 'auth-state-integrity-cleanup');
      }
      return 'MAX_RETRIES_EXCEEDED';
    }

    // Exhausting one bounded retry burst is not an authentication failure and
    // must not terminate the logical OWN BOT session. Keep encrypted auth state
    // untouched and schedule another reconnect burst.
    this.scheduleReconnectRetry(botId);
    return 'MAX_RETRIES_EXCEEDED';
  }

  async getGroupInviteInfoForOwnedBot(
    userAccountId: string,
    botId: string,
    code: string,
  ): Promise<{ readonly id?: string; readonly subject?: string; readonly joinApprovalMode?: boolean }> {
    const bot = await this.findByUserAccountId(userAccountId);
    if (!bot || bot.id !== botId) throw new Error('Akses tidak diizinkan');
    const session = this.sessionManager.getSession(bot.id);
    if (session?.status !== 'CONNECTED' || !this.hasRuntimeLease(bot.id)) {
      throw new Error('Session bot terputus');
    }
    const transport = this.registry.get(bot.id) as unknown as
      | {
          getGroupInviteInfo?: (c: string) => Promise<{
            readonly id?: string;
            readonly subject?: string;
            readonly joinApprovalMode?: boolean;
          }>;
        }
      | undefined;
    if (!transport?.getGroupInviteInfo) {
      throw new Error('Session bot terputus');
    }
    return transport.getGroupInviteInfo(code);
  }

  async acceptGroupInviteForOwnedBot(userAccountId: string, botId: string, code: string): Promise<string | undefined> {
    const bot = await this.findByUserAccountId(userAccountId);
    if (!bot || bot.id !== botId) throw new Error('Akses tidak diizinkan');
    const session = this.sessionManager.getSession(bot.id);
    if (session?.status !== 'CONNECTED' || !this.hasRuntimeLease(bot.id)) {
      throw new Error('Session bot terputus');
    }
    const transport = this.registry.get(bot.id) as unknown as
      | { acceptGroupInvite?: (c: string) => Promise<string | undefined> }
      | undefined;
    if (!transport?.acceptGroupInvite) {
      throw new Error('Session bot terputus');
    }
    return transport.acceptGroupInvite(code);
  }

  isOwnedBotConnected(_userAccountId: string, botId: string): boolean {
    const session = this.sessionManager.getSession(botId);
    return session?.status === 'CONNECTED' && this.hasRuntimeLease(botId);
  }

  async handleInboundMessage(message: InboundWhatsAppMessage): Promise<void> {
    if (message.botId === 'master-bot') {
      throw new Error('OWN BOT runtime cannot process master-bot messages.');
    }
    if (!message.isGroup) return;
    if (!this.isApiProcessReady() || !this.hasRuntimeLease(message.botId)) return;
    const generation = message.socketGeneration;
    if (generation === undefined || !this.isActiveGeneration(message.botId, generation)) return;
    if (this.readyGenerations.get(message.botId) !== generation) return;
    const botReadyBoundaryMs = this.readyBoundariesMs.get(message.botId);
    const processReadyBoundaryMs = this.getApiProcessReadyBoundaryMs();
    const effectiveReadyBoundaryMs =
      botReadyBoundaryMs === undefined || processReadyBoundaryMs === undefined
        ? undefined
        : Math.max(botReadyBoundaryMs, processReadyBoundaryMs);
    if (!isFreshInboundEvent(message.providerTimestampMs, effectiveReadyBoundaryMs)) return;
    const session = this.sessionManager.getSession(message.botId);
    if (session?.status !== 'CONNECTED') return;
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
    if (!this.hasRuntimeLease(botId) || !this.isActiveGeneration(botId, generation)) return;
    const pairing = this.sessionManager.getPairing(botId);
    if (pairing?.status === 'PENDING' && pairing.method === 'QR_CODE') {
      await this.pairingCallbacks.onQr?.(pairing.userAccountId, botId, qr);
    }
  }

  async handlePairingCode(botId: string, generation: number, code: string): Promise<void> {
    if (!this.hasRuntimeLease(botId) || !this.isActiveGeneration(botId, generation)) return;
    const pairing = this.sessionManager.getPairing(botId);
    if (pairing?.status === 'PENDING' && pairing.method === 'PAIRING_CODE') {
      await this.pairingCallbacks.onPairingCode?.(pairing.userAccountId, botId, code);
    }
  }

  handleCredentialsPersistencePending(botId: string, generation: number): void {
    if (!this.hasRuntimeLease(botId) || !this.isActiveGeneration(botId, generation)) return;
    const count = this.pendingCredentialWrites.get(botId) ?? 0;
    this.pendingCredentialWrites.set(botId, count + 1);
    if (this.readyGenerations.get(botId) === generation) {
      this.readyAfterCredentialPersistence.set(botId, generation);
      this.readyGenerations.delete(botId);
      this.readyBoundariesMs.delete(botId);
    }
  }

  handleCredentialsPersisted(botId: string, generation: number): void {
    if (!this.hasRuntimeLease(botId) || !this.isActiveGeneration(botId, generation)) return;
    const remaining = Math.max(0, (this.pendingCredentialWrites.get(botId) ?? 1) - 1);
    if (remaining > 0) this.pendingCredentialWrites.set(botId, remaining);
    else this.pendingCredentialWrites.delete(botId);
    if (remaining > 0 || this.readyAfterCredentialPersistence.get(botId) !== generation) return;
    this.readyAfterCredentialPersistence.delete(botId);
    if (this.sessionManager.getSession(botId)?.status !== 'CONNECTED') return;
    this.readyBoundariesMs.set(botId, Date.now());
    this.readyGenerations.set(botId, generation);
  }

  async handleConnection(
    botId: string,
    generation: number,
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: ProviderIdentity,
    verifiedPhoneNumber?: string,
  ): Promise<void> {
    if (!this.hasRuntimeLease(botId) || !this.isActiveGeneration(botId, generation)) return;
    // Revoke inbound eligibility synchronously; do not wait behind lifecycle/database work.
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    await this.enqueueLifecycle(botId, () =>
      this.handleConnectionNow(botId, generation, state, identity, verifiedPhoneNumber),
    );
  }

  private async handleConnectionNow(
    botId: string,
    generation: number,
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: ProviderIdentity,
    verifiedPhoneNumber?: string,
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
        if (record.status === 'PAIRING') {
          try {
            await this.disposeSessionSafely(botId, 'open-without-identity-cleanup');
            await this.ownedBotService.abandonPairing({ userAccountId: record.userAccountId, botId });
            await this.runtimeLease?.release(botId);
          } catch {
            this.onOperationalError(
              new Error(`OWN BOT identity-less pairing cleanup failed for ${botId}.`),
              'open-without-identity-cleanup',
            );
          }
        }
        throw new Error(`OWN BOT socket "${botId}" opened without provider identity.`);
      }
      const phone = verifiedPhoneNumber ?? extractPhoneNumberFromBaileysIdentity(identity.value);
      if (!phone || !/^\+[1-9]\d{7,14}$/.test(phone)) {
        this.sessionManager.failPairing(botId);
        await this.stopForLifecycleFailure(
          botId,
          generation,
          `OWN BOT verified phone number is unavailable or invalid for ${botId}.`,
        );
        if (record.status === 'PAIRING') {
          try {
            await this.disposeSessionSafely(botId, 'open-without-verified-phone-cleanup');
            await this.ownedBotService.abandonPairing({ userAccountId: record.userAccountId, botId });
            await this.runtimeLease?.release(botId);
          } catch {
            this.onOperationalError(
              new Error(`OWN BOT phone-verification cleanup failed for ${botId}.`),
              'open-without-verified-phone-cleanup',
            );
          }
        }
        throw new Error(`OWN BOT socket "${botId}" opened without a verified E.164 phone number.`);
      }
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
          verifiedPhoneNumber: phone,
          expectedLifecycleVersion: lifecycleVersion,
        });
        if (!this.isActiveGeneration(botId, generation)) return;
        if ((this.pendingCredentialWrites.get(botId) ?? 0) > 0) {
          this.readyAfterCredentialPersistence.set(botId, generation);
        } else {
          this.readyBoundariesMs.set(botId, Date.now());
          this.readyGenerations.set(botId, generation);
        }
        this.reconnectAttempts.delete(botId);
        this.clearReconnectRetry(botId);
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
        if (record.status === 'PAIRING') {
          try {
            await this.disposeSessionSafely(botId, 'connection-cleanup');
            await this.ownedBotService.abandonPairing({ userAccountId: record.userAccountId, botId });
            await this.runtimeLease?.release(botId);
          } catch {
            this.onOperationalError(
              new Error(`OWN BOT pairing persistence cleanup failed for ${botId}.`),
              'connection-cleanup',
            );
          }
        }
        throw new Error(`OWN BOT connection state could not be persisted for "${botId}".`);
      }
      return;
    }
    if (state === 'close') {
      if (!this.isActiveGeneration(botId, generation)) return;
      if (this.sessionManager.getSession(botId)?.status === 'STOPPED') return;
      // Old socket callbacks become stale before reconnect can create a new generation.
      this.activeGenerations.delete(botId);
      this.sessionManager.markDisconnected(botId);
      const outcome = await this.handleDisconnectNow(botId);
      if (outcome === 'MAX_RETRIES_EXCEEDED') {
        this.onOperationalError(new Error(`OWN BOT reconnect attempts exhausted for ${botId}.`), 'reconnect-exhausted');
        if (record.status === 'PAIRING') {
          await this.disposeSessionSafely(botId, 'reconnect-pairing-cleanup');
          await this.ownedBotService.abandonPairing({ userAccountId: record.userAccountId, botId });
          await this.runtimeLease?.release(botId);
        }
      }
    }
    if (state === 'auth_failed') {
      if (!this.isActiveGeneration(botId, generation)) return;
      this.clearReconnectRetry(botId);
      this.activeGenerations.delete(botId);
      try {
        await this.sessionManager.handleAuthFailure(botId);
      } catch {
        await this.disposeSessionSafely(botId, 'auth-failure-cleanup');
      }
      if (record.status === 'PAIRING') {
        await this.disposeSessionSafely(botId, 'auth-failed-pairing-cleanup');
        await this.ownedBotService.abandonPairing({ userAccountId: record.userAccountId, botId });
        await this.runtimeLease?.release(botId);
      }
    }
  }

  async handlePairingExpired(pairing: {
    readonly botId: string;
    readonly userAccountId: string;
    readonly lifecycleVersion?: number;
  }): Promise<void> {
    await this.enqueueLifecycle(pairing.botId, async () => {
      if (!this.hasRuntimeLease(pairing.botId)) return;
      const record = await this.ownedBotRepository.findByUserAccountId(pairing.userAccountId);
      if (!record || record.id !== pairing.botId) {
        await this.runtimeLease?.release(pairing.botId);
        return;
      }
      if (record.status !== 'PAIRING') return;
      await this.disposeSessionSafely(pairing.botId, 'pairing-expiry-cleanup');
      await this.ownedBotService.abandonPairing({ userAccountId: pairing.userAccountId, botId: pairing.botId });
      await this.runtimeLease?.release(pairing.botId);
    });
  }

  private scheduleReconnectRetry(botId: string): void {
    if (this.reconnectRetryTimers.has(botId)) return;
    const timer = setTimeout(() => {
      this.reconnectRetryTimers.delete(botId);
      void this.handleDisconnect(botId).catch((error: unknown) => {
        this.onOperationalError(
          error instanceof Error ? error : new Error(`OWN BOT scheduled reconnect failed for ${botId}.`),
          'scheduled-reconnect',
        );
      });
    }, RECONNECT_RETRY_DELAY_MS);
    this.reconnectRetryTimers.set(botId, timer);
  }

  private clearReconnectRetry(botId: string): void {
    const timer = this.reconnectRetryTimers.get(botId);
    if (timer !== undefined) clearTimeout(timer);
    this.reconnectRetryTimers.delete(botId);
  }

  private async disposeSessionSafely(botId: string, operation: string): Promise<void> {
    this.clearReconnectRetry(botId);
    this.activeGenerations.delete(botId);
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    this.generationVersions.delete(botId);
    this.reconnectAttempts.delete(botId);
    this.pendingCredentialWrites.delete(botId);
    this.readyAfterCredentialPersistence.delete(botId);
    try {
      await this.sessionManager.disposeSession(botId);
    } catch (error) {
      this.onOperationalError(
        new Error(`OWN BOT ${operation} transport disposal failed for ${botId}; cleanup remains incomplete.`, {
          cause: error,
        }),
        operation,
      );
      throw error;
    }
  }

  private isActiveGeneration(botId: string, generation: number): boolean {
    return this.activeGenerations.get(botId) === generation;
  }

  private async stopForLifecycleFailure(botId: string, generation: number, message: string): Promise<void> {
    if (!this.isActiveGeneration(botId, generation)) return;
    this.clearReconnectRetry(botId);
    this.activeGenerations.delete(botId);
    this.readyGenerations.delete(botId);
    this.readyBoundariesMs.delete(botId);
    this.generationVersions.delete(botId);
    this.reconnectAttempts.delete(botId);
    try {
      await this.sessionManager.stopSession(botId);
    } catch {
      await this.disposeSessionSafely(botId, 'lifecycle-failure-cleanup');
      this.onOperationalError(new Error(message), 'lifecycle-cleanup');
    }
  }

  private async enqueueLifecycle<T>(botId: string, operation: () => Promise<T>): Promise<T> {
    if (this.shuttingDown) throw new Error('OWN BOT runtime is shutting down.');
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
    for (const status of ['PAIRING', 'CONNECTED'] as const) {
      const found = (await this.ownedBotRepository.listByStatus(status)).find((bot) => bot.id === botId);
      if (found) return found;
    }
    return undefined;
  }

  async shutdown(): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;
    for (const timer of this.reconnectRetryTimers.values()) clearTimeout(timer);
    this.reconnectRetryTimers.clear();
    this.readyGenerations.clear();
    this.readyBoundariesMs.clear();
    this.activeGenerations.clear();
    // Let lifecycle operations already accepted finish while ownership is still held.
    await Promise.allSettled([...this.lifecycleQueues.values()]);
    this.registry.stopAll();
    this.pendingCredentialWrites.clear();
    this.readyAfterCredentialPersistence.clear();
    await this.runtimeLease?.releaseAll();
  }
}
