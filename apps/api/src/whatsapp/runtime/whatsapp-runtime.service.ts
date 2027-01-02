import { randomUUID } from 'node:crypto';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { RuntimeEnvironment } from '@bot-cloud/config';
import type { BotOutboundSender, GroupAdministration } from '@bot-cloud/contracts';
import { resolveMasterBotLegacyAuthDirectories } from '../auth/master-bot-auth-paths.js';
import {
  createDatabaseClient,
  DrizzleBotAuthStateRepository,
  DrizzleOutboundDeliveryReceiptRepository,
  DrizzleOwnedBotRepository,
  DrizzlePendingOwnBotInteractionRepository,
  DrizzleGroupConfigRepository,
  DrizzlePrivateBotSessionRepository,
  DrizzleUserAccountRepository,
  type DatabaseHandle,
} from '@bot-cloud/database';
import {
  GroupAuthorizationService,
  OwnedBotService,
  OwnedBotSessionManager,
  safeOperationalErrorText,
  emitSecurityEvent,
  type SecurityEventInput,
} from '@bot-cloud/server-core';
import { BaileysBotSessionAdapter } from '../transport/baileys-session.adapter.js';
import { loadMasterBotAuthState } from '../auth/baileys-auth-state.js';
import {
  startBaileysTransport,
  type BaileysTransport,
  type InboundWhatsAppMessage,
  type OutboundAttemptStarted,
  type OutboundAttemptUpdated,
  type OutboundProviderStatus,
} from '../transport/baileys.transport.js';
import { AuthStateIntegrityError, EncryptedBotAuthStore } from '../auth/bot-auth-store.js';
import { BotTransportRegistry } from '../transport/bot-transport-registry.js';
import { WhatsAppOnboardingService } from '../onboarding/onboarding.service.js';
import type { GroupFeatureSettings, GroupSettingsStore } from '../group/group.service.js';
import { OwnedBotRuntimeService } from './owned-bot-runtime.service.js';
import { PostgresOwnedBotRuntimeLease } from './postgres-owned-bot-runtime-lease.js';
import type { AiRuntimeService } from '../../ai/ai-runtime.service.js';
import { MasterBotAiService } from '../../ai/master-bot-ai.service.js';
import type { HealthRuntimeState } from '../../health/health-runtime.state.js';
import { createMasterInboundHandler } from '../inbound/master-inbound-handler.js';

const MASTER_BOT_ID = 'master-bot';

function safeOperationalError(error: unknown): string {
  const name = error instanceof Error && error.name ? `${error.name}: ` : '';
  const message = error instanceof Error && error.message ? error.message : safeOperationalErrorText(error);
  return `${name}${message}`.slice(0, 240);
}

function createGroupCommandServices(botId: string, getTransport: () => BaileysTransport) {
  const authorization = new GroupAuthorizationService({
    getGroupParticipants: async (requestedBotId, groupJid) => {
      if (requestedBotId !== botId) throw new Error('Cross-bot group metadata request rejected.');
      return getTransport().getGroupParticipants(requestedBotId, groupJid);
    },
  });
  const administration: GroupAdministration = {
    setGroupMessagingMode: async (groupJid, mode) => {
      await getTransport().setGroupMessagingMode(groupJid, mode);
    },
    leaveGroup: async (groupJid) => {
      await getTransport().leaveGroup?.(groupJid);
    },
    getGroupInfo: async (groupJid) => {
      const transport = getTransport();
      if (!transport.getGroupInfo) throw new Error('Group info operation is not supported by this transport.');
      return transport.getGroupInfo(groupJid);
    },
    setGroupSubject: async (groupJid, subject) => {
      await getTransport().setGroupSubject?.(groupJid, subject);
    },
    setGroupDescription: async (groupJid, description) => {
      await getTransport().setGroupDescription?.(groupJid, description);
    },
    promoteParticipant: async (groupJid, participantJid) => {
      await getTransport().promoteParticipant?.(groupJid, participantJid);
    },
    demoteParticipant: async (groupJid, participantJid) => {
      await getTransport().demoteParticipant?.(groupJid, participantJid);
    },
    removeParticipant: async (groupJid, participantJid) => {
      await getTransport().removeParticipant?.(groupJid, participantJid);
    },
    deleteGroupMessage: async (groupJid, key) => {
      await getTransport().deleteGroupMessage?.(groupJid, key);
    },
    sendGroupMentionMessage: async (groupJid, text, mentions, media) => {
      await getTransport().sendGroupMentionMessage?.(groupJid, text, mentions, media);
    },
  };
  return { authorization, administration };
}

