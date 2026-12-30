import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { DrizzleBotAuthStateRepository } from '@bot-cloud/database';

import type { BaileysTransport } from './baileys.transport.js';
import { EncryptedBotAuthStore } from '../auth/bot-auth-store.js';
import { BotTransportRegistry } from './bot-transport-registry.js';

function makeTransport(botId: string): BaileysTransport {
  return {
    botId,
    requestPairingCode: vi.fn().mockResolvedValue('1234-5678'),
    runWithQuotedMessage: (_message, operation) => operation(),
    sendText: vi.fn().mockResolvedValue(undefined),
    sendButtons: vi.fn().mockResolvedValue(undefined),
    sendList: vi.fn().mockResolvedValue(undefined),
    sendImage: vi.fn().mockResolvedValue(undefined),
    sendDocument: vi.fn().mockResolvedValue(undefined),
    getGroupParticipants: vi.fn().mockResolvedValue([]),
    setGroupMessagingMode: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
  };
}

describe('Phase 4 BotTransportRegistry & EncryptedBotAuthStore', () => {
  it('isolates transports by botId and closes only the stopped bot', () => {
    const registry = new BotTransportRegistry();
    const master = makeTransport('master-bot');
    const own1 = makeTransport('own-1');

    registry.register('master-bot', master);
    registry.register('own-1', own1);

    expect(registry.listBotIds()).toEqual(['master-bot', 'own-1']);
    expect(() => registry.register('own-1', own1)).toThrow(/already registered/);
    expect(() => registry.register('own-2', makeTransport('master-bot'))).toThrow(/Cross-bot transport mismatch/);

    registry.stop('own-1');
    expect(own1.close).toHaveBeenCalledTimes(1);
    expect(master.close).not.toHaveBeenCalled();
    expect(registry.listBotIds()).toEqual(['master-bot']);
  });

  it('retains a transport after close failure so revocation can retry disposal', () => {
    const registry = new BotTransportRegistry();
    const broken = makeTransport('own-broken');
    broken.close = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('socket close failed');
      })
      .mockImplementation(() => undefined);
    registry.register('own-broken', broken);

    expect(() => registry.stop('own-broken')).toThrow(/socket close failed/);
    expect(registry.get('own-broken')).toBe(broken);
    expect(registry.listBotIds()).toEqual(['own-broken']);

    registry.stop('own-broken');
    expect(broken.close).toHaveBeenCalledTimes(2);
    expect(registry.get('own-broken')).toBeUndefined();
    expect(registry.listBotIds()).toEqual([]);
  });

  it('attempts to close every transport during shutdown and reports any failures', () => {
    const registry = new BotTransportRegistry();
    const broken = makeTransport('own-broken');
    const healthy = makeTransport('own-healthy');
    broken.close = vi.fn(() => {
      throw new Error('socket close failed');
    });
    registry.register('own-broken', broken);
    registry.register('own-healthy', healthy);

    expect(() => registry.stopAll()).toThrow(AggregateError);
    expect(broken.close).toHaveBeenCalledOnce();
    expect(healthy.close).toHaveBeenCalledOnce();
    expect(registry.get('own-broken')).toBe(broken);
    expect(registry.get('own-healthy')).toBeUndefined();
  });

  it('encrypts, loads, and revokes per-botId auth state without plaintext storage', async () => {
    const rows = new Map<
      string,
      {
        botId: string;
        encryptedCreds: string;
        encryptedKeys: string;
        keyVersion: number;
        createdAt: Date;
        updatedAt: Date;
      }
    >();
    const repo = {
      findByBotId: async (botId: string) => rows.get(botId),
      upsertEncrypted: async (record: {
        botId: string;
        encryptedCreds: string;
        encryptedKeys: string;
        keyVersion: number;
        createdAt: Date;
        updatedAt: Date;
      }) => {
        rows.set(record.botId, record);
      },
      deleteByBotId: async (botId: string) => {
        rows.delete(botId);
      },
    } as unknown as DrizzleBotAuthStateRepository;

    const store = new EncryptedBotAuthStore(repo, randomBytes(32), 'key-v1');
    await store.save('own-1', { credsJson: '{"secret":"creds-1"}', keysJson: '{"secret":"keys-1"}' });

    const raw = rows.get('own-1')!;
    expect(raw.encryptedCreds).not.toContain('creds-1');
    expect(raw.encryptedKeys).not.toContain('keys-1');

    const loaded = await store.load('own-1');
    expect(loaded).toEqual({ credsJson: '{"secret":"creds-1"}', keysJson: '{"secret":"keys-1"}' });

    await store.revoke('own-1');
    expect(await store.load('own-1')).toBeUndefined();
  });
});
