import { describe, expect, it } from 'vitest';

import { toProviderTimestampMs } from './baileys.transport.js';

describe('Baileys provider message timestamp', () => {
  it('converts valid Unix-second timestamps to milliseconds', () => {
    expect(toProviderTimestampMs(1_800_000_000)).toBe(1_800_000_000_000);
    expect(toProviderTimestampMs('1800000000')).toBe(1_800_000_000_000);
  });

  it('fails closed for missing, malformed, zero, negative, or unsafe timestamps', () => {
    expect(toProviderTimestampMs(undefined)).toBeUndefined();
    expect(toProviderTimestampMs('not-a-timestamp')).toBeUndefined();
    expect(toProviderTimestampMs(0)).toBeUndefined();
    expect(toProviderTimestampMs(-1)).toBeUndefined();
    expect(toProviderTimestampMs(Number.MAX_SAFE_INTEGER + 1)).toBeUndefined();
  });
});
