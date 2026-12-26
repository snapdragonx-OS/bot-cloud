import { describe, expect, it } from 'vitest';

import { loadRuntimeEnvironment } from './index.js';

const validEnvironment = {
  NODE_ENV: 'test',
  PORT: '3100',
  OWNER_WHATSAPP_NUMBER: '+6281234567890',
  MASTER_BOT_WHATSAPP_NUMBER: '+6281234567891',
};

describe('loadRuntimeEnvironment', () => {
  it('parses valid deployment configuration', () => {
    expect(loadRuntimeEnvironment(validEnvironment)).toMatchObject({
      NODE_ENV: 'test',
      PORT: 3100,
      OWNER_WHATSAPP_NUMBER: '+6281234567890',
      MASTER_BOT_WHATSAPP_NUMBER: '+6281234567891',
    });
  });

  it('rejects missing OWNER identity', () => {
    const incomplete = { ...validEnvironment };
    delete (incomplete as Partial<typeof validEnvironment>).OWNER_WHATSAPP_NUMBER;
    expect(() => loadRuntimeEnvironment(incomplete)).toThrow(
      'Runtime configuration is invalid',
    );
  });

  it('rejects malformed phone numbers', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        OWNER_WHATSAPP_NUMBER: '081234567890',
      }),
    ).toThrow('Runtime configuration is invalid');
  });

  it('rejects identical OWNER and Master Bot identities', () => {
    expect(() =>
      loadRuntimeEnvironment({
        ...validEnvironment,
        MASTER_BOT_WHATSAPP_NUMBER: validEnvironment.OWNER_WHATSAPP_NUMBER,
      }),
    ).toThrow('must be different');
  });
});
