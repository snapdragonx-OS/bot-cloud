> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This work-package record is retained for its detailed findings and implementation rationale. Its older branch/commit and pre-latest-CI status statements are historical. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status and remaining gates. Do not repeat source implementation already recorded as complete.

# WP-03 — Worker, Queue, and Retention Audit

**Work package:** WP-03  
**Priority:** P1 — operational readiness  
**Status:** SOURCE IMPLEMENTED; configured CI passed at later reference HEAD; interruption/recovery, overlap, and deployment verification remain explicitly tracked  
**Audit baseline branch:** `sanjidewe/audit-worklog-2026-12-31`  
**Baseline commit:** `14c5c5c7ef9a96711a4b2b94b60135fb8023d409`  
**Date:** 2026-12-31  
**Decision authority:** OWNER  
**Controlling decisions:** OD-004, OD-005, OD-016, OD-018, OD-019, OD-020, OD-022, OD-024; ADR-008, ADR-012, ADR-022, ADR-025, ADR-026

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
| Application logs | 14 days | Hostless platform log history window |
| Security events | 14 days | Hostless platform log history window |
| Completed BullMQ jobs | 24 hours | Completion timestamp |
| Failed BullMQ jobs | 7 days | Terminal failure timestamp |
| Outbound delivery receipts | SUCCESS: delete after confirmation; FAILED/UNKNOWN: maximum 7 days | Status-specific timestamp |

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

- Provider-confirmed `DELIVERED`, `READ`, and `PLAYED` receipts are deleted immediately after the provider status update. `FAILED` and `UNKNOWN` receipts remain subject to the seven-day cutoff.
- The cutoff uses `COALESCE(outcome_at, attempted_at)`: recorded outcomes use outcome time; unresolved attempts without an outcome timestamp use attempt time.
- `deleteExpired(before, limit)` clamps the requested limit to 1–1,000, selects only eligible `FAILED`/`UNKNOWN` IDs in oldest-first order, and rechecks both status and cutoff in the DELETE. The Worker passes the 1,000-row constant; the 1,005-row integration test exercises multi-pass backlog drainage.
- The hourly scheduled cleanup also removes completed/failed BullMQ jobs in bounded batches. Receipt cleanup is one bounded batch per execution; remaining receipt backlog is left for later hourly runs.
- The two-step select/delete is restart-safe and idempotent: a process interruption before DELETE leaves rows eligible for a later run; interruption during the PostgreSQL DELETE is transactionally rolled back or committed; repeating a pass does not delete non-eligible rows. Concurrent passes may select the same IDs, but DELETE rechecks eligibility and returns only rows actually deleted. Cross-instance overlap is not prevented by a dedicated receipt-cleanup lock and remains a tracked operational consideration.

### 3.4 Existing tests

The Worker tests cover registry validation, duplicate registration, unknown jobs, invalid attempts, retry policy, execution timeout, in-process duplicate-key suppression, direct database URL validation, Worker startup, cleanup job execution, and unrecoverable invalid/unknown jobs.

The integration test is enabled when `TEST_DATABASE_URL` is supplied. The CI workflow provides an isolated PostgreSQL 18 service and includes the BullMQ PostgreSQL verification script. OWNER reports the current CI is green; this audit does not treat CI as evidence of production Neon capacity, production log retention, or live runtime behavior.

## 4. Findings

### WP03-F01 — Hostless logging destination and 14-day retention alignment

