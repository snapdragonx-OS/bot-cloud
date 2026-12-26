import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { useMultiFileAuthState } from '@whiskeysockets/baileys';
import type { RuntimeEnvironment } from '@bot-cloud/config';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { randomBytes, randomUUID } from 'node:crypto';
import {
  createDatabaseClient,
  DrizzleBotAuthStateRepository,
  DrizzleOwnedBotRepository,
  DrizzleUserAccountRepository,
  type DatabaseHandle,
} from '@bot-cloud/database';
import { OwnedBotService, OwnedBotSessionManager } from '@bot-cloud/server-core';
import { BaileysBotSessionAdapter } from './baileys-session.adapter.js';
import { startBaileysTransport, type BaileysTransport } from './baileys.transport.js';
import { EncryptedBotAuthStore } from './bot-auth-store.js';
import { BotTransportRegistry } from './bot-transport-registry.js';
import { WhatsAppOnboardingService } from './onboarding.service.js';
import { OwnedBotRuntimeService } from './owned-bot-runtime.service.js';

const MASTER_BOT_ID = 'master-bot';

@Injectable()
export class WhatsAppRuntimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsAppRuntimeService.name);
  private transport?: BaileysTransport;
  private database?: DatabaseHandle;
  private ownedBotRuntime?: OwnedBotRuntimeService;

  constructor(private readonly environment: RuntimeEnvironment) {}

  async onModuleInit(): Promise<void> {
    if (!this.environment.DATABASE_URL) {
      throw new Error('DATABASE_URL is required for BOT CLOUD API runtime.');
    }

    this.database = createDatabaseClient(this.environment.DATABASE_URL);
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
    const authKey = process.env.BOT_AUTH_ENCRYPTION_KEY
      ? Buffer.from(process.env.BOT_AUTH_ENCRYPTION_KEY, 'hex')
      : randomBytes(32);
    const authStore = new EncryptedBotAuthStore(authStateRepository, authKey, 'runtime-v1');
    const ownBotRegistry = new BotTransportRegistry();
    const onboardingRef: { current?: WhatsAppOnboardingService } = {};
    const runtimeRef: { current?: OwnedBotRuntimeService } = {};
    const ownBotAdapter = new BaileysBotSessionAdapter(ownBotRegistry, authStore, {
      onSessionCreated: (botId, generation) => this.ownedBotRuntime?.handleSessionCreated(botId, generation),
      onQr: (botId, generation, qr) => void this.ownedBotRuntime?.handlePairingQr(botId, generation, qr),
      onPairingCode: (botId, generation, code) => void this.ownedBotRuntime?.handlePairingCode(botId, generation, code),
      onConnection: (botId, generation, state, identity) =>
        this.ownedBotRuntime?.handleConnection(botId, generation, state, identity),
      onCredentialsPersistenceError: (botId) =>
        this.logger.error(`OWN BOT credential persistence failed for ${botId}.`),
      onInboundMessage: async (msg) => {
        await this.ownedBotRuntime?.handleInboundMessage(msg);
      },
    });
    const ownBotSessionManager = new OwnedBotSessionManager(ownBotAdapter, {
      onExpired: (pairing) => runtimeRef.current?.handlePairingExpired(pairing) ?? Promise.resolve(),
      onError: (error, pairing) => this.logger.error(`OWN BOT pairing lifecycle failed for ${pairing.botId}.`, error),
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
      async () => undefined,
      {
        onQr: (userAccountId, botId, qr) =>
          onboardingRef.current?.deliverPairingQr(userAccountId, botId, qr) ?? Promise.resolve(),
        onPairingCode: (userAccountId, botId, code) =>
          onboardingRef.current?.deliverPairingCode(userAccountId, botId, code) ?? Promise.resolve(),
      },
      (error, context) => this.logger.error(`OWN BOT lifecycle error (${context}).`, error.message),
    );
    runtimeRef.current = this.ownedBotRuntime;
    await this.ownedBotRuntime.restoreConnectedSessions();

    // The pairing harness has historically been run from the repository root
    // with its session stored under apps/api/auth-state. Also accept the
    // root-level path for installations created by the newer CLI default.
    const authCandidates = [
      join(process.cwd(), 'apps', 'api', 'auth-state', 'master-bot'),
      join(process.cwd(), 'auth-state', 'master-bot'),
    ];
    let authDirectory: string | undefined;
    let state: Awaited<ReturnType<typeof useMultiFileAuthState>>['state'] | undefined;
    let saveCreds: Awaited<ReturnType<typeof useMultiFileAuthState>>['saveCreds'] | undefined;

    for (const candidate of authCandidates) {
      if (!existsSync(join(candidate, 'creds.json'))) continue;
      const loaded = await useMultiFileAuthState(candidate);
      if (!loaded.state.creds.registered) continue;
      authDirectory = candidate;
      state = loaded.state;
      saveCreds = loaded.saveCreds;
      break;
    }

    if (!authDirectory || !state || !saveCreds) {
      this.logger.error(
        'No paired Master Bot session found. Checked apps/api/auth-state/master-bot and auth-state/master-bot.',
      );
      return;
    }

    this.logger.log(`Using Master Bot session from ${authDirectory}.`);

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
    );
    onboardingRef.current = onboarding;

    this.transport = startBaileysTransport(
      state,
      {
        onInboundMessage: (message) => onboarding.handle(message),
        onCredentialsUpdated: saveCreds,
        onConnection: (connection) => {
          if (connection === 'open') this.logger.log('Master Bot WhatsApp transport connected.');
          if (connection === 'close') this.logger.warn('Master Bot WhatsApp transport disconnected.');
        },
      },
      MASTER_BOT_ID,
    );
    this.logger.log('Master Bot WhatsApp onboarding runtime started.');
  }

  async onModuleDestroy(): Promise<void> {
    this.transport?.close();
    await this.ownedBotRuntime?.shutdown();
    await this.database?.close();
  }
}
