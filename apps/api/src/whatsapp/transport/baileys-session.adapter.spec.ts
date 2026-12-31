import { describe, expect, it, vi } from 'vitest';

import { BotTransportRegistry } from './bot-transport-registry.js';
import { BaileysBotSessionAdapter, type TransportFactory } from './baileys-session.adapter.js';
import type { BaileysTransport } from './baileys.transport.js';
import type { EncryptedBotAuthStore } from '../auth/bot-auth-store.js';

describe('BaileysBotSessionAdapter operational callbacks', () => {
  it('forwards connection callback failures with the owning bot ID', async () => {
    let transportCallbacks: Parameters<TransportFactory>[1] | undefined;
    const transport: BaileysTransport = {
      botId: 'own-1',
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
      getGroupParticipants: vi.fn().mockResolvedValue([]),
      setGroupMessagingMode: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };
    const factory: TransportFactory = (_auth, callbacks) => {
      transportCallbacks = callbacks;
      return transport;
    };
    const authStore = {
      load: vi.fn().mockResolvedValue(undefined),
      save: vi.fn().mockResolvedValue(undefined),
    } as unknown as EncryptedBotAuthStore;
    const onConnectionProcessingError = vi.fn();
    const adapter = new BaileysBotSessionAdapter(
      new BotTransportRegistry(),
      authStore,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onConnectionProcessingError,
      },
      factory,
    );

    await adapter.startSession('own-1');
    const failure = new Error('connection lifecycle persistence failed');
    transportCallbacks?.onConnectionProcessingError?.(failure);

    expect(onConnectionProcessingError).toHaveBeenCalledOnce();
    expect(onConnectionProcessingError).toHaveBeenCalledWith('own-1', failure);
  });
  it('forwards credential persistence pending and completion with bot generation', async () => {
    let transportCallbacks: Parameters<TransportFactory>[1] | undefined;
    const transport: BaileysTransport = {
      botId: 'own-1',
      requestPairingCode: vi.fn().mockResolvedValue('ABCD-1234'),
      sendText: vi.fn().mockResolvedValue(undefined),
      sendButtons: vi.fn().mockResolvedValue(undefined),
      sendList: vi.fn().mockResolvedValue(undefined),
      sendImage: vi.fn().mockResolvedValue(undefined),
      sendDocument: vi.fn().mockResolvedValue(undefined),
      getGroupParticipants: vi.fn().mockResolvedValue([]),
      setGroupMessagingMode: vi.fn().mockResolvedValue(undefined),
      close: vi.fn(),
    };
    const factory: TransportFactory = (_auth, callbacks) => {
      transportCallbacks = callbacks;
      return transport;
    };
    const authStore = {
      load: vi.fn().mockResolvedValue(undefined),
      save: vi.fn().mockResolvedValue(undefined),
    } as unknown as EncryptedBotAuthStore;
    const onCredentialsPersistencePending = vi.fn();
    const onCredentialsPersisted = vi.fn();
    const adapter = new BaileysBotSessionAdapter(
      new BotTransportRegistry(),
      authStore,
      {
        onInboundMessage: vi.fn().mockResolvedValue(undefined),
        onCredentialsPersistencePending,
        onCredentialsPersisted,
      },
      factory,
    );

    await adapter.startSession('own-1');
    transportCallbacks?.onCredentialsPersistencePending?.();
    transportCallbacks?.onCredentialsPersisted?.();

    expect(onCredentialsPersistencePending).toHaveBeenCalledWith('own-1', 1);
    expect(onCredentialsPersisted).toHaveBeenCalledWith('own-1', 1);
  });

});
