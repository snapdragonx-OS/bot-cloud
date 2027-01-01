import type { AuthenticationState } from '@whiskeysockets/baileys';
import type { BotOutboundSender } from '@bot-cloud/contracts';
import type { BotSessionAdapter, PairingMethod } from '@bot-cloud/server-core';

import {
  startBaileysTransport,
  type BaileysTransport,
  type InboundWhatsAppMessage,
  type OutboundAttemptStarted,
  type OutboundAttemptUpdated,
  type OutboundProviderStatus,
} from './baileys.transport.js';
import type { EncryptedBotAuthStore } from '../auth/bot-auth-store.js';
import { createBaileysAuthState } from '../auth/baileys-auth-state.js';
import type { BotTransportRegistry } from './bot-transport-registry.js';

export interface BaileysSessionAdapterCallbacks {
  readonly onSessionCreated?: (botId: string, generation: number) => void | Promise<void>;
  readonly onQr?: (botId: string, generation: number, qr: string) => void;
  readonly onPairingCode?: (botId: string, generation: number, code: string) => void;
  readonly onConnection?: (
    botId: string,
    generation: number,
    state: 'connecting' | 'open' | 'close' | 'auth_failed',
    identity?: { provider: 'baileys'; kind: 'jid' | 'lid'; value: string },
    verifiedPhoneNumber?: string,
  ) => void | Promise<void>;
  readonly onCredentialsPersistencePending?: (botId: string, generation: number) => void;
  readonly onCredentialsPersisted?: (botId: string, generation: number) => void;
  readonly onCredentialsPersistenceError?: (botId: string, error: unknown) => void;
  readonly onConnectionProcessingError?: (botId: string, error: unknown) => void;
  readonly onInboundMessage: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onInboundProcessingError?: (failure: { readonly botId: string; readonly error: unknown }) => void;
  readonly onOutboundAttemptStarted?: (attempt: OutboundAttemptStarted) => Promise<void>;
  readonly onOutboundAttemptUpdated?: (update: OutboundAttemptUpdated) => Promise<void>;
  readonly onOutboundProviderStatus?: (status: OutboundProviderStatus, isReplay?: boolean) => Promise<void>;
  readonly onOutboundReceiptProcessingError?: (error: unknown) => void;
}

export type TransportFactory = (
  auth: AuthenticationState,
  callbacks: Parameters<typeof startBaileysTransport>[1],
  botId: string,
  generation: number,
) => BaileysTransport;

/**
 * Production Baileys adapter implementing BotSessionAdapter.
 * Each botId gets its own isolated BaileysTransport and encrypted auth state.
 */
export class BaileysBotSessionAdapter implements BotSessionAdapter {
  constructor(
    private readonly registry: BotTransportRegistry,
    private readonly authStore: EncryptedBotAuthStore,
    private readonly callbacks: BaileysSessionAdapterCallbacks,
    private readonly transportFactory: TransportFactory = startBaileysTransport,
  ) {}

  private readonly generations = new Map<string, number>();

  async startSession(botId: string): Promise<BotOutboundSender> {
    const existing = this.registry.get(botId);
    if (existing) return existing;

    const { state, saveState } = await createBaileysAuthState(this.authStore, botId);
    const generation = (this.generations.get(botId) ?? 0) + 1;
    this.generations.set(botId, generation);
    await this.callbacks.onSessionCreated?.(botId, generation);
    const transport = this.transportFactory(
      state,
      {
        onQr: (qr) => this.callbacks.onQr?.(botId, generation, qr),
        onConnection: (conn, identity, verifiedPhoneNumber) =>
          this.callbacks.onConnection?.(botId, generation, conn, identity, verifiedPhoneNumber),
        onInboundMessage: (msg) => this.callbacks.onInboundMessage({ ...msg, socketGeneration: generation }),
        onInboundProcessingError: (failure) => this.callbacks.onInboundProcessingError?.(failure),
        onCredentialsUpdated: saveState,
        onCredentialsPersistencePending: () => this.callbacks.onCredentialsPersistencePending?.(botId, generation),
        onCredentialsPersisted: () => this.callbacks.onCredentialsPersisted?.(botId, generation),
        onCredentialsPersistenceError: (error) => this.callbacks.onCredentialsPersistenceError?.(botId, error),
        onConnectionProcessingError: (error) => this.callbacks.onConnectionProcessingError?.(botId, error),
        ...(this.callbacks.onOutboundAttemptStarted
          ? { onOutboundAttemptStarted: this.callbacks.onOutboundAttemptStarted }
          : {}),
        ...(this.callbacks.onOutboundAttemptUpdated
          ? { onOutboundAttemptUpdated: this.callbacks.onOutboundAttemptUpdated }
          : {}),
        ...(this.callbacks.onOutboundProviderStatus
          ? { onOutboundProviderStatus: this.callbacks.onOutboundProviderStatus }
          : {}),
        ...(this.callbacks.onOutboundReceiptProcessingError
          ? { onOutboundReceiptProcessingError: this.callbacks.onOutboundReceiptProcessingError }
          : {}),
      },
      botId,
      generation,
    );

    this.registry.register(botId, transport);
    return transport;
  }

  async stopSession(botId: string): Promise<void> {
    this.registry.stop(botId);
  }

  async disposeSession(botId: string): Promise<void> {
    this.registry.stop(botId);
    this.generations.delete(botId);
  }

  async startPairing(botId: string, method: PairingMethod, phoneNumber?: string): Promise<void> {
    const transport = (await this.startSession(botId)) as BaileysTransport;
    if (method === 'PAIRING_CODE') {
      if (!phoneNumber) throw new Error('Phone number is required for PAIRING_CODE.');
      const code = await transport.requestPairingCode(phoneNumber);
      const generation = this.generations.get(botId);
      if (generation !== undefined) this.callbacks.onPairingCode?.(botId, generation, code);
    }
  }

  async cancelPairing(botId: string): Promise<void> {
    this.registry.stop(botId);
  }
}
