# WP-03 — Worker, Queue, and Retention Audit

**Work package:** WP-03  
**Priority:** P1 — operational readiness  
**Status:** OPEN — source audit baseline recorded; remediation and operational verification remain pending  
**Audit baseline branch:** `sanjidewe/audit-worklog-2026-12-31`  
**Baseline commit:** `14c5c5c7ef9a96711a4b2b94b60135fb8023d409`  
**Date:** 2026-12-31  
**Decision authority:** OWNER  
**Controlling decisions:** OD-004, OD-005, OD-016, OD-018, OD-019, OD-020, OD-022; ADR-008, ADR-012, ADR-022, ADR-025

## 1. Scope and boundaries

WP-03 reviews the Worker process, BullMQ PostgreSQL backend, registered job execution, scheduling, retry/idempotency behavior, retention cleanup, database connection demand, operational visibility, and documentation consistency.

This audit does not authorize:
- A new queue backend or datastore.
- New job categories or message-dependent deferred processing.
- Persisting WhatsApp message bodies, media, prompts/responses, transcripts, complete provider events, or inbound receipts.
- New log/security-event tables or data collection solely to satisfy a retention checklist.
- Production database changes, production deployment, or a change to Neon capacity.
- Changes to already-approved retention durations.

## 2. Approved baseline

ADR-008 approves BullMQ 6.x with the PostgreSQL backend on the existing Neon PostgreSQL service, using a direct non-pooled connection for BullMQ's LISTEN/NOTIFY requirements. Redis/Valkey is not part of the initial required infrastructure. The decision does not approve production compute sizing, worker topology, or connection-capacity targets.

OD-004 requires registered jobs only, strict payload validation, declared execution limits and failure behavior, and consideration of idempotency. ADR-022/ADR-025 prohibit queueing inbound WhatsApp events or deferred work dependent on transient message content. Persisted job payloads are limited to approved identifiers and operational metadata.

OD-022 approves the following operational retention schedule:

| Category | Approved retention | Anchor |
|---|---:|---|
| Application logs | 7 days | Event timestamp |
| Security events | 7 days | Event timestamp |
| Completed BullMQ jobs | 24 hours | Completion timestamp |
| Failed BullMQ jobs | 7 days | Terminal failure timestamp |
| Outbound delivery receipts | 7 days | Delivery outcome timestamp |

The schedule is OWNER-approved. The inventory document explicitly records application-log and security-event implementation as pending actual log-sink contract and deployment verification. Inbound receipt persistence remains prohibited. OWN BOT revocation and account-deletion rules take precedence over ordinary TTL.

## 3. Confirmed implementation

### 3.1 Worker and queue

- `apps/worker` is a separate NestJS application-context process.
- The Worker uses BullMQ 6.9.3 and `@nestjs/bullmq` 12.1.0.
- The queue backend is BullMQ PostgreSQL via `createPostgresBackend`.
- `DATABASE_DIRECT_URL` is required; malformed/non-PostgreSQL URLs and Neon `-pooler` endpoints are rejected.
- The BullMQ backend connection options set `max: 1` and allow BullMQ to manage its internal schema.
- The current registered queue is `bot-cloud-retention`; the only registered job is `retention.cleanup`.
- The cleanup scheduler is upserted with a stable ID and an hourly interval.
- Unknown jobs and invalid payloads are mapped to BullMQ unrecoverable failures.
- Job failure diagnostics sanitize job name/error type and do not log payloads or error messages.
- No live WhatsApp event or message-content job is registered.

### 3.2 BullMQ job retention

- Completed jobs: 24 hours.
- Failed jobs: 7 days.
- Both default job options and scheduler options carry the approved age-based retention.
- Explicit cleanup calls `queue.clean` for completed and failed jobs with a limit of 1,000 per pass.

### 3.3 Outbound receipt retention

- A Worker service calculates a seven-day cutoff.
- The cutoff uses `COALESCE(outcome_at, attempted_at)`, so receipts with a recorded outcome are anchored to outcome time; unresolved records without an outcome timestamp fall back to attempt time.
- The PostgreSQL Worker integration test covers expired/recent provider outcomes and an old UNKNOWN attempt.
- The source-level repository operation is not batch-limited; see WP03-F02.

### 3.4 Existing tests

The Worker tests cover registry validation, duplicate registration, unknown jobs, invalid attempts, retry policy, execution timeout, in-process duplicate-key suppression, direct database URL validation, Worker startup, cleanup job execution, and unrecoverable invalid/unknown jobs.

The integration test is enabled when `TEST_DATABASE_URL` is supplied. The CI workflow provides an isolated PostgreSQL 18 service and includes the BullMQ PostgreSQL verification script. OWNER reports the current CI is green; this audit does not treat CI as evidence of production Neon capacity, production log retention, or live runtime behavior.

## 4. Findings

