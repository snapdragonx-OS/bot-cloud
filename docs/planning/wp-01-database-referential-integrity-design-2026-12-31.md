> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This work-package record is retained for its detailed findings and implementation rationale. Its older branch/commit and pre-latest-CI status statements are historical. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status and remaining gates. Do not repeat source implementation already recorded as complete.

# WP-01 — Database Referential Integrity and Data Lifecycle Design

**Project:** BOT CLOUD  
**Work package:** WP-01 — Database Referential Integrity and Data Lifecycle  
**Priority:** P1  
**Status:** SOURCE IMPLEMENTED; configured CI passed at the later reference HEAD; migration-upgrade and live non-production verification remain open  
**Prepared:** 2026-12-31  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/audit-worklog-2026-12-31`  
**Implementation authorization:** OWNER approved the composite target-owner FK and required MASTER BOT deletion protection on 2026-12-31.  
**Parent implementation baseline:** `02aec0614cd4ee996c2dc722506f6b31d45c581e`

---

## 1. Purpose and boundary

This document records the source-level semantic map, OWNER-approved remediation, and implementation of a forward-only database integrity migration on the working branch. The migration and Drizzle schema declarations are committed, but the migration has not been applied to any live database.

No live Neon database was queried and no production rows were inspected. The migration includes a fail-closed preflight; PostgreSQL integration and upgrade verification remain required before closure.

The design preserves approved OWNER behavior. It does not create a new product lifecycle, alter ownership cardinality, or change the meaning of revocation.

## 2. Controlling decisions

- **OD-019 — Canonical bot identity and irreversible OWN BOT revocation:** Master Bot and every OWN BOT have distinct canonical bot identities. Every bot-scoped persisted record must reference the canonical identity. REVOKED permanently deletes all bot-scoped data; the USER account and separate USER WhatsApp identity remain.
- **OD-020 — Persistent OWN BOT session:** temporary transport interruption does not terminate the logical bot; REVOKED is the only terminal lifecycle action.
- **OD-021 — Same-number re-registration:** after revocation, a reused WhatsApp number starts a new lifecycle with a new canonical bot ID and no old bot data.
- **ADR-024:** Master Bot remains the sender for BOT PRIVATE/BOT GRUP; OWN BOT is a separate USER-owned WhatsApp session; canonical identity is the parent for bot-scoped records.
- **DB-REVIEW-001, Sections 10–11:** canonical identity and ownership implementation is present at source and prior CI evidence exists, while actual database reconciliation and full revocation dependency proof remain distinct activities.

These decisions are already approved. This document does not ask to reopen them.

## 3. Canonical identity model

### 3.1 Master Bot

- Canonical bot ID: `master-bot` (defined in the API runtime).
- Canonical row: `bot_identities` with `kind = 'MASTER'` and `owner_user_account_id IS NULL`.
- BOT PRIVATE and BOT GRUP use this identity as their sender/runtime context.
- It is a platform identity, not a USER account identity.

### 3.2 OWN BOT

- Canonical ID is generated for each OWN BOT lifecycle.
- Canonical row: `bot_identities` with `kind = 'OWN'` and a non-null `owner_user_account_id`.
- `owned_bot_connections.id` is the same canonical ID.
- `owned_bot_connections.user_account_id` is the owner and is constrained by the existing composite FK to `bot_identities(id, owner_user_account_id)`.
- Current schema enforces at most one OWN BOT identity per USER and at most one OWN BOT connection per USER.
- A revoked lifecycle is deleted. Re-registration creates a different canonical ID.

### 3.3 Identities that must not be conflated

- `user_accounts.id`: Bot Cloud account identity.
- `user_identities`: WhatsApp identity of a person/user, including JID/LID.
- `bot_identities.id`: canonical platform bot identity.
- `owned_bot_connections.phone_number`: verified E.164 phone number assigned to an OWN BOT; not its canonical bot ID.
- `owned_bot_connections.provider_identity_value`: Baileys JID/LID identity of the paired WhatsApp bot; not the canonical Bot Cloud ID and not interchangeable with E.164.
- `group_jid`: WhatsApp group identity.
- `provider_message_id`: provider message identifier.

Only columns that actually store a canonical Bot Cloud bot ID should reference `bot_identities`.

## 4. Complete persisted bot-identifier map

The map below covers all bot-identity columns in the checked-in Drizzle schema and active migration chain at the branch baseline.

| Table / column | Semantic meaning | Valid target | Owner relationship | Required delete behavior |
|---|---|---|---|---|
| `bot_identities.id` | Canonical identity of a platform bot | Primary key; MASTER or OWN | MASTER has no owner; OWN has exactly one USER owner | Parent record |
| `owned_bot_connections.id` | Canonical ID of the OWN BOT whose connection metadata is stored | `bot_identities.id` plus matching owner | Existing composite FK proves the connection belongs to the identity owner | Cascade with canonical OWN identity |
| `bot_auth_states.bot_id` | Bot whose encrypted Baileys credentials/keys are stored | MASTER or OWN canonical ID | No USER owner relationship on this child row | Cascade with the bot identity |
| `group_configs.bot_id` | Bot whose configuration applies to a WhatsApp group | MASTER or OWN canonical ID | No USER owner relationship on this child row | Cascade with the bot identity |
| `private_bot_sessions.bot_id` | Bot runtime/sender context for an active private interaction | MASTER or OWN canonical ID | `user_account_id` is the interacting USER, not necessarily the bot owner | Cascade with the bot identity |
| `outbound_delivery_receipts.bot_id` | Bot that attempted/sent the outbound message | MASTER or OWN canonical ID | Optional `user_account_id` is the recipient account, not necessarily the bot owner | Cascade with the bot identity |
| `pending_own_bot_interactions.bot_id` | Bot/sender context in which a pending OWN BOT interaction is held | MASTER or OWN canonical ID | `user_account_id` is the initiating account; it need not own the source bot in every interaction context | Cascade with the source bot identity |
| `pending_own_bot_interactions.target_bot_id` | OWN BOT being targeted by a pending revoke confirmation; NULL for pairing-code action | OWN canonical ID owned by the same `user_account_id` on the row | Must match `bot_identities.owner_user_account_id = user_account_id` | Cascade when the target OWN BOT is revoked |

### 4.1 Evidence for contextual columns

- `private_bot_sessions.bot_id` is populated from `PrivateBotSessionStore` using the onboarding messenger's `botId`. Master onboarding uses `master-bot`; each OWN BOT onboarding instance uses that OWN BOT's ID. The session is keyed by the bot context and interacting account.
- `outbound_delivery_receipts.bot_id` is copied from the outbound attempt's `attempt.botId`; the runtime records sends from Master Bot and OWN BOT transports. The optional `user_account_id` is resolved from the recipient identity, so it is a recipient link rather than bot ownership.
- `pending_own_bot_interactions.bot_id` is set from `this.messenger.botId`, identifying the sender/context in which the pending action is stored.
- `pending_own_bot_interactions.target_bot_id` is populated with `ownBot.id` when a USER initiates OWN BOT revocation. The existing action check requires a target for `REVOKE_CONFIRM` and requires NULL for `PAIRING_CODE`.
- `onRevoked` currently deletes pending interactions by their `bot_id`, not by `target_bot_id`. A pending record created in a different source-bot context can therefore outlive deletion of its target OWN BOT unless the target relationship is also enforced.

### 4.2 Runtime and contract identifiers (not additional persisted bot columns)

The runtime passes the same canonical bot ID through the transport, execution, and session layers:

- `BotOutboundSender.botId` is the sender's bot identity in the shared contracts.
- `BotExecutionContext.botId` is validated against `outboundSender.botId`; cross-bot sender/context mismatches are rejected.
- `BotTransportRegistry` keys isolated Baileys transports by bot ID and checks that the registered transport has the same ID.
- `OwnedBotSessionManager` keys sessions, pairings, generation counters, expiry timers, and pending operations by bot ID.
- `OwnedBotRuntimeService` uses bot ID for lifecycle queues, runtime lease ownership, generations, reconnect state, and revoke operations.
- `PostgresOwnedBotRuntimeLease` coordinates runtime ownership using the OWN BOT ID; it is a lease/control record, not a second canonical identity.
- Inbound WhatsApp messages carry `botId` from the transport into onboarding and execution context. Master Bot and OWN BOT messages must retain their originating sender ID.
- `MASTER_BOT_ID = 'master-bot'` is currently declared in both `apps/api/src/ai/master-bot-ai.service.ts` and `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts`. The values currently match. This duplicated literal is a source-consistency risk to review separately; it does not change the FK design.

These runtime maps and message/context fields do not need database FKs themselves. Their invariant is that they carry the canonical ID represented by `bot_identities.id`, and transport/context validation prevents cross-bot substitution. Runtime/cache cleanup remains part of the OD-019 revocation workflow in addition to database cascades.

## 5. Historical integrity gaps — resolved in migration 0010

The following gaps were identified before WP-01 migration 0010. They are retained here as the historical rationale for the forward-only migration and are **not current source gaps**:

- **DB-WP01-01 — Private bot sessions:** migration 0010 and the current Drizzle declaration add private_bot_sessions_bot_identity_fk.
- **DB-WP01-02 — Outbound receipts:** migration 0010 and the current Drizzle declaration add outbound_delivery_receipts_bot_identity_fk and its supporting bot-ID index.
- **DB-WP01-03 — Pending interactions:** migration 0010 and the current Drizzle declaration add the source-bot FK and the composite target/owner FK.
- **DB-WP01-04 — Cascade behavior:** the canonical parent delete path is backed by the current bot-scoped FKs, subject to PostgreSQL integration coverage and the migration having been applied to the database under test.

The current review found a separate schema-representation gap: CHECK constraints already present in migrations 0008 and 0009 were not represented in three Drizzle table declarations. That gap is addressed by the latest Development Engineering changes recorded in Section 12 below. These were schema declaration/test corrections only; no new SQL migration or FK was added.

## 6. Implemented forward-only FK and index design

**Implemented migration file:** `packages/database/drizzle/0010_bot_scoped_canonical_identity_fks.sql`  
**Registered Drizzle journal tag:** `0010_bot_scoped_canonical_identity_fks`

OWNER approved implementation of this migration and the MASTER BOT deletion guard on 2026-12-31.

### 6.1 Implemented constraints

| Implemented constraint | Columns | Referenced key | Delete action | Reason |
|---|---|---|---|---|
| `private_bot_sessions_bot_identity_fk` | `private_bot_sessions(bot_id)` | `bot_identities(id)` | ON DELETE CASCADE | Session metadata belongs to a bot context. |
| `outbound_delivery_receipts_bot_identity_fk` | `outbound_delivery_receipts(bot_id)` | `bot_identities(id)` | ON DELETE CASCADE | Receipt belongs to the bot that sent/attempted the message. |
| `pending_own_bot_interactions_bot_identity_fk` | `pending_own_bot_interactions(bot_id)` | `bot_identities(id)` | ON DELETE CASCADE | Pending action belongs to the source bot context. |
| `pending_own_bot_interactions_target_owned_bot_fk` | `pending_own_bot_interactions(target_bot_id, user_account_id)` | `bot_identities(id, owner_user_account_id)` | ON DELETE CASCADE | A revoke target must be an OWN BOT owned by the initiating account. |

The composite target FK uses the existing unique key `bot_identities_id_owner_uq`. Because `target_bot_id` is NULL for `PAIRING_CODE`, PostgreSQL's default MATCH SIMPLE behavior does not require a target row for that action. The existing action check continues to require a non-null target for `REVOKE_CONFIRM`. A MASTER identity has a NULL owner and cannot satisfy the non-null `user_account_id` component, so it cannot be used as a revoke target.

### 6.2 Implemented supporting indexes

| Index | Columns / predicate | Reason |
|---|---|---|
| `outbound_delivery_receipts_bot_id_idx` | `(bot_id)` | Supports cascade lookup across all receipt rows, including rows with NULL provider message IDs. |
| `pending_own_bot_interactions_target_bot_user_idx` | `(target_bot_id, user_account_id) WHERE target_bot_id IS NOT NULL` | Supports target-bot cascade and composite ownership lookup. |

No additional index is proposed for `private_bot_sessions.bot_id` or `pending_own_bot_interactions.bot_id`: each is the leading column of its existing composite primary key. No new index is required for `bot_auth_states.bot_id` or `group_configs.bot_id` because their primary/unique keys already lead with bot ID.

### 6.3 Why the target relationship is composite

A simple FK from `target_bot_id` to `bot_identities.id` would prevent missing target IDs but would not prevent one USER's pending revoke confirmation from pointing at another USER's OWN BOT. The composite FK binds the target bot identity to the same `user_account_id` stored on the pending interaction.

This enforces an already-approved ownership rule; it does not add a new product restriction.

## 7. Migration preflight and execution design

The migration must be forward-only. Do not edit migrations 0001–0009 or the legacy migration file.

Before adding any FK, run a read-only preflight inside the migration that fails with a clear exception if any of the following is found:

1. The canonical Master Bot row `('master-bot', 'MASTER', NULL)` is absent or malformed.
2. Any `private_bot_sessions.bot_id` has no matching `bot_identities.id`.
3. Any `outbound_delivery_receipts.bot_id` has no matching `bot_identities.id`.
4. Any `pending_own_bot_interactions.bot_id` has no matching `bot_identities.id`.
5. Any non-null `pending_own_bot_interactions.target_bot_id` does not resolve to an `OWN` identity whose `owner_user_account_id` equals the pending row's `user_account_id`.

The preflight must not delete, rewrite, infer, or silently repair historical rows. On failure, report the affected table/relationship and stop. Any existing invalid data must be inspected and reconciled through a separately reviewed, explicit plan.

After preflight succeeds, migration 0010 adds the four named constraints, two supporting indexes, and the MASTER BOT delete-protection trigger. It must be tested on a clean database and on an upgrade fixture that already contains representative valid Master/OWN records created by migrations 0001–0009.

### 7.1 Existing data compatibility

Expected valid cases:
- Master Bot rows use canonical ID `master-bot`.
- OWN BOT rows use the exact canonical ID already stored in `bot_identities`.
- Pending pairing-code rows have `target_bot_id IS NULL`.
- Pending revoke-confirmation rows target an OWN identity owned by the same account.
- Outbound receipt `user_account_id`, when present, identifies the recipient account; it is not required to equal the OWN BOT owner.

Any historical row outside these cases must cause a clear preflight failure pending reconciliation. Do not create placeholder identities for unknown IDs and do not infer ownership from phone numbers, JIDs, or LIDs.

## 8. PostgreSQL test matrix

The migration is not accepted based only on schema text assertions. The following matrix is required against the approved PostgreSQL 18 baseline.

| ID | Scenario | Expected result |
|---|---|---|
| T01 | Insert private session with valid MASTER bot ID and existing USER | Accepted |
| T02 | Insert private session with valid OWN bot ID and existing USER | Accepted |
| T03 | Insert private session with unknown bot ID | Rejected by canonical FK |
| T04 | Insert outbound receipt with valid MASTER bot ID | Accepted |
| T05 | Insert outbound receipt with valid OWN bot ID | Accepted |
| T06 | Insert outbound receipt with unknown bot ID | Rejected by canonical FK |
| T07 | Insert pending pairing action with valid source bot and NULL target | Accepted |
| T08 | Insert pending revoke action with valid source bot and target OWN bot owned by same USER | Accepted |
| T09 | Insert pending interaction with unknown source bot | Rejected by source FK |
| T10 | Insert pending revoke action with unknown target bot | Rejected by target FK |
| T11 | Insert pending revoke action targeting MASTER Bot | Rejected by composite ownership FK |
| T12 | Insert pending revoke action targeting another USER's OWN BOT | Rejected by composite ownership FK |
| T13 | Delete an OWN canonical identity with auth state, group config, private session, outbound receipt, pending source row, and pending target row | All bot-scoped child rows referencing that OWN identity are deleted |
| T14 | Delete OWN Bot A while Master Bot and OWN Bot B have their own child rows | Master and Bot B records remain unchanged |
| T15 | Delete a USER account with OWN BOT and account-scoped records | User identity, owned bot identity/connection, and all dependent records are deleted; unrelated Master records remain |
| T16 | Delete an OWN bot identity a second time | Idempotent no-op at repository/service boundary; no residual bot rows |
| T17 | Verify the two new supporting indexes and all four FK definitions | Present with exact names, columns, and ON DELETE actions |
| T18 | Apply migration to a fixture with an orphan private-session bot ID | Migration fails closed; no silent row deletion |
| T19 | Apply migration to a fixture with an orphan outbound receipt bot ID | Migration fails closed; no silent row deletion |
| T20 | Apply migration to a fixture with an orphan pending source bot ID | Migration fails closed; no silent row deletion |
| T21 | Apply migration to a fixture with a missing, MASTER, or wrong-owner target bot ID | Migration fails closed; no silent row deletion |
| T22 | Apply migration to clean database after 0009 with valid records | Migration succeeds and all valid records remain |\n| T23 | Delete canonical MASTER identity directly through SQL/Drizzle | Rejected by database trigger; MASTER row remains |\n| T24 | Delete an OWN identity through normal repository lifecycle | Allowed; only dependent rows for that OWN identity cascade |

### 8.1 Test implementation and remaining verification

- `packages/database/src/schema/phase1-schema.spec.ts`: import all three affected schema declarations; assert the four FK names and two index names; assert the 0010 migration is registered in `drizzle/meta/_journal.json`.
- `packages/database/src/database.integration.spec.ts`: the pending-confirmation fixture now creates a matching OWN canonical identity and connection before inserting a `REVOKE_CONFIRM` row.
- Focused real-PostgreSQL integration scenarios have been added for missing source/target IDs, MASTER/cross-owner targets, NULL pairing targets, OWN deletion cascades, and MASTER deletion rejection. Execution is pending.
- Migration upgrade/preflight coverage for T18–T22 remains pending. A clean migration-only test cannot prove upgrade behavior when invalid historical rows exist.

## 8.2 CI finding and fixture correction

The first WP-01 CI run on commit `62a506aa148f1e67e0eb4594d2a424eb3ab93cac` failed in one existing worker integration test, not in the newly added WP-01 integration scenarios:

- Workflow run: [GitHub Actions #763](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52919779985)
- Failing test: `apps/worker/src/worker.integration.spec.ts` — `anchors seven-day receipt retention to provider outcome, or attempt completion when UNKNOWN`.
- Root cause: the fixture inserted outbound delivery receipts with the hard-coded `bot_id='retention-test'`, which has no canonical row in `bot_identities`. The newly approved outbound receipt FK correctly rejected that orphan reference (PostgreSQL SQLSTATE `23503`).
- Test summary: 40 test files passed, 1 failed; 256 tests passed, 1 failed.
- Corrective change: the fixture now uses the existing canonical `master-bot` identity, preserving the retention test's intent while satisfying the new FK. This is a test-fixture correction; no production behavior or product rule was relaxed.

The CI run also confirmed that dependency installation, shared-package build, package type-check, and application type-check completed successfully before the test failure. A new CI run for the corrective commit is required; do not mark WP-01 verified until that run passes.

## 9. Deletion behavior after the implemented constraints

### OWN BOT revocation

1. Runtime verifies the USER owns the requested OWN BOT.
2. Runtime eligibility is synchronously disabled, session/socket is stopped, and runtime state is cleared according to the existing lifecycle.
3. `ownedBotService.revoke()` deletes the canonical `bot_identities` parent through `ownedBotRepository.deleteByBotId()`.
4. PostgreSQL cascades to `owned_bot_connections`, `bot_auth_states`, `group_configs`, `private_bot_sessions`, `outbound_delivery_receipts`, pending interactions whose source `bot_id` is the revoked bot, and pending revoke interactions whose `target_bot_id` is the revoked bot.
5. Existing explicit cleanup calls in the `onRevoked` callback may remain temporarily as idempotent defense, but they are not a substitute for database constraints. A later cleanup of redundant deletes should be a separate source change with tests.

This preserves OD-019/OD-020/OD-021: permanent deletion, no retained bot data, and no reuse of the old canonical ID.

### USER account deletion

Deleting `user_accounts` cascades through `user_identities` and OWN canonical identities. The canonical bot FKs then cascade to bot-scoped records. Account-scoped records also retain their direct USER FK. A receipt's optional `user_account_id` remains the recipient account relationship, separate from the sending bot relationship.

### Master Bot

Master Bot is represented by the canonical parent row `('master-bot', 'MASTER', NULL)`. OWNER explicitly approved including database-level deletion protection in WP-01.

Migration 0010 creates the `protect_master_bot_identity_delete()` trigger function and `bot_identities_protect_master_delete_trg` BEFORE DELETE trigger. It rejects deletion when the OLD row is a MASTER identity or has the reserved canonical ID `master-bot`, using SQLSTATE `55000`. This protection applies to direct SQL and any cascading delete path that attempts to remove the MASTER parent. It does not prevent deletion of OWN identities.

The MASTER row remains a platform identity and is not part of the OWN BOT revoke lifecycle. Any future intentional platform-level MASTER retirement would require a separately designed, explicitly authorized maintenance path; it must not bypass the guard as part of ordinary bot deletion.

## 10. Risks, assumptions, and non-goals

- **No live data evidence:** actual Neon data may contain legacy orphan references. Migration preflight is mandatory.
- **Cascade fan-out:** the implemented constraints deliberately make canonical bot deletion the database cleanup boundary. Tests must prove all dependent rows are deleted and unrelated bot rows survive.
- **Composite target FK:** the target-owner invariant relies on the existing unique key `bot_identities_id_owner_uq`; verify the deployed physical database has that exact key through migration verification.
- **Index maintenance:** new indexes add write/storage cost but support cascade and target lookups.
- **No new retention:** this proposal does not add retention tables or retention periods.
- **No new identity inference:** do not derive canonical bot IDs from E.164 phone numbers, JIDs, LIDs, or provider message IDs.
- **No runtime changes:** session lease, auth-state encryption, inbound readiness, and transport behavior are outside this migration.
- **No product changes:** no new user-facing states or actions are introduced.

## 11. Review checklist and disposition

Implementation and verification checklist:

- [x] Every persisted canonical bot-ID column in the current schema is included in the source-reviewed map.
- [x] `pending_own_bot_interactions.target_bot_id` is confirmed as an OWN BOT revoke target owned by the row's USER account (OWNER approved 2026-12-31).
- [x] The composite FK to `(bot_identities.id, owner_user_account_id)` is approved as the ownership enforcement mechanism (OWNER approved 2026-12-31).
- [x] Cascade semantics for OWN BOT revocation and USER deletion match OD-019 and OD-020.
- [x] MASTER identity deletion protection is included in WP-01 (OWNER approved 2026-12-31).
- [x] Migration preflight and fail-closed invalid-data handling are included.
- [x] Test matrix T01–T24 is recorded as the verification target; real PostgreSQL execution and migration-upgrade preflight cases remain pending.
- [x] Implementation is authorized on `sanjidewe/audit-worklog-2026-12-31`.

**Current disposition:** OWNER decisions are recorded and implementation is committed on the working branch. Migration 0010 and matching Drizzle schema declarations are present, the journal is registered, and schema/integration test coverage has been updated. No migration has been applied to a live database. Local test execution and PostgreSQL 18 CI/integration verification have not yet been confirmed. WP-01 remains OPEN pending actual test results, migration preflight/upgrade verification, and evidence review.
## 12. Development Engineering audit update — schema and migration parity

**Branch:** sanjidewe/audit-worklog-2026-12-31  
**Evidence label:** SOURCE-CONFIRMED for repository contents; automated execution remains pending.

### 12.1 Active migration chain

- The active Drizzle migration directory is packages/database/drizzle, as configured by packages/database/drizzle.config.ts and the default path in packages/database/src/migrate.ts.
- The active SQL chain contains migrations 0001 through 0010; all ten tags are registered in packages/database/drizzle/meta/_journal.json in matching index order.
- packages/database/migrations/0000_owned_bot_connections.sql is outside the active Drizzle migration directory and is not selected by the current migration runner. It is a legacy artifact, not an additional active migration.
- Existing migrations 0001–0010 were not rewritten or recreated.

### 12.2 Schema declaration mismatch found and corrected

The following SQL CHECK constraints existed in the active migrations but were absent from the corresponding Drizzle declarations:

| Table | Existing migration constraint | Correction |
|---|---|---|
| private_bot_sessions | private_bot_sessions_selected_tool_ck (0008) | Added matching Drizzle check() declaration. |
| outbound_delivery_receipts | outbound_delivery_receipts_message_type_ck (0008) | Added matching Drizzle check() declaration. |
| outbound_delivery_receipts | outbound_delivery_receipts_status_ck (0008) | Added matching Drizzle check() declaration. |
| outbound_delivery_receipts | outbound_delivery_receipts_failure_code_ck (0008) | Added matching Drizzle check() declaration. |
| pending_own_bot_interactions | pending_own_bot_interactions_action_ck (0009) | Added matching Drizzle check() declaration. |
| pending_own_bot_interactions | pending_own_bot_interactions_target_ck (0009) | Added matching Drizzle check() declaration. |

No new migration or foreign key was created. The existing database constraints remain authoritative and unchanged.

### 12.3 Regression coverage added

- phase1-schema.spec.ts now asserts that all six CHECK constraint names are represented by the Drizzle schema.
- database.integration.spec.ts now includes PostgreSQL rejection cases for an unsupported private-session tool, invalid outbound message type, invalid outbound failure code, unsupported pending-interaction action, and invalid pairing-action target shape.
- Existing WP-01 integration coverage already exercises missing bot references, missing/cross-owner/MASTER revoke targets, OWN identity cascades, and MASTER identity deletion rejection.

### 12.4 Remaining WP-01 engineering work

1. Execute the updated schema unit tests and PostgreSQL integration suite in the OWNER's local Development Engineering environment.
2. Add isolated migration-upgrade/preflight fixtures for the fail-closed cases T18–T22. These tests must not use a live or production database and must not mutate an existing shared database.
3. Verify the physical schema produced by applying the active migration chain to a disposable PostgreSQL database, including exact FK/check/index names and delete actions.
4. Review the migration preflight's fail-closed behavior for malformed canonical Master Bot identity, orphan source references, and wrong-owner/non-OWN targets.
5. Update this disposition only after command output and migration-fixture evidence are available.

**Current disposition:** The source-level schema declaration mismatch found in this audit has been corrected and regression assertions have been added. WP-01 remains OPEN because the updated tests have not yet been executed in this turn and the migration-upgrade/preflight test cases T18–T22 remain outstanding. No migration was applied to a shared/live database; no production database or deployment was accessed.


---

## 13. Current-HEAD status reconciliation — 2027-01-01

This section supersedes older wording in this document that suggests the WP-01 implementation or all automated verification is still pending.

**Implementation status: IMPLEMENTED.** The current branch contains migration 0010, canonical bot foreign keys, the composite target-owner FK, supporting indexes, MASTER BOT deletion protection, matching Drizzle schema declarations, journal registration, and regression coverage. These are source-confirmed at HEAD `73873a484c3627ec6ab007a0ce466ccd66d5cc69`.

**Verification status: CI-CONFIRMED.** Exact-HEAD GitHub Actions runs [53016900997](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016900997) and [53016908407](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016908407) both completed successfully, including the unit/integration test step and PostgreSQL-backed CI setup.

**Remaining OPEN work is narrower than implementation:**
1. Add isolated migration-upgrade/preflight fixtures for T18–T22.
2. Verify the physical schema produced by the complete migration chain on a disposable PostgreSQL database, including FK/check/index names and delete actions.
3. Preserve fail-closed behavior for malformed canonical MASTER BOT identity, orphan references, and wrong-owner/non-OWN targets.

No live or production database was inspected or migrated. The FK implementation itself must not be described as absent or unimplemented because these additional migration verification cases remain open.
