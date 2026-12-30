> **HISTORICAL SNAPSHOT — NOT CURRENT STATUS (2026-12-30):** This report records an earlier branch/commit and must not be treated as current implementation evidence. Decision statuses are governed by [Decision Reconciliation and Reporting Baseline](decision-reconciliation-and-reporting-baseline-2026-12-30.md) and [OWNER Decision Register](owner-decision-register.md). In particular, OD-007 manual rotation/fail-closed handling, OD-009 no-backup/PITR recovery model, and OD-022 retention durations are already decided. References here to these decisions as pending are superseded. Evidence from another branch does not prove implementation on the current branch.

# Foundation Remediation Progress — 2026-12-29

**Status:** IN PROGRESS — branch-only engineering work  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/foundation-remediation`  
**Verified HEAD at this update:** `a98b93a706add88724d1e7d30c9650c10a2c5760`  
**Baseline:** `256c6d6ed18f280b5ab4559d9a97753c356cf708`  
**Decision authority:** OWNER  
**Merge status:** NOT MERGED; no merge or deployment has been performed.

## 1. Work completed in this pass

### FR-015 (legacy FND-01 tracking label) — Ready-only inbound freshness hardening

- The shared freshness predicate now rejects a provider timestamp later than the current receipt-time clock, in addition to missing/invalid timestamps and timestamps at or before the READY boundary.
- Master Bot and OWN BOT use the shared predicate, so the future-timestamp rejection applies to both inbound paths.
- Master Bot tests now include a future-dated event and assert that it never reaches onboarding.
- OWN BOT runtime tests now assert that future-dated events do not enter the injected inbound execution pipeline.
- Existing Baileys transport behavior continues to reject `append` upserts and `notify` events with a request ID; the transport tests cover these rejection paths.
- This is source/CI evidence only. It does not replace pinned-version Baileys fixture analysis or a controlled real WhatsApp test proving provider redelivery/history-sync behavior.

### FND-04 — Auth-state metadata consistency

- `EncryptedBotAuthStore.load()` now fails closed if the database `keyVersion` differs from the configured key version.
- It also fails closed if either credentials or Signal-key envelope carries a `keyId` different from the configured shared key ID.
- Tests cover mismatched key ID and key version.
- This preserves the approved single shared encryption key direction (OD-007). It does not implement key rotation, revocation, re-encryption, or a keyring.

### FND-03 — Database source review

- The source-level physical schema review is recorded in [Physical Schema Integrity Review](physical-schema-integrity-review-2026-12-29.md).
- The review documents the missing OWN BOT account FK, the unresolved shared Master/OWN BOT identity model for `bot_id`, and differences between legacy SQL constraints and the active Drizzle migration chain.
- No migration, FK, cascade rule, account deletion behavior, or retention policy was changed.

### CI workflow

The working branch is included in the existing push verification workflow. This enables the same checks to run on this remediation branch without modifying the source branch or default branch.

## 2. Verification evidence

GitHub Actions run [52517056130](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52517056130) completed successfully for commit `4ef9708229aba7abc33f3045df36a8416f4b19f6`.

The run passed:
- dependency installation;
- shared-package build;
- package and application type-checks;
- unit and integration tests;
- lint;
- Prettier formatting check;
- application builds;
- BullMQ PostgreSQL smoke test.

This is automated CI evidence. It is not a live WhatsApp, Neon production, Hostless deployment, Windows clean-checkout, or backup/restore test.

## 3. Work intentionally not implemented

| Area | Current disposition | Reason |
|---|---|---|
| FND-02 Worker consumers | Not implemented | The Worker remains a lifecycle shell. Only concrete, registered metadata-only jobs with approved contracts, limits, retry/failure behavior, and idempotency semantics may be implemented. No inbound message, command, message body, media, or provider event may be queued. |
| FND-03 physical constraints | Prepared; migration held | Account deletion order/behavior and the canonical Master/OWN BOT identity model must be resolved before FK and migration changes. Existing database rows and deployed Neon schema also need read-only verification. |
| FND-04 key rotation/revocation | Held | OD-007 explicitly leaves rotation and revocation undecided. The shared-key strategy is preserved. |
| FND-05 retention | Held | Exact retention durations remain unspecified under OD-010. No new automatic deletion schedule was introduced. |
| FND-06 threat-model acceptance | Still open | The threat model remains a draft until control evidence and OWNER residual-risk review are complete. |
| FND-07 / FND-08 live WhatsApp validation | Still open | Requires controlled account/provider tests and evidence; CI cannot substitute for them. |
| FND-09 AI provider validation | Still open | Exact deployed product/model/region and data-handling behavior must be verified before real user data is sent. |
| FND-10 / FND-11 deployment and operations | Still open | Requires the approved non-production deployment environment, credentials, and operational evidence. |
| FND-12 database loss recovery | OWNER-REPORTED VERIFIED | OD-009 approves no backup/PITR for the current phase. OWNER states fresh PostgreSQL bootstrap, schema initialization, and application reconfiguration have been tested repeatedly. No further bootstrap test is outstanding based on the OWNER's report; do not implement restore capability. |
| FND-13 Windows clean checkout | Still open | Must be verified on the OWNER's supported Windows environment; CI does not prove local Windows behavior. |
| FND-14 Foundation gate acceptance | Not passed | Requires complete traceability and explicit OWNER acceptance. |

## 4. OWNER decisions and approvals preserved for later

The following are not silently decided by this remediation:

1. **OD-007:** key rotation, revocation, and compromise recovery.
2. **OD-009:** APPROVED — no backup/PITR for the current phase. OWNER reports repeated successful fresh-database bootstrap, schema initialization, and application reconfiguration tests. This remediation records that evidence as OWNER-REPORTED / OWNER-VERIFIED; it does not claim an independent rerun.
3. **OD-010:** exact retention durations for each data category.
4. **OD-016 / FND-03:** exact account/bot deletion ordering and referential delete behavior, including any cascade/restrict semantics.
5. **Canonical bot identity model:** whether and how to introduce a parent identity registry that represents both Master Bot and OWN BOT.
6. **OD-004:** concrete Worker job catalogue and per-job execution/retry/idempotency contracts where the operation is not already specified.

Until those decisions/contracts are available, engineering will keep the affected implementation paths unchanged and continue with independent, approved work.

## 5. Branch isolation and gate status

- All changes are confined to `sanjidewe/foundation-remediation`.
- The branch is ahead of `sanjidewe/continue-development`; it has not been merged.
- No changes were made to `main` or `sanjidewe/continue-development`.
- No production deployment or live WhatsApp account action was performed.
- Foundation Readiness Gate remains **NOT PASSED**.


## 6. OWNER decision update — OD-009 (2026-12-29)

The OWNER explicitly approved operating without scheduled PostgreSQL backups, PITR, or independent backup storage for the current phase to avoid additional resource consumption and cost. If the primary database is lost, dropped, or unusable, its contents are treated as permanently lost. Engineering must verify a fresh PostgreSQL bootstrap from repository schema/migrations, application reconfiguration and readiness, and document user re-registration/reconnection and bot re-authentication. Do not imply reconnecting restores prior account/configuration data. No backup or restore mechanism is authorized unless the OWNER later changes this decision.

## 7. Engineering addendum — FND-01 canonical identity and lifecycle remediation

**Updated:** 2026-12-29 16:07 UTC  
**Verified branch HEAD at this addendum:** `a98b93a706add88724d1e7d30c9650c10a2c5760`

The OWNER's final OD-019 through OD-023 and the engineering handover supersede the earlier statements in Sections 3 and 4 that treated canonical identity, retention durations, and lifecycle implementation as undecided. Engineering is authorized to implement those approved decisions on the working branch.

### Source implementation now present

- `bot_identities` is the canonical parent for `MASTER` and `OWN` bot identities.
- OWN BOT identity ownership is enforced through the composite identity/owner foreign key; one OWN BOT per USER and one Master Bot are enforced by unique indexes.
- `bot_auth_states` and `group_configs` reference canonical bot identity with cascade deletion.
- Forward-only migrations `0005_canonical_bot_identity.sql` and `0006_persistent_owned_bot_lifecycle.sql` establish the canonical identity model and remove `DISCONNECTED` from durable lifecycle state.
- Runtime uses persistent `PAIRING` / `CONNECTED` logical lifecycle, transport-only disconnect state, bounded reconnect, encrypted auth-state preservation, and `revokeBot()`.
- Revocation stops/disposes runtime before deleting the canonical identity; database cascades remove bot-scoped auth/configuration rows. Tests cover idempotency and transport-close failure.

### Additional schema integrity remediation in this batch

- Drizzle OWN BOT schema now declares the phone-number E.164/pairing guard and non-negative lifecycle-version check already present in migration history.
- Added `owned_bot_connections_provider_identity_ck`, requiring either an entirely absent provider identity tuple or a complete valid Baileys JID/LID identity.
- Added forward-only migration `0007_owned_bot_provider_identity_guard.sql`; it checks historical rows first and aborts rather than silently rewriting invalid data.
- Updated the Drizzle journal and schema tests.
- Added PostgreSQL integration coverage for partial/invalid provider identity tuples and negative lifecycle versions.

### Commits in this remediation batch

- `78ab97a12614dc04e3b14b2f46cf6d9e0fbb99d5` — corrected OWN BOT Drizzle check declarations.
- `5d7910adcb2371c3a2f06423e9dab0d763e2a318` — added provider identity consistency migration.
- `41ca9d48d39077b613286e85800f8556cb0be1cd` — registered migration `0007`.
- `4df2cce6e5d6ab7d6f4b0defa61377e228bed76a` — added PostgreSQL integration coverage.

### Verification status

- Source files and migration journal were fetched again from the working branch after push.
- GitHub Actions run [52561822610](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610) completed **SUCCESS** on commit `a98b93a706add88724d1e7d30c9650c10a2c5760`.
- Fresh PostgreSQL 18 migration and integration tests executed in CI and passed. OWNER local verification and read-only inspection of the actual non-production Neon database remain pending.
- No real WhatsApp E2E, production operation, merge, or deployment was performed.

### Remaining FND-03 acceptance work

- CI has verified `0005`–`0007` on a clean PostgreSQL bootstrap. Verify the upgrade path from a representative prior schema and inspect the actual non-production Neon database read-only before applying migrations.
- Confirm actual deployed Neon schema and existing-row compatibility using read-only inspection before applying migrations.
- CI now verifies canonical identity, auth-state and group-config cascade deletion, runtime/cache disposal, idempotent revocation, transport-close failure handling, and same-number re-registration with a fresh bot ID. Inventory any future Worker job/artifact stores before enabling them.
- Update ERD/data dictionary and close the physical-schema gate only after test evidence and OWNER acceptance.

Foundation Readiness Gate remains **NOT PASSED**.

## 8. Current OWNER handover status — FND-01 lifecycle and canonical identity

**Updated:** 2026-12-29  
**Verified branch HEAD:** `a98b93a706add88724d1e7d30c9650c10a2c5760`

The latest OWNER handover defines FND-01 as OWN BOT Lifecycle and Canonical Identity Remediation. The earlier FND-01 label in Section 1 is retained only as historical tracking for FR-015 ready-only inbound work; it is not the current FND-01 definition.

### Implemented and CI-verified

- Canonical `bot_identities` for MASTER and OWN, explicit owner FK, one-MASTER and one-OWN-per-USER uniqueness, and composite owner matching.
- Canonical references from auth state and group configuration, with cascade deletion.
- Forward-only migrations `0005`, `0006`, and `0007`; no applied migration was rewritten.
- No durable `DISCONNECTED` lifecycle state; transport interruption remains internal runtime state.
- Existing connected OWN BOT sessions preserve encrypted auth state and reconnect using the same canonical bot ID after restart.
- Incomplete PAIRING records are cleaned on startup; stale pairing can also be cancelled after its in-memory state is lost.
- REVOKED disposes runtime state and permanently deletes canonical bot data; transport-close errors cannot leave registry/session caches available.
- Same-number re-registration creates a different bot ID and fresh auth lifecycle.
- User-facing OWN BOT menu offers pairing only when no bot exists, cancel only for an incomplete pairing, and recovery/revocation for an established bot.

### CI evidence

Run [52561822610](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610) passed: shared package builds, package/application type-checks, unit and PostgreSQL integration tests, ESLint, Prettier, application builds, and BullMQ PostgreSQL smoke test.

### Still pending

- OWNER pull/build/test/fresh-database/runtime verification.
- Read-only schema and existing-row reconciliation against the actual non-production Neon database before applying migrations there.
- Complete operational dependency inventory for future Worker jobs and temporary artifacts.
- ERD/data dictionary acceptance and Foundation Readiness Gate approval.

No real WhatsApp E2E, production database migration, deployment, merge, or main-branch modification was performed.
