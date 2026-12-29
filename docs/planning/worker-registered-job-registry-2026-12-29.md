# Worker Registered Job Registry — 2026-12-29

**Status:** IN PROGRESS — registry, BullMQ consumer, and BullMQ retention cleanup implemented; acceptance verification remains open  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/foundation-remediation`  
**Decision authority:** OWNER  
**Controlling decisions:** OD-004, OD-018, OD-022, OD-023; ADR-008, ADR-022, ADR-025

## 1. Approved contract

OD-004 selects a Registered Job Registry:

- Workers may process registered jobs only.
- Every job must declare and validate its input contract.
- Every job must declare an execution limit and explicit failure behavior.
- Idempotency must be considered to prevent duplicate processing.
- Unknown or unregistered jobs must never execute.

ADR-008 selects BullMQ 6.x with its PostgreSQL backend, using a direct, non-pooled Neon connection. It allows scheduled platform maintenance, metadata-only reconciliation, and delayed tasks only where the work can be reconstructed from approved identifiers and configuration. It prohibits message-dependent deferred work.

OD-018 / ADR-025 remain controlling for inbound events: no inbound WhatsApp message, command, provider event, message body, media, or inbound receipt may be persisted or queued for replay/deferred processing.

## 2. Implemented

### Registered job registry

`apps/worker/src/job-registry.ts` provides:

- Explicit registration by stable lowercase job name; duplicate names are rejected.
- Unknown jobs, invalid payloads, invalid attempts, and empty idempotency keys are classified as unrecoverable.
- Strict per-job payload validation before handler invocation.
- Per-job execution timeout with AbortSignal cancellation.
- Per-job retry/backoff policy exposed to the BullMQ scheduler/processor.
- Stable idempotency keys and in-process duplicate-execution suppression. A timed-out handler retains its active key until its underlying promise settles, preventing overlapping retry execution.
- Handler failures propagate to BullMQ for retry classification.

The BullMQ processor maps registry validation/registration failures to BullMQ's unrecoverable error type, so unknown jobs are not repeatedly retried.

### BullMQ PostgreSQL worker

- Worker dependencies are pinned in `apps/worker/package.json` and the root `package-lock.json`: BullMQ 6.9.3, `@nestjs/bullmq` 12.1.0, `pg` 8.16.3, and aligned NestJS 12.7.6 packages.
- The Worker uses BullMQ's PostgreSQL backend and a dedicated `DATABASE_DIRECT_URL`; it does not fall back to the pooled application URL.
- `createWorkerPostgresConnection` rejects missing, malformed, non-PostgreSQL, and Neon `-pooler` endpoints. Each backend pool is capped at one connection. BullMQ manages its own internal schema.
- Nest application-context startup waits for the queue scheduler and Worker providers. Shutdown hooks are enabled.
- Failure logs expose only whether the job name was registered and whether the failure is retryable/unrecoverable; job payloads are not logged.

### Only approved production job currently registered

`retention.cleanup` is scheduled platform maintenance, not deferred message processing. Its strict payload contains only the fixed scheduler ID. It cleans:

| BullMQ record | Approved retention |
|---|---:|
| Completed jobs | 24 hours |
| Failed jobs | 7 days |

The queue defaults apply BullMQ's age-based removal settings. A recurring scheduler also runs explicit cleanup in bounded batches. The cleanup operation is safe to repeat. No identity-sync, connection-health, message-processing, or other unapproved business job is registered.

## 3. Verification present

- Registry unit tests cover registration, unknown jobs, payload validation, attempt limits, retry policy, timeout cancellation, handler failure propagation, and concurrent idempotency-key suppression.
- Database connection tests cover required direct URL, PostgreSQL protocol, rejection of the Neon pooled endpoint, and the one-connection pool cap.
- CI runs workspace type-checking, tests, lint, formatting, application builds, and a PostgreSQL-backed BullMQ smoke test that verifies worker execution and scheduler persistence.

## 4. Remaining before FND-02 can close

1. Add a full Nest WorkerModule/PostgreSQL integration test proving that the actual Worker process executes only registered jobs, maps unknown jobs to unrecoverable failures, performs the approved retention cleanup, and shuts down gracefully.
2. Validate the total API/worker/queue/listener connection budget against the selected Neon compute limit in a non-production environment. A per-backend pool cap is not a substitute for the total deployment connection budget.
3. Verify cleanup behavior under backlog and partial failure, including the bounded batch limit and recurring recovery.
4. Implement OD-022 retention for application logs (7 days), security events (7 days), and outbound delivery receipts (7 days) only after inventorying their actual approved stores and timestamp fields. These are separate from BullMQ job retention.
5. Define durable, operation-specific idempotency for any future business job. The registry's active-key set is process-local; it is not a cross-process durable idempotency store. The current cleanup operation is idempotent by nature.
6. Complete queue backlog visibility, failure monitoring, recovery runbooks, and OWNER review.

Do not invent storage tables or start collecting new data merely to implement retention. REVOKED bot data and account-deletion dependencies remain subject to their immediate deletion rules, regardless of ordinary retention windows.

## 5. Operational boundaries

All work remains on `sanjidewe/foundation-remediation`. The Worker has not been started against production, and no production database was migrated or mutated by this code change. No merge, production deployment, or live WhatsApp operation is implied.

The CI workflow must remain read-only (`contents: read`); it must not auto-format, auto-commit, or push changes. Formatting is a developer/branch change, not a CI write operation.