**Priority:** P1 — High  
**Status:** OPEN — deployment platform identified; retention-policy alignment and event coverage remain unverified  
**Evidence:**
- **OWNER-REPORTED:** OWNER confirms BOT CLOUD is deployed / intended to run on Hostless.
- **PLATFORM-DOCUMENTED:** Hostless collects application, Worker, and Cron Job output written to `stdout`/`stderr`; its Logs view supports time/resource/severity/text filters. Hostless recommends one-event-per-line structured JSON and explicitly warns not to log secrets or authorization headers. See [Hostless Application Logs](https://docs.hostless.cloud/app/logs).
- **PLATFORM-DOCUMENTED:** Hostless currently documents 14 days of logs, metrics, request analytics, and traces on every account plan. See [Hostless account plans](https://docs.hostless.cloud/billing/account-plans).
- **SOURCE-CONFIRMED:** `apps/api/src/main.ts` writes a sanitized startup error to `stderr`; repository source still needs a complete review of all API/Worker log emission and security-event coverage.
- **SOURCE-CONFIRMED:** The current database schema inventory contains no dedicated security-event store. No new store is authorized by this finding.
- **OWNER-APPROVED:** OWNER amended OD-022 on 2026-12-31: Application Logs and Security Events each follow Hostless's documented 14-day platform log history.

**Impact:** Hostless supplies the deployment logging destination and its documented 14-day platform history is now the OWNER-approved retention boundary for application and security-event logs. This removes the previous seven-versus-14-day policy mismatch without introducing another logging provider or a database event store. Hostless stdout/stderr collection does not itself emit security events; approved sanitized event types must be emitted by application paths. Source coverage, redaction, and actual project access controls still require verification.

**Required action:**
1. Keep Hostless as the deployment logging destination; do not add an external provider or database table as part of this finding.
2. Inspect and test API/Worker structured log output and security-event coverage. Keep logs content-free: no message bodies/media, credentials, auth state, authorization headers, connection strings, full JIDs/LIDs, or phone numbers.
3. Verify the actual Hostless project access controls, API/Worker structured-log emission, security-event coverage, and redaction against the OWNER-approved 14-day platform history.
4. Record the 14-day Hostless alignment as the amended OD-022 policy; do not describe it as a configurable seven-day TTL or as evidence of a separate application-side deletion job.

### WP03-F02 — Outbound receipt cleanup was unbounded

**Priority:** P2 — Medium  
**Status:** IMPLEMENTED — current-branch CI and additional failure-path verification pending  
**Evidence:**
- Historical baseline at the audit commit used an unbounded DELETE/RETURNING operation. The current branch implementation now bounds the receipt repository operation itself.

**Impact:** The original finding is remediated in source. A large backlog is drained over repeated bounded runs instead of one unbounded DELETE/RETURNING operation.

**Implementation committed:** Provider-confirmed `DELIVERED` / `READ` / `PLAYED` receipts are deleted immediately. `deleteExpired(before, limit)` selects at most 1,000 expired `FAILED` / `UNKNOWN` rows, then rechecks status and cutoff in the DELETE. The Worker cleanup calls this once per hourly scheduled run, so larger backlogs drain over later runs. Integration tests cover success deletion, recent/expired FAILED retention, and a 1,005-row backlog requiring two passes.

**Remaining verification:** The later reference HEAD CI passed typecheck, lint, formatting, tests, and full build; retain only the additional interruption/restart and cross-instance verification. Add deterministic interruption/restart coverage if integration infrastructure can inject a failure at the database boundary. Provider-success update and subsequent delete are separate statements, so a DELETE failure can leave a success-status row until a later provider status event; this partial-failure path needs explicit treatment.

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

### WP03-F04 — Cross-instance overlap and partial-failure evidence is incomplete

**Priority:** P2 — Medium  
**Status:** OPEN — bounded repeat/recovery behavior source-reviewed; targeted failure-path tests remain  
**Evidence:**
- `apps/worker/src/worker.integration.spec.ts` verifies a cleanup execution, seven-day receipt expiry, and a 1,005-row backlog drained through repeated calls with each pass asserted at no more than 1,000 deletions.
- Receipt deletion is idempotent and restart-safe at the database operation boundary: selection does not mutate rows, and the DELETE statement is atomic. A process crash before DELETE leaves rows eligible for the next pass; a crash during DELETE is handled by PostgreSQL transaction atomicity.
- The Worker queue's job lock coordinates execution of a single BullMQ job across Worker instances. The registry's idempotency-key set is process-local, however, and does not provide a durable cross-process uniqueness guarantee for arbitrary jobs or manually enqueued duplicates.
- No deterministic test currently injects database failure between selection and deletion, scheduler restart/reconciliation, or overlapping independent cleanup jobs across Worker instances. Confirmed-success status update and deletion are separate statements, leaving a partial-failure window if the DELETE fails after the UPDATE.

**Impact:** The bounded backlog path and repeatability are covered, but the separate success-update/delete sequence and cross-instance duplicate cleanup execution are not fully failure-injection tested. Process-local registry idempotency must not be mistaken for durable cross-process idempotency.

**Required action:** Add deterministic database-failure injection for success deletion and receipt cleanup, and verify scheduler restart/reconciliation and cross-instance overlapping cleanup behavior. Keep future side-effecting job admission blocked until its operation-specific durable idempotency requirements are defined and approved.

### WP03-F05 — README Worker and CI claims are stale

**Priority:** P3 — Low  
**Status:** OPEN  
**Evidence:**
- `README.md` says no queue consumers are registered, while `apps/worker/src/worker.module.ts` registers `retention.cleanup`.
- README refers to BullMQ 6.8.0 and PostgreSQL 17; `apps/worker/package.json` pins BullMQ 6.9.3 and `.github/workflows/ci.yml` provisions PostgreSQL 18.

**Impact:** The primary repository overview misrepresents the current Worker capability and CI baseline.

**Documentation reconciliation:** The root README has been updated to describe current source implementation and CI status. Keep this older audit's branch-specific statements historical. Do not claim full queue readiness or production capacity validation.

## 5. Decision and input register

No further retention-duration decision is required. OWNER approved OD-024 on 2026-12-31: SUCCESS receipts are deleted after confirmation; FAILED/UNKNOWN receipts are retained for at most seven days; cleanup runs hourly in batches of at most 1,000 rows. OD-022 log categories remain aligned with Hostless.

The following deployment facts are needed to close verification gaps, not to reopen approved policy:
1. Hostless project-level access permissions and actual configured resources; verify structured API/Worker log emission, security-event coverage, and redaction against the amended 14-day policy.
2. API/Worker structured-log emission and security-event coverage, including redaction tests.
3. The selected Neon compute/connection limit and intended API/Worker replica counts, when those deployment choices are available.

The retention-duration policy mismatch is RESOLVED by OWNER amendment. Operational log/security coverage and Hostless project access controls remain BLOCKED/NOT VERIFIED. Total connection capacity also remains BLOCKED/NOT VERIFIED.

## 6. Closure evidence required

- OD-024 source implementation: SUCCESS deletion after confirmation; FAILED/UNKNOWN maximum seven-day retention; hourly cleanup capped at 1,000 receipt rows per execution; integration coverage for backlog greater than one batch and repeat execution. Configured CI passed at later reference HEAD; remaining failure-path evidence is tracked separately.
- BullMQ job-retention and scheduler behavior verified under restart, backlog, interruption, and cross-instance overlap.
- Hostless log destination and access controls verified; API/Worker content-free structured logs and security-event coverage tested; 14-day amended OD-022 alignment confirmed.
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


---

## 9. Current-HEAD status reconciliation — 2027-01-01

This section supersedes stale statements in earlier sections that receipt deletion remains unbounded or that current-branch CI is pending.

**Implementation status: IMPLEMENTED for the currently registered retention capability.** At HEAD `73873a484c3627ec6ab007a0ce466ccd66d5cc69`, source confirms the BullMQ PostgreSQL backend, registered `retention.cleanup` job, hourly scheduler, bounded BullMQ job cleanup, and outbound receipt deletion capped at 1,000 rows per execution. The repository rechecks eligibility in the DELETE. Provider-confirmed successful receipts are deleted; FAILED/UNKNOWN receipts are subject to the approved seven-day expiry. Integration coverage includes status/age behavior and a backlog larger than one batch.

**Verification status: CI-CONFIRMED.** Exact-HEAD GitHub Actions runs [53016900997](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016900997) and [53016908407](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016908407) completed successfully, including unit/integration tests and BullMQ PostgreSQL verification.

The original unbounded-receipt-deletion finding is remediated in source. Do not represent it as still unimplemented. The following narrower items remain OPEN:
1. Partial failure after SUCCESS status update but before receipt deletion.
2. Cross-Worker overlap, restart, and interruption verification under multi-instance deployment.
3. Deployment-wide API/Worker/BullMQ/listener connection budget against selected Neon capacity and replica counts.
4. Hostless access controls, structured content-free logs, security-event emission, and redaction verification against OWNER-approved 14-day platform history.

The Worker currently registers the retention job; this does not imply that every future product/background job is implemented or authorized. No retention duration or queue backend is changed by this reconciliation.
