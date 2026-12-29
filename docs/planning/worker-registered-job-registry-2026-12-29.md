# Worker Registered Job Registry — 2026-12-29

**Status:** PARTIALLY IMPLEMENTED — registry core only; no queue consumer enabled  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/foundation-remediation`  
**Decision authority:** OWNER  
**Controlling decisions:** OD-004, OD-018, OD-022, OD-023; ADR-008, ADR-022, ADR-025

## 1. Approved contract

OD-004 selects a Registered Job Registry:

- Workers may process registered jobs only.
- Every job must declare an input contract and validate its input.
- Every job must declare an execution limit and explicit failure behavior.
- Idempotency must be considered to prevent duplicate processing.
- Unknown or unregistered jobs must never execute.

ADR-008 selects BullMQ 6.x with its PostgreSQL backend, using a direct (non-pooled) Neon connection. It allows scheduled platform maintenance, metadata-only reconciliation, and delayed tasks only where the work can be reconstructed from approved identifiers and configuration. It prohibits message-dependent deferred work.

OD-018 / ADR-025 remain controlling for inbound events: no inbound WhatsApp message, command, provider event, message body, media, or inbound receipt may be persisted or queued for replay/deferred processing.

## 2. Registry core implemented

The Worker now contains `apps/worker/src/job-registry.ts`:

- Explicit registration by stable lowercase job name.
- Duplicate registration rejection.
- Unknown job rejection through `UnrecoverableJobError`.
- Per-job payload validation before handler invocation.
- Per-job positive execution timeout and AbortSignal cancellation request.
- Per-job retry/backoff contract exposed to the queue adapter.
- Required non-empty stable idempotency key.
- Invalid payload, attempt, and idempotency metadata are classified as unrecoverable.
- Handler failures propagate unchanged so the queue adapter can apply the registered retry policy.
- The registry does not auto-register jobs or accept arbitrary job names.

Tests in `apps/worker/src/job-registry.spec.ts` cover successful execution, duplicate/unknown registration, invalid payloads, invalid attempt/idempotency metadata, timeout cancellation, retry-policy exposure, handler failures, and invalid execution limits.

The Worker entry point initializes an empty registry and explicitly reports that no queue adapter or production job handlers are enabled. No unapproved business job has been invented.

## 3. Not yet implemented

The following remain part of FND-02 and must not be represented as complete:

1. BullMQ Worker/Queue adapter using ADR-008's PostgreSQL backend.
2. Pinned runtime dependencies and matching `package-lock.json` entries for BullMQ and its direct PostgreSQL connection path.
3. Direct Neon connection configuration, bounded pool/listener capacity, and startup validation.
4. Concrete production job definitions with approved purpose, payload schema, timeout, concurrency, retry/backoff, failure classification, and idempotency semantics.
5. Integration tests proving only registered jobs execute through BullMQ and that persisted job data contains only allowlisted operational metadata.
6. Graceful queue startup/shutdown and bounded in-flight work handling.
7. Queue operational visibility and recovery verification.

The current Worker remains a lifecycle shell. The registry core is not a functioning queue consumer and does not claim that it is.

## 4. Retention boundary

OD-022 has approved these durations:

| BullMQ record | Retention |
|---|---:|
| Completed jobs | 24 hours |
| Failed jobs | 7 days |

The BullMQ adapter must apply these exact values and document the relevant completion/failure timestamps and cleanup semantics. Retention does not authorize storing inbound receipts or message content.

The other OD-022 categories are separate implementation work:

| Data category | Retention |
|---|---:|
| Application logs | 7 days |
| Security events | 7 days |
| Outbound delivery receipts | 7 days |

Do not invent storage tables or begin collecting new data merely to implement retention. First inventory the actual approved stores and their timestamp fields. REVOKED bot data and account-deletion dependencies remain subject to their immediate deletion rules, regardless of ordinary retention windows.

## 5. Required verification before FND-02 can close

- Clean `npm ci`, worker build/type-check, and CI.
- PostgreSQL-backed BullMQ integration tests on PostgreSQL 18 using the direct connection path.
- Tests for unknown job rejection, strict payload rejection, timeout, retry/backoff, duplicate execution/idempotency, and graceful shutdown.
- Canary assertions proving message bodies, media, full provider objects, secrets, and inbound IDs never enter BullMQ job data or logs.
- Verification of OD-022 cleanup behavior for completed/failed BullMQ jobs.
- OWNER review of the completed branch implementation; no merge/deployment is implied by this document.

## 6. Branch and operational boundaries

All work remains on `sanjidewe/foundation-remediation`. No merge, production deployment, production database mutation, or live WhatsApp operation is authorized by this engineering note.
