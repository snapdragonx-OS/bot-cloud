import type { DrizzleBotAuthStateRepository } from '@bot-cloud/database';
import { decryptAuthState, encryptAuthState, type EncryptedStateEnvelope } from '@bot-cloud/server-core';

export interface SerializedBotAuthState {
  readonly credsJson: string;
  readonly keysJson: string;
}

/** Indicates stored auth-state integrity/key mismatch, not a transient transport failure. */
export class AuthStateIntegrityError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'AuthStateIntegrityError';
  }
}

/**
 * Encrypts and persists per-botId Baileys credentials and keys using AES-256-GCM.
 * Plaintext credentials or keys are never written to PostgreSQL or logged.
 */
export class EncryptedBotAuthStore {
  constructor(
    private readonly repository: DrizzleBotAuthStateRepository,
    private readonly encryptionKey: Uint8Array,
    private readonly keyId: string,
    private readonly keyVersion = 1,
  ) {}

  async save(botId: string, state: SerializedBotAuthState, now: Date = new Date()): Promise<void> {
    const encryptedCreds = JSON.stringify(
      encryptAuthState(Buffer.from(state.credsJson, 'utf8'), this.encryptionKey, this.keyId),
    );
    const encryptedKeys = JSON.stringify(
      encryptAuthState(Buffer.from(state.keysJson, 'utf8'), this.encryptionKey, this.keyId),
    );

    await this.repository.upsertEncrypted({
      botId,
      encryptedCreds,
      encryptedKeys,
      keyVersion: this.keyVersion,
      createdAt: now,
      updatedAt: now,
    });
  }

  async load(botId: string): Promise<SerializedBotAuthState | undefined> {
    const record = await this.repository.findByBotId(botId);
    if (!record) return undefined;

    if (record.keyVersion !== this.keyVersion) {
      throw new AuthStateIntegrityError('Stored auth-state key version does not match the configured key version.');
    }

    try {
      const credsEnvelope = JSON.parse(record.encryptedCreds) as EncryptedStateEnvelope;
      const keysEnvelope = JSON.parse(record.encryptedKeys) as EncryptedStateEnvelope;
      if (credsEnvelope.keyId !== this.keyId || keysEnvelope.keyId !== this.keyId) {
        throw new Error('Stored auth-state key ID does not match the configured key ID.');
      }

      return {
        credsJson: decryptAuthState(credsEnvelope, this.encryptionKey).toString('utf8'),
        keysJson: decryptAuthState(keysEnvelope, this.encryptionKey).toString('utf8'),
      };
    } catch (error) {
      if (error instanceof AuthStateIntegrityError) throw error;
      throw new AuthStateIntegrityError('Stored auth state is corrupt or cannot be decrypted.', { cause: error });
    }
  }

  async revoke(botId: string): Promise<void> {
    await this.repository.deleteByBotId(botId);
  }
}
