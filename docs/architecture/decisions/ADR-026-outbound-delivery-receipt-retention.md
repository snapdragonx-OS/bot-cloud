> **IMPLEMENTATION STATUS UPDATE — 2027-01-01:** The source implementation described below is present, and configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). The paragraph below that says CI verification is pending is historical and superseded. Keep only failure-path/overlap and operational evidence gates open; do not reopen receipt-retention implementation.

# ADR-026 — Outbound Delivery Receipt Minimization and Bounded Retention

**Status:** ACCEPTED — OWNER APPROVED (2026-12-31)  
**Decision authority:** Project Owner  
**Related decisions:** OD-005, OD-016, OD-019, OD-022, OD-024  
**Related implementation:** `outbound_delivery_receipts`, `OutboundReceiptRetentionService`, registered `retention.cleanup` Worker job

## Context

The existing outbound delivery flow creates a receipt in `UNKNOWN` before invoking the WhatsApp provider, then updates that row as provider outcome and delivery status information become available. This provides a record for ambiguous outcomes and supports operational diagnosis, but retaining successful receipts for the full ordinary retention period creates avoidable database storage and write/cleanup work.

The OWNER approved reducing durable outbound receipt retention while preserving failure diagnosis and the existing no-retry policy. This decision is specific to outbound metadata. It does not authorize storing inbound messages, inbound receipts, message bodies, media, or provider payloads.

## Decision

1. **SUCCESS:** Delete the durable receipt after successful delivery is confirmed. Do not retain successful outbound receipts permanently or for the ordinary seven-day failure window.
2. **FAILED:** Retain the receipt for a maximum of seven days, then delete it automatically.
3. **UNKNOWN:** Retain the receipt for a maximum of seven days, then delete it automatically.
4. **Cleanup cadence:** Run the registered cleanup every hour.
5. **Cleanup batch:** Delete no more than 1,000 eligible outbound receipt rows per batch. Later scheduled passes must continue bounded progress until the eligible backlog is cleared.
6. **No retry behavior change:** Do not automatically retry, manually resend, or recover failed or UNKNOWN outbound attempts. Preserve OD-005.
7. **Deletion precedence:** OWN BOT revocation and account deletion continue to take precedence over ordinary receipt retention.

## Implementation constraints

- Preserve the initial minimal `UNKNOWN` receipt where required to represent an ambiguous attempt and preserve the current fail-closed behavior when the initial receipt write fails.
- Once success is confirmed, remove the corresponding durable receipt. Ensure late provider status events cannot recreate a deleted success receipt or cause an incorrect transition.
- Retain sufficient metadata for diagnosing FAILED and UNKNOWN outcomes during the seven-day window. Do not store recipient identifiers, message bodies, media, or raw provider payloads in the receipt.
- Implement bounded, repeatable deletion at the repository/database layer. The 1,000-row limit must apply to outbound receipt deletion itself, not only to BullMQ job cleanup.
- Make cleanup safe to repeat after partial progress, process restart, or database interruption. Avoid unbounded `DELETE ... RETURNING` operations.
- Define and test the timestamp used for the seven-day cutoff for unresolved UNKNOWN attempts and terminal FAILED outcomes.
- Keep BullMQ payloads metadata-only and do not introduce inbound/message-dependent jobs.
- Do not change production database state or deploy as part of this ADR.

## Verification requirements

- A confirmed SUCCESS receipt is deleted after confirmation.
- FAILED and UNKNOWN receipts remain available within the seven-day window and become eligible for deletion after the boundary.
- Each cleanup pass deletes at most 1,000 receipt rows.
- A backlog larger than 1,000 is cleared across multiple scheduled passes.
- Partial deletion, repeated execution, process restart, and database interruption do not lose eligible progress or delete non-expired failure records.
- Late provider acknowledgements and status updates are safe when the receipt has already been deleted.
- Existing OD-005 no-auto-retry/no-manual-resend behavior remains unchanged.
- Tests verify that inbound receipts and inbound message content are not introduced.

## Consequences

**Positive:** lower long-term receipt storage, fewer retained successful rows, bounded cleanup work, and continued diagnostic visibility for failed/ambiguous outcomes.

**Trade-offs:** successful delivery history is no longer available from the receipt table after confirmation. The initial UNKNOWN insert and subsequent status update may still occur before the SUCCESS row is deleted, so this policy does not eliminate all per-attempt database writes. Actual write reduction and 100-user burst capacity must be measured through controlled load tests.

## Implementation status

**Source implementation committed on the working branch; CI verification pending.** The repository now deletes provider-confirmed `DELIVERED`, `READ`, and `PLAYED` receipts, and the retention repository limits each FAILED/UNKNOWN deletion pass to 1,000 rows with status/cutoff rechecks. Worker integration coverage was added for success deletion, recent/expired FAILED retention, and a 1,005-row backlog across multiple passes. Configured CI subsequently passed at the reference HEAD; only the separately listed operational/failure-path evidence remains open. No production database mutation or deployment has been performed.
