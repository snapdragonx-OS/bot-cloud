/**
 * ADR-025 provider timestamp check. Missing, ambiguous, or future timestamps fail closed.
 */
export function isFreshInboundEvent(
  providerTimestampMs: number | undefined,
  readyBoundaryMs: number | undefined,
  nowMs: number = Date.now(),
): boolean {
  return (
    providerTimestampMs !== undefined &&
    Number.isSafeInteger(providerTimestampMs) &&
    providerTimestampMs > 0 &&
    readyBoundaryMs !== undefined &&
    Number.isFinite(readyBoundaryMs) &&
    Number.isSafeInteger(nowMs) &&
    providerTimestampMs > readyBoundaryMs &&
    providerTimestampMs <= nowMs
  );
}
