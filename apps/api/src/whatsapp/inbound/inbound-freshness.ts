/**
 * ADR-025 provider timestamp check. Missing or ambiguous timestamps fail closed.
 */
export function isFreshInboundEvent(
  providerTimestampMs: number | undefined,
  readyBoundaryMs: number | undefined,
): boolean {
  return (
    providerTimestampMs !== undefined &&
    Number.isSafeInteger(providerTimestampMs) &&
    providerTimestampMs > 0 &&
    readyBoundaryMs !== undefined &&
    Number.isFinite(readyBoundaryMs) &&
    providerTimestampMs > readyBoundaryMs
  );
}
