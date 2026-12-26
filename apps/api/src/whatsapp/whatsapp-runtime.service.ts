import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { useMultiFileAuthState } from '@whiskeysockets/baileys';
import type { RuntimeEnvironment } from '@bot-cloud/config';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { startBaileysTransport, type BaileysTransport } from './baileys.transport.js';
import { WhatsAppOnboardingService } from './onboarding.service.js';

@Injectable()
export class WhatsAppRuntimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsAppRuntimeService.name);
  private transport?: BaileysTransport;

  constructor(private readonly environment: RuntimeEnvironment) {}

  async onModuleInit(): Promise<void> {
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

    const onboarding = new WhatsAppOnboardingService(this.environment.OWNER_WHATSAPP_NUMBER, {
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
    });

    this.transport = startBaileysTransport(state, {
      onInboundMessage: (message) => onboarding.handle(message),
      onCredentialsUpdated: saveCreds,
      onConnection: (connection) => {
        if (connection === 'open') this.logger.log('Master Bot WhatsApp transport connected.');
        if (connection === 'close') this.logger.warn('Master Bot WhatsApp transport disconnected.');
      },
    });
    this.logger.log('Master Bot WhatsApp onboarding runtime started.');
  }

  onModuleDestroy(): void {
    this.transport?.close();
  }
}
