import { describe, expect, it } from 'vitest';
import { botOptionSchema, parseMetadataJob } from './index.js';

const validJob = {
  kind: 'identity-sync',
  accountId: 'b9f9c9d4-6e5f-4b85-a0b0-8d8b2e9c7a11',
  correlationId: '2c6f5e1a-0a9b-4e3d-9a42-0c1a5b8e2f11',
  requestedAt: '2026-12-26T07:00:00.000Z',
};

describe('metadata queue contract', () => {
  it('accepts only the allowlisted operational metadata fields', () => {
    expect(parseMetadataJob(validJob)).toEqual(validJob);
  });

  it('rejects message content and arbitrary provider payloads', () => {
    expect(() =>
      parseMetadataJob({
        ...validJob,
        messageBody: 'this must never be queued',
      }),
    ).toThrow();
  });

  it('rejects malformed identifiers', () => {
    expect(() =>
      parseMetadataJob({
        ...validJob,
        accountId: 'not-a-uuid',
      }),
    ).toThrow();
  });
});


describe('Bot Cloud product option contract', () => {
  it('accepts the three approved bot options', () => {
    expect(botOptionSchema.parse('BOT_PRIVATE')).toBe('BOT_PRIVATE');
    expect(botOptionSchema.parse('BOT_GRUP')).toBe('BOT_GRUP');
    expect(botOptionSchema.parse('OWN_BOT')).toBe('OWN_BOT');
  });

  it('rejects unknown bot options', () => {
    expect(() => botOptionSchema.parse('BOT_PUBLIC')).toThrow();
  });
});
