> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This work-package record is retained for its detailed findings and implementation rationale. Its older branch/commit and pre-latest-CI status statements are historical. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status and remaining gates. Do not repeat source implementation already recorded as complete.

# Worker Registered Job Registry — 2026-12-29

**Status:** SOURCE IMPLEMENTED for the registered retention job and bounded receipt cleanup; configured CI passed at later reference HEAD; operational capacity and selected failure-path evidence remain open  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Original implementation branch:** `sanjidewe/foundation-remediation`  
**Current WP-03 review branch:** `sanjidewe/audit-worklog-2026-12-31`  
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

The queue defaults apply BullMQ's age-based removal settings. A recurring scheduler also runs explicit cleanup in bounded batches. The same `retention.cleanup` execution removes no more than 1,000 completed BullMQ jobs, 1,000 failed BullMQ jobs, and 1,000 eligible FAILED/UNKNOWN outbound receipts. Confirmed SUCCESS receipts are deleted after provider confirmation. Outbound receipt cleanup is idempotent and can drain larger backlogs across later hourly executions. No identity-sync, connection-health, message-processing, or other unapproved business job is registered.

## 3. Verification present

- Registry unit tests cover registration, unknown jobs, payload validation, attempt limits, retry policy, timeout cancellation, handler failure propagation, and concurrent idempotency-key suppression.
- Database connection tests cover required direct URL, PostgreSQL protocol, rejection of the Neon pooled endpoint, and the one-connection pool cap.
- The PostgreSQL-backed WorkerModule integration test starts the real Nest Worker, executes the registered cleanup job, verifies unknown and invalid jobs fail without retry, and closes the Worker application context.
- CI runs workspace type-checking, tests, lint, formatting, application builds, and a PostgreSQL-backed BullMQ smoke test that verifies worker execution and scheduler persistence.

## 4. Remaining before FND-02 can close

1. Validate the total API/worker/queue/listener connection budget against the selected Neon compute limit in a non-production environment. A per-backend pool cap is not a substitute for the total deployment connection budget.
3. Verify cleanup behavior under injected database interruption, scheduler restart/reconciliation, and overlapping cleanup executions across Worker instances. The existing integration test covers a 1,005-row backlog and asserts no pass removes more than 1,000 receipts.
4. Outbound receipt retention is now implemented under OD-024: SUCCESS is deleted after confirmation; FAILED/UNKNOWN are retained for at most seven days and cleaned hourly in batches of at most 1,000. Application-log and security-event emission/access/redaction remain separate operational verification items under amended OD-022 (14 days, Hostless-aligned).
5. Define durable, operation-specific idempotency for any future business job. The registry's active-key set is process-local; it is not a cross-process durable idempotency store. The current cleanup operation is idempotent by nature.
6. Complete queue backlog visibility, failure monitoring, recovery runbooks, and OWNER review.

Do not invent storage tables or start collecting new data merely to implement retention. REVOKED bot data and account-deletion dependencies remain subject to their immediate deletion rules, regardless of ordinary retention windows.

## 5. Operational boundaries

WP-03 review/remediation is being tracked on `sanjidewe/audit-worklog-2026-12-31`. The Worker has not been started against production, and no production database was migrated or mutated by this code change. No merge, production deployment, or live WhatsApp operation is implied.

The CI workflow must remain read-only (`contents: read`); it must not auto-format, auto-commit, or push changes. Formatting is a developer/branch change, not a CI write operation.
