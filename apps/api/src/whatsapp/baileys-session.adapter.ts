import {
  initAuthCreds,
  BufferJSON,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataTypeMap,
} from '@whiskeysockets/baileys';
import type { BotOutboundSender } from '@bot-cloud/contracts';
import type { BotSessionAdapter, PairingMethod } from '@bot-cloud/server-core';

import { startBaileysTransport, type BaileysTransport, type InboundWhatsAppMessage } from './baileys.transport.js';
import type { EncryptedBotAuthStore } from './bot-auth-store.js';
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
  ) => void | Promise<void>;
  readonly onCredentialsPersistenceError?: (botId: string) => void;
  readonly onInboundMessage: (message: InboundWhatsAppMessage) => Promise<void>;
  readonly onInboundProcessingError?: (failure: {
    readonly botId: string;
    readonly providerMessageId: string;
    readonly error: unknown;
  }) => void;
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

    const { state, saveState } = await this.loadOrInitAuthState(botId);
    const generation = (this.generations.get(botId) ?? 0) + 1;
    this.generations.set(botId, generation);
    await this.callbacks.onSessionCreated?.(botId, generation);
    const transport = this.transportFactory(
      state,
      {
        onQr: (qr) => this.callbacks.onQr?.(botId, generation, qr),
        onConnection: (conn, identity) => this.callbacks.onConnection?.(botId, generation, conn, identity),
        onInboundMessage: (msg) => this.callbacks.onInboundMessage(msg),
        onInboundProcessingError: (failure) => this.callbacks.onInboundProcessingError?.(failure),
        onCredentialsUpdated: saveState,
        onCredentialsPersistenceError: () => this.callbacks.onCredentialsPersistenceError?.(botId),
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

  private async loadOrInitAuthState(
    botId: string,
  ): Promise<{ readonly state: AuthenticationState; readonly saveState: () => Promise<void> }> {
    const stored = await this.authStore.load(botId);
    const creds: AuthenticationCreds = stored
      ? (JSON.parse(stored.credsJson, BufferJSON.reviver) as AuthenticationCreds)
      : initAuthCreds();
    const keyMap: Record<string, Record<string, unknown>> = stored
      ? (JSON.parse(stored.keysJson, BufferJSON.reviver) as Record<string, Record<string, unknown>>)
      : {};

    const saveState = async (): Promise<void> => {
      await this.authStore.save(botId, {
        credsJson: JSON.stringify(creds, BufferJSON.replacer),
        keysJson: JSON.stringify(keyMap, BufferJSON.replacer),
      });
    };

    const state: AuthenticationState = {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
          const bucket = keyMap[type] ?? {};
          const result: Record<string, SignalDataTypeMap[T]> = {};
          for (const id of ids) {
            if (bucket[id] !== undefined) {
              result[id] = bucket[id] as SignalDataTypeMap[T];
            }
          }
          return result;
        },
        set: async (data) => {
          for (const [category, entries] of Object.entries(data)) {
            if (!entries) continue;
            keyMap[category] ??= {};
            for (const [id, value] of Object.entries(entries)) {
              if (value === null || value === undefined) delete keyMap[category][id];
              else keyMap[category][id] = value;
            }
          }
          await saveState();
        },
      },
    };

    return { state, saveState };
  }
}
