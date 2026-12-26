import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { decryptAuthState, encryptAuthState } from './auth-state-encryption.js';

describe('Baileys auth-state encryption envelope', () => {
  it('round-trips serialized state using AES-256-GCM', () => {
    const key = randomBytes(32);
    const plaintext = Buffer.from('serialized-auth-state-fixture', 'utf8');

    const encrypted = encryptAuthState(plaintext, key, 'test-key-v1');

    expect(encrypted.algorithm).toBe('aes-256-gcm');
    expect(encrypted.keyId).toBe('test-key-v1');
    expect(decryptAuthState(encrypted, key)).toEqual(plaintext);
  });

  it('rejects keys with the wrong length', () => {
    expect(() => encryptAuthState(Buffer.from('state'), randomBytes(16), 'key-v1')).toThrow(
      'exactly 32 bytes',
    );
  });

  it('rejects ciphertext tampering', () => {
    const key = randomBytes(32);
    const encrypted = encryptAuthState(Buffer.from('state'), key, 'key-v1');
    const tampered = {
      ...encrypted,
      ciphertext: Buffer.from('tampered').toString('base64'),
    };

    expect(() => decryptAuthState(tampered, key)).toThrow('decryption failed');
  });

  it('rejects a modified authentication tag', () => {
    const key = randomBytes(32);
    const encrypted = encryptAuthState(Buffer.from('state'), key, 'key-v1');
    const tampered = {
      ...encrypted,
      authTag: Buffer.alloc(16, 1).toString('base64'),
    };

    expect(() => decryptAuthState(tampered, key)).toThrow('decryption failed');
  });
});

  it('rejects decryption with a different key', () => {
    const encrypted = encryptAuthState(Buffer.from('state'), randomBytes(32), 'key-v1');

    expect(() => decryptAuthState(encrypted, randomBytes(32))).toThrow('decryption failed');
  });
