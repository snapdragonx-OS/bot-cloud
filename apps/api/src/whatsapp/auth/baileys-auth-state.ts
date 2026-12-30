import {
  BufferJSON,
  initAuthCreds,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataTypeMap,
} from '@whiskeysockets/baileys';
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { EncryptedBotAuthStore, SerializedBotAuthState } from './bot-auth-store.js';

const MASTER_BOT_ID = 'master-bot';

const AUTH_KEY_TYPES = [
  'pre-key',
  'session',
  'sender-key',
  'sender-key-memory',
  'app-state-sync-key',
  'app-state-sync-version',
  'lid-mapping',
  'device-list',
  'tctoken',
  'identity-key',
  'message-secret',
] as const;

export interface LoadedBaileysAuthState {
  readonly state: AuthenticationState;
  readonly saveState: () => Promise<void>;
}

/**
 * Creates the Baileys state adapter used by both Master Bot and OWN BOT.
 * Credentials and Signal keys are encrypted together before persistence.
 */
export async function createBaileysAuthState(
  authStore: EncryptedBotAuthStore,
  botId: string,
): Promise<LoadedBaileysAuthState> {
  const stored = await authStore.load(botId);
  const creds: AuthenticationCreds = stored
    ? (JSON.parse(stored.credsJson, BufferJSON.reviver) as AuthenticationCreds)
    : initAuthCreds();
  const keyMap: Record<string, Record<string, unknown>> = stored
    ? (JSON.parse(stored.keysJson, BufferJSON.reviver) as Record<string, Record<string, unknown>>)
    : {};

  let saveQueue: Promise<void> = Promise.resolve();
  const saveState = async (): Promise<void> => {
    const serialized: SerializedBotAuthState = {
      credsJson: JSON.stringify(creds, BufferJSON.replacer),
      keysJson: JSON.stringify(keyMap, BufferJSON.replacer),
    };
    const write = saveQueue.then(() => authStore.save(botId, serialized));
    saveQueue = write.catch(() => undefined);
    await write;
  };

  const keys: AuthenticationState['keys'] = {
    get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
      const bucket = keyMap[type] ?? {};
      const result: Record<string, SignalDataTypeMap[T]> = {};
      for (const id of ids) {
        if (bucket[id] !== undefined) result[id] = bucket[id] as SignalDataTypeMap[T];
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
  };

  // Baileys 7.2.x uses this optional extension for message-secret cleanup.
  // Keep it available even when the installed public SignalDataTypeMap omits
  // the newer key type from its declaration.
  Object.assign(keys, {
    listIds: async (type: string): Promise<string[]> => Object.keys(keyMap[type] ?? {}),
  });

  const state: AuthenticationState = { creds, keys };

  return { state, saveState };
}

/**
 * Migrates a legacy Baileys multi-file Master Bot session into the encrypted
 * database store. The source directory is removed only after the encrypted
 * record has been written, decrypted, and validated successfully.
 */
export async function loadMasterBotAuthState(
  authStore: EncryptedBotAuthStore,
  legacyDirectories: readonly string[],
): Promise<LoadedBaileysAuthState | undefined> {
  // Validate any existing encrypted record before considering a legacy local
  // session. A wrong/missing/corrupt key must fail closed and must never allow
  // migration to overwrite the ciphertext that could not be decrypted.
  await authStore.load(MASTER_BOT_ID);

  // A newly paired local session may take precedence over an older encrypted
  // record only after the existing record has been successfully decrypted.
  for (const directory of legacyDirectories) {
    let files: string[];
    try {
      files = await readdir(directory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }

    if (!files.includes('creds.json')) continue;

    const creds = JSON.parse(
      await readFile(join(directory, 'creds.json'), 'utf8'),
      BufferJSON.reviver,
    ) as AuthenticationCreds;
    if (!creds.me) continue;

    const keys: Record<string, Record<string, unknown>> = {};
    const keyFiles = files.filter((file) => file.endsWith('.json') && file !== 'creds.json');

    for (const file of keyFiles) {
      const type = AUTH_KEY_TYPES.find((candidate) => file.startsWith(`${candidate}-`));
      if (!type) {
        throw new Error('Legacy Master Bot auth state contains an unrecognized key file.');
      }
      const id = file.slice(type.length + 1, -'.json'.length);
      if (!id) throw new Error('Legacy Master Bot auth state contains an invalid key filename.');
      keys[type] ??= {};
      keys[type][id] = JSON.parse(await readFile(join(directory, file), 'utf8'), BufferJSON.reviver);
    }

    const legacyState: SerializedBotAuthState = {
      credsJson: JSON.stringify(creds, BufferJSON.replacer),
      keysJson: JSON.stringify(keys, BufferJSON.replacer),
    };
    await authStore.save(MASTER_BOT_ID, legacyState);

    const verified = await authStore.load(MASTER_BOT_ID);
    if (!verified) throw new Error('Encrypted Master Bot auth-state migration could not be verified.');
    const verifiedCreds = JSON.parse(verified.credsJson, BufferJSON.reviver) as AuthenticationCreds;
    if (
      !verifiedCreds.me ||
      verified.credsJson !== legacyState.credsJson ||
      verified.keysJson !== legacyState.keysJson
    ) {
      throw new Error('Encrypted Master Bot auth-state migration validation failed.');
    }

    await rm(directory, { recursive: true, force: false });
    return createBaileysAuthState(authStore, MASTER_BOT_ID);
  }

  // Fall back to the existing encrypted session only when no newly paired
  // plaintext session is present.
  const stored = await authStore.load(MASTER_BOT_ID);
  if (!stored) return undefined;

  const loaded = await createBaileysAuthState(authStore, MASTER_BOT_ID);
  if (!loaded.state.creds.me) {
    throw new Error('Encrypted Master Bot auth state has no linked-device identity.');
  }
  return loaded;
}
