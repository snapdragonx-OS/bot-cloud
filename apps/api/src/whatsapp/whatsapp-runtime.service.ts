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
    const authDirectory = join(process.cwd(), 'auth-state', 'master-bot');
    if (!existsSync(join(authDirectory, 'creds.json'))) {
      this.logger.warn('Master Bot auth state not found; WhatsApp runtime was not started.');
      return;
    }

    const { state, saveCreds } = await useMultiFileAuthState(authDirectory);
    if (!state.creds.registered) {
      this.logger.warn('Master Bot session is not paired; WhatsApp runtime was not started.');
      return;
    }

    const onboarding = new WhatsAppOnboardingService(this.environment.OWNER_WHATSAPP_NUMBER, {
      sendText: async (to, text) => {
        if (!this.transport) throw new Error('WhatsApp transport is not ready.');
        await this.transport.sendText(to, text);
      },
      sendButtons: async (to, text, buttons) => {
        if (!this.transport) throw new Error('WhatsApp transport is not ready.');
        await this.transport.sendButtons(to, text, buttons);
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
