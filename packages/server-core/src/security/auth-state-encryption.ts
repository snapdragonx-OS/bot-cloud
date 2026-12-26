import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const AAD = Buffer.from('bot-cloud:baileys-auth-state:v1', 'utf8');
const KEY_BYTES = 32;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

export interface EncryptedStateEnvelope {
  readonly schemaVersion: 1;
  readonly algorithm: typeof ALGORITHM;
  readonly keyId: string;
  readonly iv: string;
  readonly authTag: string;
  readonly ciphertext: string;
}

function assertKey(key: Uint8Array): void {
  if (key.byteLength !== KEY_BYTES) {
    throw new Error('Auth-state encryption key must contain exactly 32 bytes.');
  }
}

function decodeBase64(value: string, field: string): Buffer {
  const decoded = Buffer.from(value, 'base64');
  if (decoded.toString('base64') !== value) {
    throw new Error(`Encrypted auth-state envelope has invalid ${field} encoding.`);
  }
  return decoded;
}

/**
 * Encrypts serialized auth-state bytes using authenticated encryption.
 * Key retrieval, rotation, and durable storage remain the responsibility of
 * the deployment secret manager and the encrypted auth-state repository.
 */
export function encryptAuthState(
  plaintext: Uint8Array,
  key: Uint8Array,
  keyId: string,
): EncryptedStateEnvelope {
  assertKey(key);
  if (!keyId.trim()) throw new Error('Auth-state encryption key ID is required.');

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(AAD);

  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);

  return {
    schemaVersion: 1,
    algorithm: ALGORITHM,
    keyId,
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

export function decryptAuthState(
  envelope: EncryptedStateEnvelope,
  key: Uint8Array,
): Buffer {
  assertKey(key);

  if (envelope.schemaVersion !== 1 || envelope.algorithm !== ALGORITHM || !envelope.keyId.trim()) {
    throw new Error('Unsupported encrypted auth-state envelope.');
  }

  const iv = decodeBase64(envelope.iv, 'IV');
  const authTag = decodeBase64(envelope.authTag, 'authentication tag');
  const ciphertext = decodeBase64(envelope.ciphertext, 'ciphertext');

  if (iv.byteLength !== IV_BYTES || authTag.byteLength !== AUTH_TAG_BYTES) {
    throw new Error('Encrypted auth-state envelope has invalid cryptographic parameters.');
  }

  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAAD(AAD);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error('Auth-state decryption failed. Verify the key and encrypted data.');
  }
}