@Injectable()
export class WhatsAppRuntimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsAppRuntimeService.name);
  private transport: BaileysTransport | undefined;
  private database?: DatabaseHandle;
  private runtimeLeaseDatabase?: DatabaseHandle;
  private masterRuntimeLease?: PostgresOwnedBotRuntimeLease;
  private masterCredentialWritesPending = 0;
  private masterSocketOpen = false;
  private masterVerifiedPhoneNumber: string | undefined;
  private ownedBotRuntime?: OwnedBotRuntimeService;
  private masterReconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private masterStopRequested = false;
  private masterIdentityMismatch = false;
  private masterSocketGeneration = 0;
  private masterReadyBoundaryMs: number | undefined;

  private logSecurityEvent(event: SecurityEventInput): void {
    emitSecurityEvent(event, { service: 'api', env: this.environment.NODE_ENV }, (record) => this.logger.error(record));
  }

  constructor(
    private readonly environment: RuntimeEnvironment,
    private readonly healthState: HealthRuntimeState,
    private readonly aiRuntime: AiRuntimeService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.masterStopRequested = false;
    this.masterIdentityMismatch = false;
    this.healthState.setProcessReady(false);
    this.healthState.setMasterBotReady(false);
    const databaseUrl =
      this.environment.NODE_ENV === 'production' ? this.environment.DATABASE_URL : this.environment.TEST_DATABASE_URL;
    if (!databaseUrl) {
      throw new Error(
        this.environment.NODE_ENV === 'production'
          ? 'DATABASE_URL is required for production API runtime.'
          : 'TEST_DATABASE_URL is required for non-production API runtime; refusing to fall back to DATABASE_URL.',
      );
    }

    this.database = createDatabaseClient(databaseUrl);
    this.database.pool.on('error', () => {
      // A lost database dependency invalidates API readiness for both Master and OWN BOT inbound.
      this.healthState.setProcessReady(false);
      this.logger.error('Database connection pool error; API process readiness revoked.');
    });
    try {
      await this.database.pool.query('SELECT 1');
    } catch (error) {
      await this.database.close();
      delete this.database;
      throw error;
    }

    const userAccountRepository = new DrizzleUserAccountRepository(this.database.db);
    const ownedBotRepository = new DrizzleOwnedBotRepository(this.database.db);
    const authStateRepository = new DrizzleBotAuthStateRepository(this.database.db);
    const privateBotSessionRepository = new DrizzlePrivateBotSessionRepository(this.database.db);
    const pendingOwnBotInteractionRepository = new DrizzlePendingOwnBotInteractionRepository(this.database.db);
    const groupConfigRepository = new DrizzleGroupConfigRepository(this.database.db);
    const groupSettingsStore: GroupSettingsStore = {
      getSettings: async (botId, groupJid): Promise<GroupFeatureSettings> => {
        const record = await groupConfigRepository.findByBotAndGroup(botId, groupJid);
        const stored = record?.settings ?? {};
        return {
          antilinkEnabled: stored.antilinkEnabled === true,
          antistickerEnabled: stored.antistickerEnabled === true,
          ...(typeof stored.rules === 'string' ? { rules: stored.rules } : {}),
        };
      },
      updateSettings: async (botId, groupJid, patch): Promise<GroupFeatureSettings> => {
        const existing = await groupConfigRepository.findByBotAndGroup(botId, groupJid);
        const current = existing?.settings ?? {};
        const next = {
          antilinkEnabled: current.antilinkEnabled === true,
          antistickerEnabled: current.antistickerEnabled === true,
          ...(typeof current.rules === 'string' ? { rules: current.rules } : {}),
          ...patch,
        };
        const now = new Date();
        await groupConfigRepository.upsert({
          id: existing?.id ?? randomUUID(),
          botId,
          groupJid,
          enabled: existing?.enabled ?? true,
          settings: next,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        });
        return next;
      },
    };
    const outboundDeliveryReceiptRepository = new DrizzleOutboundDeliveryReceiptRepository(this.database.db);

    const onOutboundAttemptStarted = async (attempt: OutboundAttemptStarted): Promise<void> => {
      const identityKind = attempt.recipient.endsWith('@lid')
        ? 'lid'
        : attempt.recipient.endsWith('@s.whatsapp.net')
          ? 'jid'
          : undefined;
      const recipientAccount =
        identityKind && !attempt.recipient.endsWith('@g.us')
          ? await userAccountRepository.findByIdentity({
              provider: 'baileys',
              kind: identityKind,
              value: attempt.recipient,
            })
          : undefined;
      await outboundDeliveryReceiptRepository.createUnknownAttempt({
        id: attempt.attemptId,
        botId: attempt.botId,
        ...(recipientAccount ? { userAccountId: recipientAccount.id } : {}),
        messageType: attempt.messageType,
      });
      this.logger.log(
        `Outbound attempt recorded: attempt=${attempt.attemptId} bot=${attempt.botId} type=${attempt.messageType} status=UNKNOWN`,
      );
    };
    const onOutboundAttemptUpdated = async (update: OutboundAttemptUpdated): Promise<void> => {
      if (update.providerMessageId) {
        await outboundDeliveryReceiptRepository.attachProviderMessageId(update.attemptId, update.providerMessageId, {
          ...(update.outcomeAt ? { outcomeAt: update.outcomeAt } : {}),
        });
      } else if (update.outcomeAt) {
        await outboundDeliveryReceiptRepository.recordAttemptOutcome(update.attemptId, update.outcomeAt);
      }
      if (update.failureReason) {
        const failureReason = safeOperationalError(new Error(update.failureReason));
        await outboundDeliveryReceiptRepository.recordAttemptFailure({
          id: update.attemptId,
          ...(update.failureCode ? { failureCode: update.failureCode } : {}),
          failureReason,
        });
        this.logger.error(
          `Outbound attempt outcome unknown: attempt=${update.attemptId} reason=${failureReason}${update.failureCode ? ` code=${update.failureCode}` : ''}`,
        );
      }
    };
    const onOutboundProviderStatus = async (status: OutboundProviderStatus, isReplay = false): Promise<void> => {
      await outboundDeliveryReceiptRepository.recordProviderStatus(status);
      if (!isReplay) {
        this.logger.log(
          `Outbound provider status: bot=${status.botId} message=${status.providerMessageId} status=${status.status}${status.failureCode ? ` code=${status.failureCode}` : ''}`,
        );
      }
    };
    const onOutboundReceiptProcessingError = (error: unknown): void => {
      this.logSecurityEvent({
        event_code: 'OUTBOUND_RECEIPT_PERSISTENCE_FAILED',
        severity: 'error',
        error_code: 'receipt_persistence_failed',
      });
      this.logger.error(`Outbound receipt persistence failed: ${safeOperationalError(error)}`);
    };
    const leaseDatabaseUrl = this.environment.DATABASE_DIRECT_URL ?? databaseUrl;
    if (this.environment.NODE_ENV === 'production' && !this.environment.DATABASE_DIRECT_URL) {
      throw new Error('DATABASE_DIRECT_URL is required for session-scoped OWN BOT runtime leases.');
    }
    this.runtimeLeaseDatabase = createDatabaseClient(leaseDatabaseUrl, { max: 100 });
    try {
      await this.runtimeLeaseDatabase.pool.query('SELECT 1');
    } catch (error) {
      await this.runtimeLeaseDatabase.close();
      delete this.runtimeLeaseDatabase;
      throw error;
    }
    const runtimeLease = new PostgresOwnedBotRuntimeLease(this.runtimeLeaseDatabase.pool);
    this.masterRuntimeLease = new PostgresOwnedBotRuntimeLease(this.runtimeLeaseDatabase.pool, 'master-bot');
    this.masterRuntimeLease.setOnLost((botId, error) => {
      if (botId !== MASTER_BOT_ID) return;
      this.healthState.setMasterBotReady(false);
      this.masterSocketOpen = false;
      void this.transport?.closeAndWait().catch((closeError: unknown) => {
        this.logger.error(`Master Bot transport shutdown after lease loss failed: ${safeOperationalError(closeError)}`);
      });
      this.logSecurityEvent({
        event_code: 'RUNTIME_LEASE_LOST',
        severity: 'error',
        error_code: 'master_runtime_lease_lost',
      });
      this.logger.error(`Master Bot runtime lease lost; local socket is stopping: ${safeOperationalError(error)}`);
      scheduleMasterReconnect();
    });
    const authKey = Buffer.from(this.environment.BOT_AUTH_ENCRYPTION_KEY, 'hex');
    const authStore = new EncryptedBotAuthStore(authStateRepository, authKey, 'runtime-v1');
    const ownBotRegistry = new BotTransportRegistry();
    const onboardingRef: { current?: WhatsAppOnboardingService } = {};
    const pairingReplyTargets = new Map<string, InboundWhatsAppMessage['quotedMessage']>();
    const runtimeRef: { current?: OwnedBotRuntimeService } = {};
    const ownBotOnboarding = new Map<string, WhatsAppOnboardingService>();
    const getOwnBotOnboarding = (botId: string): WhatsAppOnboardingService => {
      const existing = ownBotOnboarding.get(botId);
      if (existing) return existing;

      const getTransport = () => {
        const transport = ownBotRegistry.get(botId);
        if (!transport) throw new Error(`OWN BOT transport for "${botId}" is not ready.`);
        return transport;
      };
      const messenger: BotOutboundSender = {
        botId,
        sendText: (to, text) => getTransport().sendText(to, text),
        sendButtons: (to, text, buttons) => getTransport().sendButtons(to, text, buttons),
        sendList: (to, text, list) => getTransport().sendList(to, text, list),
        sendImage: (to, image, mimeType, caption) => getTransport().sendImage(to, image, mimeType, caption),
        sendDocument: (to, document, fileName, mimeType, caption) =>
          getTransport().sendDocument(to, document, fileName, mimeType, caption),
      };
      const groupCommandServices = createGroupCommandServices(botId, getTransport);
      const onboarding = new WhatsAppOnboardingService(
        this.environment.OWNER_WHATSAPP_NUMBER,
        messenger,
        userAccountRepository,
        runtimeRef.current,
        groupCommandServices.authorization,
        groupCommandServices.administration,
        privateBotSessionRepository,
        pendingOwnBotInteractionRepository,
        this.aiRuntime,
        undefined,
        [],
        undefined,
        undefined,
        groupSettingsStore,
      );
      ownBotOnboarding.set(botId, onboarding);
      return onboarding;
    };
    const masterGroupCommandServices = createGroupCommandServices(MASTER_BOT_ID, () => {
      if (!this.transport) throw new Error('Master Bot WhatsApp transport is not ready.');
      return this.transport;
    });
    const ownBotAdapter = new BaileysBotSessionAdapter(ownBotRegistry, authStore, {
      onSessionCreated: (botId, generation) => this.ownedBotRuntime?.handleSessionCreated(botId, generation),
      onQr: (botId, generation, qr) => {
        void this.ownedBotRuntime?.handlePairingQr(botId, generation, qr).catch((error: unknown) => {
          this.logger.error(`OWN BOT pairing QR delivery failed for ${botId}: ${safeOperationalError(error)}`);
        });
      },
      onPairingCode: (botId, generation, code) => {
        void this.ownedBotRuntime?.handlePairingCode(botId, generation, code).catch((error: unknown) => {
          this.logger.error(`OWN BOT pairing-code delivery failed for ${botId}: ${safeOperationalError(error)}`);
        });
      },
      onConnection: (botId, generation, state, identity, verifiedPhoneNumber) =>
        this.ownedBotRuntime?.handleConnection(botId, generation, state, identity, verifiedPhoneNumber),
      onCredentialsPersistencePending: (botId, generation) =>
        this.ownedBotRuntime?.handleCredentialsPersistencePending(botId, generation),
      onCredentialsPersisted: (botId, generation) =>
        this.ownedBotRuntime?.handleCredentialsPersisted(botId, generation),
      onCredentialsPersistenceError: (botId, error) =>
        this.logger.error(`OWN BOT credential persistence failed for ${botId}: ${safeOperationalError(error)}`),
      onConnectionProcessingError: (botId, error) =>
        this.logger.error(`OWN BOT connection lifecycle callback failed for ${botId}: ${safeOperationalError(error)}`),
      onInboundMessage: async (msg) => {
        const transport = ownBotRegistry.get(msg.botId);
        if (!transport || !this.ownedBotRuntime) {
          throw new Error(`OWN BOT transport for \"${msg.botId}\" is not ready.`);
        }
        await transport.runWithQuotedMessage(msg.quotedMessage, () => this.ownedBotRuntime!.handleInboundMessage(msg));
      },
      onInboundProcessingError: ({ botId, error }) =>
        this.logger.error(`WhatsApp inbound processing failed for OWN BOT ${botId}: ${safeOperationalError(error)}`),
      onOutboundAttemptStarted,
      onOutboundAttemptUpdated,
      onOutboundProviderStatus,
      onOutboundReceiptProcessingError,
    });
    const ownBotSessionManager = new OwnedBotSessionManager(ownBotAdapter, {
      onExpired: async (pairing) => {
        pairingReplyTargets.delete(pairing.userAccountId);
        await runtimeRef.current?.handlePairingExpired(pairing);
      },
      onError: (error, pairing) =>
        this.logger.error(`OWN BOT pairing lifecycle failed for ${pairing.botId}: ${safeOperationalError(error)}`),
    });
    const ownedBotService = new OwnedBotService({
      repository: ownedBotRepository,
      idGenerator: { generate: () => randomUUID() },
    });
    this.ownedBotRuntime = new OwnedBotRuntimeService(
      ownedBotService,
      ownedBotRepository,
      ownBotSessionManager,
      ownBotRegistry,
      authStore,
      async (context, message) => {
        await getOwnBotOnboarding(message.botId).handle(message, context);
      },
      {
        onQr: async (userAccountId, botId, qr) => {
          const quote = pairingReplyTargets.get(userAccountId);
          const transport = this.transport;
          if (!quote || !transport) {
            throw new Error('Cannot deliver OWN BOT pairing QR without its initiating inbound message.');
          }
          await transport.runWithQuotedMessage(
            quote,
            () => onboardingRef.current?.deliverPairingQr(userAccountId, botId, qr) ?? Promise.resolve(),
          );
        },
        onPairingCode: async (userAccountId, botId, code) => {
          const quote = pairingReplyTargets.get(userAccountId);
          const transport = this.transport;
          if (!quote || !transport) {
            throw new Error('Cannot deliver OWN BOT pairing code without its initiating inbound message.');
          }
          await transport.runWithQuotedMessage(
            quote,
            () => onboardingRef.current?.deliverPairingCode(userAccountId, botId, code) ?? Promise.resolve(),
          );
          pairingReplyTargets.delete(userAccountId);
        },
        onRevoked: async (botId) => {
          await privateBotSessionRepository.deleteByBotId(botId);
          await pendingOwnBotInteractionRepository.deleteByBotId(botId);
          await outboundDeliveryReceiptRepository.deleteByBotId(botId);
          ownBotOnboarding.delete(botId);
        },
      },
      (error, context) => this.logger.error(`OWN BOT lifecycle error (${context}): ${safeOperationalError(error)}`),
      () => this.healthState.isProcessReady(),
      () => this.healthState.getProcessReadyBoundaryMs(),
      runtimeLease,
    );
    runtimeRef.current = this.ownedBotRuntime;
    this.aiRuntime.registerOwnBotStatusTool(this.ownedBotRuntime);
    await this.ownedBotRuntime.restoreConnectedSessions();

    // npm workspace scripts run with apps/api as cwd, while the pairing CLI
    // is commonly launched from the repository root. Resolve both layouts.
    const authCandidates = resolveMasterBotLegacyAuthDirectories(process.cwd());
    const initialMasterAuthState = await loadMasterBotAuthState(authStore, authCandidates);

    if (!initialMasterAuthState) {
      // Database and OWN BOT runtime initialization completed. OWN BOT eligibility
      // must not depend on the optional Master Bot WhatsApp connection.
      this.healthState.setProcessReady(true);
      this.logger.error(
        'No paired Master Bot session found in encrypted storage or the supported legacy auth-state directories.',
      );
      return;
    }

    let masterAuthState: NonNullable<typeof initialMasterAuthState> = initialMasterAuthState;
    let reloadMasterAuthState = false;

    const onboarding = new WhatsAppOnboardingService(
      this.environment.OWNER_WHATSAPP_NUMBER,
      {
        botId: MASTER_BOT_ID,
        sendText: async (to, text) => {
          if (!this.transport) throw new Error('WhatsApp transport is not ready.');
          await this.transport.sendText(to, text);
        },
        sendButtons: async (to, text, buttons) => {
          if (!this.transport) throw new Error('WhatsApp transport is not ready.');
          await this.transport.sendButtons(to, text, buttons);
        },
        sendList: async (to, text, list) => {
          if (!this.transport) throw new Error('WhatsApp transport is not ready.');
          await this.transport.sendList(to, text, list);
        },
        sendImage: async (to, image, mimeType, caption) => {
          if (!this.transport) throw new Error('WhatsApp transport is not ready.');
          await this.transport.sendImage(to, image, mimeType, caption);
        },
        sendDocument: async (to, document, fileName, mimeType, caption) => {
          if (!this.transport) throw new Error('WhatsApp transport is not ready.');
          await this.transport.sendDocument(to, document, fileName, mimeType, caption);
        },
      },
      userAccountRepository,
      this.ownedBotRuntime,
      masterGroupCommandServices.authorization,
      masterGroupCommandServices.administration,
      privateBotSessionRepository,
      pendingOwnBotInteractionRepository,
      this.aiRuntime,
      new MasterBotAiService(this.aiRuntime),
      [this.environment.MASTER_BOT_WHATSAPP_NUMBER],
      {
        botId: MASTER_BOT_ID,
        isConnected: () => Boolean(this.transport && this.healthState.isMasterBotReady()),
        getGroupInviteInfo: async (code) => {
          if (!this.transport) throw new Error('Session bot terputus');
          return this.transport.getGroupInviteInfo(code);
        },
        acceptGroupInvite: async (code) => {
          if (!this.transport) throw new Error('Session bot terputus');
          return this.transport.acceptGroupInvite(code);
        },
      },
      undefined,
      groupSettingsStore,
    );
    onboardingRef.current = onboarding;

    const scheduleMasterReconnect = (): void => {
      if (this.masterStopRequested || this.masterIdentityMismatch || this.masterReconnectTimer) return;
      this.masterReconnectTimer = setTimeout(() => {
        this.masterReconnectTimer = undefined;
        void connectMasterBot().catch((error: unknown) => {
          this.logger.error(`Master Bot reconnect failed: ${safeOperationalError(error)}`);
          if (!(error instanceof AuthStateIntegrityError)) scheduleMasterReconnect();
        });
      }, 5_000);
    };

    const connectMasterBot = async (): Promise<void> => {
      if (this.masterStopRequested) return;
      if (reloadMasterAuthState) {
        const persistedState = await loadMasterBotAuthState(authStore, authCandidates);
        if (!persistedState) {
          this.logger.error('Master Bot encrypted auth state is unavailable after reconnect; pairing is required.');
          return;
        }
        masterAuthState = persistedState;
        reloadMasterAuthState = false;
      }
      const generation = ++this.masterSocketGeneration;
      this.masterReadyBoundaryMs = undefined;
      this.healthState.setMasterBotReady(false);
      if (!masterAuthState.state.creds.me) {
        this.logger.error('Master Bot auth-state has no linked-device identity. Pair the testing account again.');
        return;
      }
      if (!(await this.masterRuntimeLease?.acquire(MASTER_BOT_ID))) {
        this.healthState.setMasterBotReady(false);
        this.logger.warn(
          'Master Bot socket ownership is held by another API instance; reconnect will retry lease acquisition.',
        );
        scheduleMasterReconnect();
        return;
      }
      this.masterSocketOpen = false;
      this.masterVerifiedPhoneNumber = undefined;
      this.masterCredentialWritesPending = 0;
      await this.transport?.closeAndWait();
      this.transport = undefined;
      try {
        this.transport = startBaileysTransport(
          masterAuthState.state,
          {
            onInboundDiagnostic: (event) => {
              this.logger.log(`Master Bot inbound diagnostic: ${JSON.stringify(event)}`);
            },
            onInboundMessage: createMasterInboundHandler({
              expectedSocketGeneration: generation,
              isProcessReady: () => this.healthState.isProcessReady(),
              isBotReady: () => this.healthState.isMasterBotReady(),
              getProcessReadyBoundaryMs: () => this.healthState.getProcessReadyBoundaryMs(),
              getBotReadyBoundaryMs: () => this.masterReadyBoundaryMs,
              onRejected: (reason, message) => {
                this.logger.warn(
                  `Master Bot inbound dropped at READY gate: reason=${reason} group=${message.isGroup} timestampPresent=${message.providerTimestampMs !== undefined} generation=${message.socketGeneration ?? 'missing'}`,
                );
              },
              onAccepted: async (message) => {
                this.logger.log(
                  `Master Bot inbound accepted: group=${message.isGroup} senderKind=${message.sender.kind} media=${Boolean(message.content.imageMessage || message.content.videoMessage || message.content.audioMessage || message.content.documentMessage)}`,
                );
                const transport = this.transport;
                if (!transport) throw new Error('Master Bot WhatsApp transport is not ready.');
                const account = await userAccountRepository.findByIdentity(message.sender);
                if (account && !message.isGroup && message.chatJid === message.sender.value) {
                  let input =
                    message.content.conversation ??
                    message.content.extendedTextMessage?.text ??
                    message.content.buttonsResponseMessage?.selectedButtonId ??
                    message.content.templateButtonReplyMessage?.selectedId ??
                    message.content.listResponseMessage?.singleSelectReply?.selectedRowId ??
                    '';
                  const nativeFlowParams =
                    message.content.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
                  if (!input && nativeFlowParams) {
                    try {
                      const params = JSON.parse(nativeFlowParams) as {
                        readonly id?: unknown;
                        readonly selectedRowId?: unknown;
                        readonly selectedRowID?: unknown;
                      };
                      const selected = params.id ?? params.selectedRowId ?? params.selectedRowID;
                      if (typeof selected === 'string') input = selected;
                    } catch {
                      // Invalid interactive payloads are ignored; onboarding performs its own validation.
                    }
                  }
                  input = input.trim().toLowerCase();
                  const pending = await pendingOwnBotInteractionRepository.findPending(MASTER_BOT_ID, account.id);
                  if (
                    input === 'own-bot:qr' ||
                    input === 'own-bot:pairing-code' ||
                    pending?.action === 'PAIRING_CODE'
                  ) {
                    pairingReplyTargets.set(account.id, message.quotedMessage);
                  }
                }
                await transport.runWithQuotedMessage(message.quotedMessage, () => onboarding.handle(message));
              },
            }),
            onInboundProcessingError: ({ error }) =>
              this.logger.error(`Master Bot inbound processing failed: ${safeOperationalError(error)}`),
            onOutboundAttemptStarted,
            onOutboundAttemptUpdated,
            onOutboundProviderStatus,
            onOutboundReceiptProcessingError,
            onConnectionProcessingError: (error) =>
              this.logger.error(`WhatsApp connection lifecycle callback failed: ${safeOperationalError(error)}`),
            onCredentialsUpdated: masterAuthState.saveState,
            onCredentialsPersistencePending: () => {
              if (generation !== this.masterSocketGeneration) return;
              this.masterCredentialWritesPending += 1;
              this.healthState.setMasterBotReady(false);
              this.masterReadyBoundaryMs = undefined;
            },
            onCredentialsPersisted: () => {
              if (generation !== this.masterSocketGeneration) return;
              this.masterCredentialWritesPending = Math.max(0, this.masterCredentialWritesPending - 1);
              if (
                this.masterCredentialWritesPending === 0 &&
                this.masterSocketOpen &&
                this.masterVerifiedPhoneNumber === this.environment.MASTER_BOT_WHATSAPP_NUMBER
              ) {
                this.masterReadyBoundaryMs = Date.now();
                this.healthState.setMasterBotReady(true);
              }
            },
            onCredentialsPersistenceError: (error) => {
              reloadMasterAuthState = true;
              this.logSecurityEvent({
                event_code: 'AUTH_STATE_PERSISTENCE_FAILED',
                severity: 'error',
                error_code: 'master_auth_state_persistence_failed',
              });
              this.logger.error(`Master Bot credential persistence failed: ${safeOperationalError(error)}`);
            },
            onConnection: (connection, _identity, phoneNumber) => {
              if (generation !== this.masterSocketGeneration) return;
              if (connection !== 'open') {
                this.masterReadyBoundaryMs = undefined;
                this.masterSocketOpen = false;
                this.masterVerifiedPhoneNumber = undefined;
                this.healthState.setMasterBotReady(false);
              }
              if (connection === 'open') {
                if (phoneNumber !== this.environment.MASTER_BOT_WHATSAPP_NUMBER) {
                  this.masterIdentityMismatch = true;
                  this.healthState.setMasterBotReady(false);
                  const reason = phoneNumber
                    ? 'Connected account does not match MASTER_BOT_WHATSAPP_NUMBER.'
                    : 'Connected account phone number could not be verified.';
                  this.logSecurityEvent({
                    event_code: 'IDENTITY_MISMATCH',
                    severity: 'error',
                    error_code: 'master_identity_verification_failed',
                  });
                  this.logger.error(`${reason} Disconnecting the Master Bot transport.`);
                  this.transport?.close();
                  return;
                }
                this.masterSocketOpen = true;
                this.masterVerifiedPhoneNumber = phoneNumber;
                if (this.masterCredentialWritesPending === 0) {
                  this.masterReadyBoundaryMs = Date.now();
                  this.healthState.setMasterBotReady(true);
                }
                this.logger.log('Master Bot WhatsApp transport connected; configured test identity verified.');
              }
              if (connection === 'close') {
                this.healthState.setMasterBotReady(false);
                reloadMasterAuthState = true;
                if (!this.masterIdentityMismatch) {
                  this.logger.warn('Master Bot WhatsApp transport disconnected; reconnect scheduled.');
                  scheduleMasterReconnect();
                }
              }
              if (connection === 'auth_failed') {
                this.healthState.setMasterBotReady(false);
                this.logger.error('Master Bot WhatsApp auth failed. Pair the testing account again.');
              }
            },
          },
          MASTER_BOT_ID,
          generation,
        );
      } catch (error) {
        await this.masterRuntimeLease?.release(MASTER_BOT_ID);
        throw error;
      }
      this.logger.log('Using encrypted Master Bot auth-state storage.');
    };

    this.healthState.setProcessReady(true);
    await connectMasterBot();
    this.logger.log('Master Bot WhatsApp onboarding runtime started.');
  }

  async onModuleDestroy(): Promise<void> {
    this.masterStopRequested = true;
    this.masterSocketGeneration += 1;
    this.masterReadyBoundaryMs = undefined;
    this.healthState.setProcessReady(false);
    this.healthState.setMasterBotReady(false);
    if (this.masterReconnectTimer) clearTimeout(this.masterReconnectTimer);
    this.masterReconnectTimer = undefined;
    await this.transport?.closeAndWait();
    this.transport = undefined;
    try {
      await this.ownedBotRuntime?.shutdown();
    } finally {
      try {
        await this.masterRuntimeLease?.release(MASTER_BOT_ID);
      } finally {
        await this.runtimeLeaseDatabase?.close();
      }
      await this.database?.close();
    }
  }
}