### WP03-F01 — Hostless logging is identified, but OD-022 seven-day retention is not yet matched

**Priority:** P1 — High  
**Status:** OPEN — deployment platform identified; retention-policy alignment and event coverage remain unverified  
**Evidence:**
- **OWNER-REPORTED:** OWNER confirms BOT CLOUD is deployed / intended to run on Hostless.
- **PLATFORM-DOCUMENTED:** Hostless collects application, Worker, and Cron Job output written to `stdout`/`stderr`; its Logs view supports time/resource/severity/text filters. Hostless recommends one-event-per-line structured JSON and explicitly warns not to log secrets or authorization headers. See [Hostless Application Logs](https://docs.hostless.cloud/app/logs).
- **PLATFORM-DOCUMENTED:** Hostless currently documents 14 days of logs, metrics, request analytics, and traces on every account plan. See [Hostless account plans](https://docs.hostless.cloud/billing/account-plans).
- **SOURCE-CONFIRMED:** `apps/api/src/main.ts` writes a sanitized startup error to `stderr`; repository source still needs a complete review of all API/Worker log emission and security-event coverage.
- **SOURCE-CONFIRMED:** The current database schema inventory contains no dedicated security-event store. No new store is authorized by this finding.
- **OWNER-APPROVED:** OD-022 specifies 7 days for Application Logs and 7 days for Security Events, each anchored to the event timestamp.

**Impact:** Hostless supplies the previously unidentified log destination, so a third-party logging provider is not currently justified. However, the documented 14-day platform history is longer than OD-022's seven-day retention. The available Hostless documentation reviewed for this audit does not establish a configurable seven-day per-resource log TTL. Therefore, Hostless availability does not by itself prove OD-022 compliance. Security events are also not automatically guaranteed merely because stdout/stderr collection exists; the application must emit the approved, sanitized event types. This is a policy-alignment and implementation-evidence gap, not authorization to introduce new persisted event data.

**Required action:**
1. Keep Hostless as the deployment logging destination; do not add an external provider or database table as part of this finding.
2. Inspect and test API/Worker structured log output and security-event coverage. Keep logs content-free: no message bodies/media, credentials, auth state, authorization headers, connection strings, full JIDs/LIDs, or phone numbers.
3. Verify whether the actual Hostless project offers a configurable retention control that can enforce seven days. Do not assume the documented 14-day history can be shortened.
4. If Hostless cannot enforce seven days, obtain an explicit OWNER disposition on the 14-day platform-history mismatch before claiming the OD-022 log/security retention requirement is closed. Do not silently change OD-022 or represent 14 days as seven-day deletion.

### WP03-F02 — Outbound receipt cleanup is unbounded

**Priority:** P2 — Medium  
**Status:** OPEN  
**Evidence:**
- `packages/database/src/repositories/outbound-delivery-receipt.repository.ts`, `deleteExpired`, executes a single delete with `RETURNING id` for every expired receipt.
- `apps/worker/src/worker.constants.ts` defines `RETENTION_CLEANUP_BATCH_LIMIT = 1_000`, but that limit is only passed to BullMQ's `queue.clean` calls in `apps/worker/src/worker.module.ts`.
- `OutboundReceiptRetentionService.cleanupExpired` calls `deleteExpired(cutoff)` without a limit.

**Impact:** A large expired-receipt backlog can create an unbounded delete/returning operation, increasing lock duration, database work, memory use, and cleanup latency. The current documentation/worklog description of bounded receipt cleanup is stronger than the implementation supports.

**Required action:** Implement a bounded, repeatable receipt-deletion operation using a database-safe batch strategy, preserve the approved seven-day cutoff semantics, and add backlog/partial-progress tests. Do not change the retention duration.

### WP03-F03 — Total PostgreSQL connection budget is not established

**Priority:** P2 — Medium  
**Status:** OPEN  
**Evidence:**
- `apps/worker/src/database-connection.ts` caps the BullMQ backend pool at one connection.
- `apps/worker/src/outbound-receipt-retention.service.ts` creates a separate database client without pool options.
- `packages/database/src/client.ts` defaults each database client pool to `max: 10`.
- ADR-008 requires accounting for application pools, Worker pools, and dedicated queue/listener connections against the actual Neon compute limit, while leaving production compute size and capacity targets unselected.

**Impact:** A one-connection BullMQ pool does not establish a one-connection Worker footprint. The receipt repository client can allocate a pool of up to ten connections, in addition to BullMQ backend/listener connections and any API/runtime pools. No measured deployment-wide connection budget or confirmed Neon connection ceiling is present in the inspected evidence.

**Required action:** Inventory every process and pool, including replicas, BullMQ listener connections, API/runtime lease connections, and receipt cleanup. Confirm the selected Neon compute connection limit and calculate peak plus operational headroom before production. Consider a smaller explicit receipt-cleanup pool only as an implementation change after confirming its concurrency requirements.

### WP03-F04 — Backlog, partial-failure, and recovery evidence is incomplete

**Priority:** P2 — Medium  
**Status:** OPEN  
**Evidence:**
- `apps/worker/src/worker.integration.spec.ts` verifies a cleanup execution, basic seven-day receipt expiry behavior, and unknown/invalid job failure.
- The inspected integration tests do not exercise a receipt backlog exceeding 1,000, partial deletion followed by a later scheduled pass, database interruption during cleanup, scheduler restart/reconciliation, or cleanup overlap across Worker instances.
- The registry's active idempotency-key set is process-local. The current cleanup job is naturally repeatable, but this is not a durable cross-process idempotency facility for future business jobs.

**Impact:** Existing tests demonstrate a basic Worker integration but do not establish bounded backlog recovery or operational behavior through interruptions/restarts. The process-local idempotency set must not be mistaken for a durable multi-instance guarantee.

**Required action:** Add deterministic backlog, partial-failure, retry, restart, and repeat-execution tests for the current cleanup job. Keep future side-effecting job admission blocked until its operation-specific durable idempotency requirements are defined and approved.

### WP03-F05 — README Worker and CI claims are stale

**Priority:** P3 — Low  
**Status:** OPEN  
**Evidence:**
- `README.md` says no queue consumers are registered, while `apps/worker/src/worker.module.ts` registers `retention.cleanup`.
- README refers to BullMQ 6.8.0 and PostgreSQL 17; `apps/worker/package.json` pins BullMQ 6.9.3 and `.github/workflows/ci.yml` provisions PostgreSQL 18.

**Impact:** The primary repository overview misrepresents the current Worker capability and CI baseline.

**Required action:** Update the README to accurately describe the one registered retention consumer, the BullMQ 6.9.3 / PostgreSQL 18 CI baseline, and the remaining operational gaps. Do not claim full queue readiness or production capacity validation.

## 5. Decision and input register

No new retention-duration decision is required; OD-022 already approves the durations above.

The following deployment facts are needed to close verification gaps, not to reopen approved policy:
1. Hostless project-level retention controls and access permissions, plus evidence of the actual configured resources. Hostless is the OWNER-confirmed destination; the remaining question is whether its documented 14-day history can be aligned with OD-022's seven-day requirement.
2. API/Worker structured-log emission and security-event coverage, including redaction tests.
3. The selected Neon compute/connection limit and intended API/Worker replica counts, when those deployment choices are available.

Until these facts are verified and the 14-day versus seven-day mismatch receives an explicit OWNER disposition, log/security retention remains BLOCKED/NOT VERIFIED. Total connection capacity also remains BLOCKED/NOT VERIFIED. Do not invent a provider, compute size, or replica count.

## 6. Closure evidence required

- Bounded outbound receipt cleanup with tests for backlog greater than one batch, repeat execution, and partial failure.
- BullMQ job-retention and scheduler behavior verified under restart, backlog, and interruption.
- Hostless log destination and access controls verified; API/Worker content-free structured logs and security-event coverage tested; seven-day OD-022 retention enforced or the 14-day platform-history mismatch explicitly dispositioned by OWNER.
- Deployment-wide PostgreSQL connection budget against the selected Neon capacity with adequate headroom.
- Operational visibility and recovery instructions for queue backlog and cleanup failure.
- README and related worklog consistency corrections.
- Passing current-branch CI, with actual run/commit recorded.
- No message-content persistence, inbound queueing, unapproved job category, production rollout, or production database mutation.

## 7. Files inspected

- `apps/worker/src/worker.module.ts`
- `apps/worker/src/worker.constants.ts`
- `apps/worker/src/job-registry.ts`
- `apps/worker/src/registered-job-processor.ts`
- `apps/worker/src/retention.scheduler.ts`
- `apps/worker/src/outbound-receipt-retention.service.ts`
- `apps/worker/src/database-connection.ts`
- `apps/worker/src/worker.integration.spec.ts`
- `apps/worker/src/job-registry.spec.ts`
- `apps/worker/src/registered-job-processor.spec.ts`
- `apps/worker/src/database-connection.spec.ts`
- `packages/database/src/client.ts`
- `packages/database/src/repositories/outbound-delivery-receipt.repository.ts`
- `packages/database/src/schema/outbound-delivery-receipt.ts`
- `docs/architecture/decisions/ADR-008-bullmq-postgresql-queue.md`
- `docs/planning/worker-registered-job-registry-2026-12-29.md`
- `docs/planning/data-inventory-and-retention-proposal.md`
- `README.md`
- `.github/workflows/ci.yml`

## 8. Safety and execution record

This is a source/documentation audit baseline. No production database, production credentials, live WhatsApp account, or deployment was accessed or modified. No production migration or deployment was run. No new retention period, queue backend, job type, log provider, or security-event store was selected.
