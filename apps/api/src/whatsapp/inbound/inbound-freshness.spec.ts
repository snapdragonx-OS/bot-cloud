import { describe, expect, it } from 'vitest';

import { isFreshInboundEvent } from './inbound-freshness.js';

describe('ADR-025 inbound freshness boundary', () => {
  const readyBoundaryMs = 1_800_000_000_500;

  it('accepts only provider timestamps strictly after READY', () => {
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, readyBoundaryMs)).toBe(true);
  });

  it('rejects events at or before READY', () => {
    expect(isFreshInboundEvent(readyBoundaryMs, readyBoundaryMs)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs - 1_000, readyBoundaryMs)).toBe(false);
  });

  it('fails closed when provider timestamp or READY boundary is missing or invalid', () => {
    expect(isFreshInboundEvent(undefined, readyBoundaryMs)).toBe(false);
    expect(isFreshInboundEvent(Number.NaN, readyBoundaryMs)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, undefined)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, Number.NaN)).toBe(false);
  });
});
