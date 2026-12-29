import { describe, expect, it } from 'vitest';

import { isFreshInboundEvent } from './inbound-freshness.js';

describe('ADR-025 inbound freshness boundary', () => {
  const readyBoundaryMs = 1_800_000_000_500;
  const nowMs = readyBoundaryMs + 2_000;

  it('accepts only provider timestamps strictly after READY and not later than receipt time', () => {
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, readyBoundaryMs, nowMs)).toBe(true);
    expect(isFreshInboundEvent(readyBoundaryMs + 3_000, readyBoundaryMs, nowMs)).toBe(false);
  });

  it('rejects events at or before READY', () => {
    expect(isFreshInboundEvent(readyBoundaryMs, readyBoundaryMs, nowMs)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs - 1_000, readyBoundaryMs, nowMs)).toBe(false);
  });

  it('fails closed when provider timestamp, READY boundary, or receipt time is missing or invalid', () => {
    expect(isFreshInboundEvent(undefined, readyBoundaryMs, nowMs)).toBe(false);
    expect(isFreshInboundEvent(Number.NaN, readyBoundaryMs, nowMs)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, undefined, nowMs)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, Number.NaN, nowMs)).toBe(false);
    expect(isFreshInboundEvent(readyBoundaryMs + 1_000, readyBoundaryMs, Number.NaN)).toBe(false);
  });
});
