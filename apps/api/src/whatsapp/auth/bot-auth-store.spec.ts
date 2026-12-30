import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { DrizzleBotAuthStateRepository } from '@bot-cloud/database';

import { AuthStateIntegrityError, EncryptedBotAuthStore } from './bot-auth-store.js';

function makeStoreHarness() {
  const records = new Map<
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
  const repository = {
    findByBotId: async (botId: string) => records.get(botId),
    upsertEncrypted: async (record: (typeof records extends Map<string, infer T> ? T : never)) => {
      records.set(record.botId, record);
    },
    deleteByBotId: async (botId: string) => {
      records.delete(botId);
    },
  } as unknown as DrizzleBotAuthStateRepository;
  const key = randomBytes(32);
  return { records, key, store: new EncryptedBotAuthStore(repository, key, 'test-key') };
}

describe('EncryptedBotAuthStore integrity failures', () => {
  it('classifies a configured key-version mismatch as an auth-state integrity failure', async () => {
    const { records, key, store } = makeStoreHarness();
    await store.save('own-1', { credsJson: '{}', keysJson: '{}' });
    const record = records.get('own-1');
    if (!record) throw new Error('Expected encrypted auth-state record.');
    records.set('own-1', { ...record, keyVersion: 2 });

    const wrongVersion = new EncryptedBotAuthStore(
      {
        findByBotId: async (botId: string) => records.get(botId),
      } as unknown as DrizzleBotAuthStateRepository,
      key,
      'test-key',
    );
    await expect(wrongVersion.load('own-1')).rejects.toBeInstanceOf(AuthStateIntegrityError);
  });

  it('classifies corrupt envelopes and wrong encryption keys without changing stored ciphertext', async () => {
    const { records, key, store } = makeStoreHarness();
    await store.save('own-1', { credsJson: '{}', keysJson: '{}' });
    const record = records.get('own-1');
    if (!record) throw new Error('Expected encrypted auth-state record.');

    records.set('own-1', { ...record, encryptedCreds: 'not-json' });
    const corruptSnapshot = records.get('own-1');
    await expect(store.load('own-1')).rejects.toBeInstanceOf(AuthStateIntegrityError);
    expect(records.get('own-1')).toEqual(corruptSnapshot);

    records.set('own-1', record);
    const wrongKey = new EncryptedBotAuthStore(
      {
        findByBotId: async (botId: string) => records.get(botId),
      } as unknown as DrizzleBotAuthStateRepository,
      randomBytes(32),
      'test-key',
    );
    await expect(wrongKey.load('own-1')).rejects.toBeInstanceOf(AuthStateIntegrityError);
    expect(records.get('own-1')).toEqual(record);
  });
});
