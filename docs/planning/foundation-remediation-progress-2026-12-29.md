# Foundation Remediation Progress — 2026-12-29

**Status:** IN PROGRESS — branch-only engineering work  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/foundation-remediation`  
**Verified HEAD at this update:** `4ef9708229aba7abc33f3045df36a8416f4b19f6`  
**Baseline:** `256c6d6ed18f280b5ab4559d9a97753c356cf708`  
**Decision authority:** OWNER  
**Merge status:** NOT MERGED; no merge or deployment has been performed.

## 1. Work completed in this pass

### FND-01 — Ready-only inbound freshness hardening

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
