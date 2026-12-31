import { BufferJSON, initAuthCreds, type AuthenticationState, type SignalDataTypeMap } from '@whiskeysockets/baileys';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EncryptedBotAuthStore } from './bot-auth-store.js';
import { createBaileysAuthState, loadMasterBotAuthState } from './baileys-auth-state.js';
import type { DrizzleBotAuthStateRepository } from '@bot-cloud/database';

describe('Master Bot encrypted auth-state migration', () => {
  let directory: string | undefined;

  afterEach(async () => {
    if (directory) await rm(directory, { recursive: true, force: true });
    directory = undefined;
  });

  function createStore(beforeWrite?: (writeNumber: number) => Promise<void>) {
    type AuthStateRecord = {
      botId: string;
      encryptedCreds: string;
      encryptedKeys: string;
      keyVersion: number;
      createdAt: Date;
      updatedAt: Date;
    };
    const records = new Map<string, AuthStateRecord>();
    let writeNumber = 0;
    const repository = {
      findByBotId: vi.fn(async (botId: string) => records.get(botId)),
      upsertEncrypted: vi.fn(async (record: AuthStateRecord) => {
        const currentWrite = writeNumber++;
        await beforeWrite?.(currentWrite);
        records.set(record.botId, record);
      }),
      deleteByBotId: vi.fn(async (botId: string) => {
        records.delete(botId);
      }),
    };
    const store = new EncryptedBotAuthStore(
      repository as unknown as DrizzleBotAuthStateRepository,
      randomBytes(32),
      'test-key',
    );
    return { store, records };
  }

  it('rejects encrypted records whose key ID differs from the configured shared key ID', async () => {
    const { store, records } = createStore();
    await store.save('own-bot-key-id', {
      credsJson: JSON.stringify({ fixture: 'credentials' }),
      keysJson: JSON.stringify({ fixture: 'keys' }),
    });

    const record = records.get('own-bot-key-id');
    if (!record) throw new Error('Expected encrypted auth-state record.');
    const envelope = JSON.parse(record.encryptedCreds) as { keyId: string };
    records.set('own-bot-key-id', {
      ...record,
      encryptedCreds: JSON.stringify({ ...envelope, keyId: 'unexpected-key-id' }),
    });

    await expect(store.load('own-bot-key-id')).rejects.toMatchObject({
      message: 'Stored auth state is corrupt or cannot be decrypted.',
      cause: expect.objectContaining({
        message: 'Stored auth-state key ID does not match the configured key ID.',
      }),
    });
  });

  it('rejects encrypted records whose key version differs from the configured key version', async () => {
    const { store, records } = createStore();
    await store.save('own-bot-key-version', {
      credsJson: JSON.stringify({ fixture: 'credentials' }),
      keysJson: JSON.stringify({ fixture: 'keys' }),
    });

    const record = records.get('own-bot-key-version');
    if (!record) throw new Error('Expected encrypted auth-state record.');
    records.set('own-bot-key-version', { ...record, keyVersion: 2 });

    await expect(store.load('own-bot-key-version')).rejects.toThrow('key version does not match');
  });

  it('migrates credentials and Signal keys before deleting the plaintext legacy directory', async () => {
    directory = await mkdtemp(join(tmpdir(), 'bot-cloud-auth-'));
    const creds = initAuthCreds();
    creds.me = { id: '628123456789@s.whatsapp.net', name: 'Master Bot' };
    const preKey = { public: randomBytes(32), private: randomBytes(32) };
    const messageSecretId = 'user@s.whatsapp.net_message-1';
    const messageSecret = randomBytes(32);
    await writeFile(join(directory, 'creds.json'), JSON.stringify(creds, BufferJSON.replacer));
    await writeFile(join(directory, 'pre-key-1.json'), JSON.stringify(preKey, BufferJSON.replacer));
    await writeFile(
      join(directory, `message-secret-${messageSecretId}.json`),
      JSON.stringify(messageSecret, BufferJSON.replacer),
    );

    const { store, records } = createStore();
    const loaded = await loadMasterBotAuthState(store, [directory]);

    expect(loaded?.state.creds.me?.id).toBe('628123456789@s.whatsapp.net');
    expect(await loaded?.state.keys.get('pre-key', ['1'])).toEqual({ '1': preKey });
    const messageSecretType = 'message-secret' as keyof SignalDataTypeMap;
    expect(await loaded?.state.keys.get(messageSecretType, [messageSecretId])).toEqual({
      [messageSecretId]: messageSecret,
    });
    const keysWithListIds = loaded!.state.keys as AuthenticationState['keys'] & {
      listIds?: (type: string) => Promise<string[]>;
    };
    expect(await keysWithListIds.listIds?.('message-secret')).toContain(messageSecretId);
    expect(records.has('master-bot')).toBe(true);
    await expect(readdir(directory)).rejects.toMatchObject({ code: 'ENOENT' });

    const restored = await loadMasterBotAuthState(store, []);
    expect(restored?.state.creds.me?.id).toBe('628123456789@s.whatsapp.net');
    expect(await restored?.state.keys.get('pre-key', ['1'])).toEqual({ '1': preKey });
    expect(await restored?.state.keys.get(messageSecretType, [messageSecretId])).toEqual({
      [messageSecretId]: messageSecret,
    });
    await expect(readdir(directory)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('replaces a revoked encrypted session with a newly paired legacy session', async () => {
    directory = await mkdtemp(join(tmpdir(), 'bot-cloud-auth-'));
    const { store } = createStore();

    const oldCreds = initAuthCreds();
    oldCreds.me = { id: '628111111111@s.whatsapp.net', name: 'Old Master Bot session' };
    await store.save('master-bot', {
      credsJson: JSON.stringify(oldCreds, BufferJSON.replacer),
      keysJson: JSON.stringify({ session: { old: randomBytes(32) } }, BufferJSON.replacer),
    });

    const newCreds = initAuthCreds();
    newCreds.me = { id: '628123456789@s.whatsapp.net', name: 'New Master Bot session' };
    const newSessionKey = randomBytes(32);
    await writeFile(join(directory, 'creds.json'), JSON.stringify(newCreds, BufferJSON.replacer));
    await writeFile(join(directory, 'session-new-session.json'), JSON.stringify(newSessionKey, BufferJSON.replacer));

    const loaded = await loadMasterBotAuthState(store, [directory]);

    expect(loaded?.state.creds.me?.id).toBe('628123456789@s.whatsapp.net');
    expect(await loaded?.state.keys.get('session', ['new-session'])).toEqual({
      'new-session': newSessionKey,
    });
    expect(await loaded?.state.keys.get('session', ['old'])).toEqual({});
    await expect(readdir(directory)).rejects.toMatchObject({ code: 'ENOENT' });
  });


  it('preserves existing encrypted state and legacy files when the configured key version is invalid', async () => {
    directory = await mkdtemp(join(tmpdir(), 'bot-cloud-auth-'));
    const creds = initAuthCreds();
    creds.me = { id: '628123456789@s.whatsapp.net', name: 'New local session' };
    await writeFile(join(directory, 'creds.json'), JSON.stringify(creds, BufferJSON.replacer));

    const { store, records } = createStore();
    await store.save('master-bot', {
      credsJson: JSON.stringify({ fixture: 'existing encrypted credentials' }),
      keysJson: JSON.stringify({ fixture: 'existing encrypted keys' }),
    });
    const record = records.get('master-bot');
    if (!record) throw new Error('Expected existing encrypted auth-state record.');
    records.set('master-bot', { ...record, keyVersion: 2 });
    const preserved = records.get('master-bot');

    await expect(loadMasterBotAuthState(store, [directory])).rejects.toThrow('key version does not match');
    expect(records.get('master-bot')).toEqual(preserved);
    await expect(readFile(join(directory, 'creds.json'), 'utf8')).resolves.toContain('registered');
  });

  it('serializes concurrent auth-state writes so an older snapshot cannot overwrite newer keys', async () => {
    let releaseFirstWrite!: () => void;
    let signalFirstWriteStarted!: () => void;
    const firstWriteGate = new Promise<void>((resolve) => {
      releaseFirstWrite = resolve;
    });
    const firstWriteStarted = new Promise<void>((resolve) => {
      signalFirstWriteStarted = resolve;
    });
    const { store } = createStore(async (writeNumber) => {
      if (writeNumber === 0) {
        signalFirstWriteStarted();
        await firstWriteGate;
      }
    });
    const auth = await createBaileysAuthState(store, 'master-bot');
    const preKey = { public: randomBytes(32), private: randomBytes(32) };

    const firstWrite = auth.state.keys.set({ 'pre-key': { '1': preKey } });
    await firstWriteStarted;
    const secondWrite = auth.state.keys.set({
      session: { 'user@s.whatsapp.net': randomBytes(32) },
    });
    releaseFirstWrite();
    await Promise.all([firstWrite, secondWrite]);

    const restored = await createBaileysAuthState(store, 'master-bot');
    expect(await restored.state.keys.get('pre-key', ['1'])).toHaveProperty('1');
    expect(await restored.state.keys.get('session', ['user@s.whatsapp.net'])).toHaveProperty('user@s.whatsapp.net');
  });

  it('does not delete or persist a legacy directory containing an unknown key file', async () => {
    directory = await mkdtemp(join(tmpdir(), 'bot-cloud-auth-'));
    const creds = initAuthCreds();
    creds.me = { id: '628123456789@s.whatsapp.net', name: 'Master Bot' };
    await writeFile(join(directory, 'creds.json'), JSON.stringify(creds, BufferJSON.replacer));
    await writeFile(join(directory, 'unknown-key-1.json'), JSON.stringify({ value: 'fixture' }));

    const { store, records } = createStore();
    await expect(loadMasterBotAuthState(store, [directory])).rejects.toThrow('unrecognized key file');
    expect(records.has('master-bot')).toBe(false);
    expect(await readFile(join(directory, 'creds.json'), 'utf8')).toContain('registered');
  });

  it('returns undefined when neither encrypted nor legacy credentials exist', async () => {
    directory = await mkdtemp(join(tmpdir(), 'bot-cloud-auth-'));
    const { store } = createStore();

    await expect(loadMasterBotAuthState(store, [directory])).resolves.toBeUndefined();
  });
});
