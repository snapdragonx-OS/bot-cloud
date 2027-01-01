> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This document contains earlier branch/commit findings and is retained for history, design rationale, and its specifically scoped evidence. Its original implementation-status and pending-CI statements are not authoritative for the current branch. Reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status. Implemented work must not be reopened; only the explicitly listed verification, external, or OWNER gates remain open.

# Physical Schema Integrity Review — 2026-12-29

**Document ID:** DB-REVIEW-001  
**Status:** ENGINEERING REVIEW — canonical identity and OWN BOT revocation source implementation present; live database verification remains open  
**Version:** 0.1  
**Reviewed ref:** `sanjidewe/foundation-remediation`  
**Reviewed commit:** `256c6d6ed18f280b5ab4559d9a97753c356cf708`  
**Decision authority:** OWNER  
**Related:** G0-13, G0-14, FND-03, FND-05, OD-009, OD-010, OD-016, ADR-022, ADR-025

## 1. Scope and limits

This review reconciles the checked-in Drizzle schema, the active Drizzle migration chain under `packages/database/drizzle/`, the legacy SQL migration under `packages/database/migrations/`, and the existing PostgreSQL integration tests.

It is a source-level review only. It does not inspect a live Neon database, query production/test rows, execute migrations, prove that deployed databases have the same schema, or authorize a migration. The reviewed source ref is recorded above so later verification can be tied to an exact baseline.

No foreign key, cascade rule, retention period, or backup behavior is changed by this document. OWNER decisions for canonical bot identity and irreversible OWN BOT revocation are recorded in OD-019; their source implementation is present on the current branch; remaining verification is tracked in the current backlog.

## 2. Physical table inventory

The active schema defines five tables:

| Table | Primary key | Current enforced relationships | Notes |
|---|---|---|---|
| `user_accounts` | `id` | None | OWNER/USER account identity and locale. |
| `user_identities` | `id` | `user_account_id → user_accounts.id ON DELETE CASCADE` | Unique provider + identity kind + exact value. |
| `owned_bot_connections` | `id` | No FK to `user_accounts` | One connection per account is enforced by a unique index; lifecycle version is stored. |
| `group_configs` | `id` | No FK for `bot_id` | Unique per bot ID + group JID. |
| `bot_auth_states` | `bot_id` | No FK for `bot_id` | Encrypted credentials and keys; one row per bot ID. |

### Relationship sketch

```text
user_accounts
  ├──< user_identities
  │      FK: user_account_id → user_accounts.id
  │      ON DELETE CASCADE
  │
  └──? owned_bot_connections
         user_account_id is NOT NULL and UNIQUE
         NO DATABASE FOREIGN KEY

bot identity namespace (not represented by one canonical table)
  ├──? group_configs.bot_id
  └──? bot_auth_states.bot_id

group_configs: UNIQUE(bot_id, group_jid)
bot_auth_states: PRIMARY KEY(bot_id)
```

The question marks are intentionally unresolved relationships, not implied references.

## 3. Confirmed integrity gaps and migration drift

### DB-01 — OWN BOT account ownership is not enforced by a foreign key

- Drizzle schema: `ownedBotConnection.userAccountId` is `NOT NULL`, but has no `.references(() => userAccounts.id, ...)`.
- Active migration `0001_phase1_foundation.sql`: creates `user_account_id text NOT NULL` without a foreign key.
- Unique index `owned_bot_connections_user_account_id_uq` limits each account to one connection but does not prove that the account exists.
- Result: the database can accept an OWN BOT connection whose `user_account_id` has no corresponding `user_accounts` row.

**OWNER decision recorded (OD-019):** OWN BOT revocation is permanent deletion of all bot-scoped data, including canonical bot identity, bot-number identity, connection, encrypted auth state/keys, group configuration, other bot-scoped records, runtime state, caches, and pending bot-scoped metadata jobs. The USER account and separate USER WhatsApp identity remain unless separately deleted. Engineering must map all dependencies and prove complete deletion before selecting exact FK actions.

### DB-02 — Bot IDs are polymorphic but have no canonical parent table

- `group_configs.bot_id` is a required text field and is used for both the Master Bot identifier and OWN BOT identifiers.
- `bot_auth_states.bot_id` is the primary key for encrypted auth state and likewise represents Master Bot and OWN BOT sessions.
- The only bot table is `owned_bot_connections`, which cannot represent the Master Bot row without changing its meaning and constraints.
- A direct FK from either field to `owned_bot_connections.id` would therefore fail to model the Master Bot and could incorrectly constrain valid records.

**OWNER decision recorded (OD-019):** Master Bot and every OWN BOT must have one unique canonical bot identity. Each USER WhatsApp number has a separate user identity; each USER-owned bot WhatsApp number has a separate bot identity, with an explicit `user_id → own_bot_id` ownership relationship and final current-phase 1:1 cardinality (one USER owns at most one OWN BOT; each OWN BOT has exactly one USER owner). Bot configuration and auth-state records must reference the canonical bot identity. Engineering must now prepare the ERD, ownership/type constraints, and forward-only migration plan. Do not add a misleading FK to the OWN BOT connection table.

### DB-03 — Legacy migration constraints are not fully represented in the active migration chain

The legacy file `packages/database/migrations/0000_owned_bot_connections.sql` declares:
- `owned_bot_connections_phone_number_e164_ck`;
- `owned_bot_connections_provider_identity_ck`;
- `owned_bot_connections_disconnected_at_ck`.

The active Drizzle journal instead starts with `0001_phase1_foundation`, followed by `0002_phase5_qr_pairing`, `0003_phase5_phone_status_guard`, and `0004_phase5_lifecycle_version`.

The active chain adds/updates the phone-number check and lifecycle-version check, but does not recreate the provider-identity consistency check or disconnected-at/status consistency check. The current Drizzle table declaration also does not declare those checks. A database that was initialized solely from the active Drizzle chain is therefore not guaranteed to have the two legacy constraints.

**Required resolution:** confirm the intended invariants against the current runtime lifecycle, then add the approved checks to both Drizzle schema and a forward-only migration. Before adding them, inspect existing rows in non-production and define a safe remediation for invalid historical rows. Do not rewrite already-applied migrations.

### DB-04 — Schema tests do not yet prove the complete physical constraint set

The current `phase1-schema.spec.ts` verifies selected unique indexes, table names, migration filenames, and selected migration text. It does not assert all check constraints or FK definitions against the active migration chain.

The PostgreSQL integration tests exercise identity uniqueness, selected phone/status guards, and lifecycle compare-and-swap behavior. They do not yet prove the missing ownership relationships, bot-ID referential model, provider-identity consistency, or disconnected timestamp consistency.

**Required resolution:** after DB-01 through DB-03 receive approved designs, add Drizzle schema assertions and real PostgreSQL positive/negative tests for every approved FK, unique, check, and index invariant.

## 4. Existing constraints that are present

The source currently establishes the following controls:

- `user_identities.user_account_id` references `user_accounts.id` with `ON DELETE CASCADE`.
- `user_identities` has a unique index on `(provider, kind, value)` and a lookup index on `user_account_id`.
- `owned_bot_connections.user_account_id` is unique.
- Active OWN BOT phone numbers are unique where status is not `DISCONNECTED`.
- `owned_bot_connections.status` currently uses the PostgreSQL enum `PAIRING | CONNECTED | DISCONNECTED`. This is a schema mismatch against OD-020: DISCONNECTED is not an approved user-facing bot lifecycle state or action. Engineering must decide whether transient transport connectivity belongs in runtime health state rather than durable bot lifecycle status, and propose a forward-only migration; do not mutate the schema until the approved migration gate is met.
- QR pairing permits a NULL phone number only while `PAIRING`, enforced by the active phone/status check migration.
- `lifecycle_version` is non-null, defaults to zero, and has a non-negative check in migration `0004`.
- `group_configs` is unique on `(bot_id, group_jid)`.
- `bot_auth_states.bot_id` is the primary key, and encrypted credential/key fields are non-null.

These controls do not close the missing relationships or migration drift above.

## 5. OWNER decisions and remaining engineering work before schema mutation

| Decision | Why it is required | Safe engineering preparation |
|---|---|---|
| OWN BOT revocation behavior | OD-019 is final: REVOKED means irreversible deletion of every bot-scoped record and runtime artifact; the USER account remains. | Map all DB, auth, runtime, cache, queue, and temporary-artifact dependencies; design an idempotent fail-closed deletion workflow and tests. |
| Canonical bot identity model | OD-019 is final: Master Bot and every OWN BOT have unique canonical identities; USER number and bot number identities remain distinct, linked by explicit 1:1 ownership (one USER to at most one OWN BOT, each OWN BOT to exactly one USER). | Prepare the ERD, type/ownership constraints, and forward-only migration proposal for a common bot registry. |
| Historical invalid-row handling | New check constraints may fail if existing rows violate them. | Provide read-only validation queries and a remediation plan before migration. |
| Retention and cleanup | Auth-state and configuration are retained while the bot remains provisioned; all bot-scoped data is deleted on REVOKED under OD-019/OD-020. | Align inventory and deletion dependency map; do not invent numeric durations for unrelated operational logs/jobs. |

## 6. Recommended implementation sequence after approval

1. Capture a read-only schema snapshot and row-integrity report from the non-production Neon database.
2. Implement the OD-019 canonical bot registry and OWN BOT revocation contract, incorporating OD-020 persistent auth-state restoration and REVOKED-only lifecycle termination; separately preserve the account-deletion boundary.
3. Add forward-only migrations; do not edit applied migration files.
4. Align Drizzle declarations with the resulting physical constraints.
5. Add migration tests that start from both a clean database and a representative prior schema.
6. Add negative PostgreSQL tests for orphan accounts, invalid bot references, invalid provider identity/status combinations, and invalid disconnect timestamps.
7. Run the migrations and tests against Neon non-production.
8. Update the ERD, data dictionary, traceability matrix, and blocker status with exact commit and run evidence.

## 7. Gate disposition

**FND-03 remains BLOCKING.** This review narrows the database work and records concrete source-level gaps, but does not claim the physical ERD is accepted, Neon is reconciled, tenant isolation is proven, or the OWNER has approved deletion semantics.

**No database migration or application schema change is authorized by this review.** The required Owner decisions are now recorded in OD-019. Proceed with source-level engineering preparation; stop before schema mutation until the ERD, existing-row impact, migration plan, and verification strategy are reviewed and the applicable foundation gate authorizes execution.


## 8. OD-020 schema and lifecycle impact

OD-020 is final and changes the approved OWN BOT lifecycle model:
- There is no user-facing DISCONNECTED state or ordinary disconnect operation.
- Temporary socket/transport loss is runtime connectivity information only; it must not delete authentication state or terminate the provisioned bot.
- Encrypted auth credentials and keys remain stored internally across server restarts while the bot is provisioned and not REVOKED.
- Reconnection with the same WhatsApp number must reuse the canonical bot identity and reconcile existing connection/auth rows idempotently.
- REVOKED permanently deletes all bot-scoped data, including encrypted auth credentials and keys.

The existing PostgreSQL enum `PAIRING | CONNECTED | DISCONNECTED` therefore requires an engineering compatibility assessment. Determine whether `PAIRING` and `CONNECTED` remain useful provisioning/runtime concepts and move transient transport status to runtime health state if appropriate. Prepare a forward-only migration and data-impact report; do not rewrite applied migrations or mutate schema before the foundation gate authorizes it.

OD-009 remains unchanged: without backup/PITR, catastrophic database loss means auth state is lost and re-authentication is required after fresh-database bootstrap.


## 9. OD-021 same-number re-registration impact

A number previously used by a revoked OWN BOT may be paired again as a wholly new bot lifecycle. The schema and migration design must therefore:
- Permit reuse of the phone number after the old bot's canonical identity and all bot-scoped records have been permanently deleted.
- Generate a new canonical bot ID; never recycle the old ID or reattach old child rows.
- Enforce uniqueness only for currently provisioned bot-number assignments, using a safe transactional registration/pairing flow.
- Prevent stale runtime generations, old auth-state rows, pending metadata jobs, or cache entries from binding to the new bot.
- Avoid a permanent phone-number tombstone/blacklist or retained bot data solely to prevent reuse; that would conflict with OD-019 revocation and OD-021.

Required tests: revoke bot A; assert all bot A rows and runtime/cache state are absent; register the same number as bot B; assert bot B has a different canonical ID and fresh auth state; assert no bot A configuration or auth material is visible to bot B; replay/stale-generation attempts from bot A fail closed.

OD-021 does not authorize production pairing or schema mutation. Include this case in the forward-only migration and PostgreSQL/runtime verification plan.

## 10. Engineering implementation addendum — 2026-12-29

The OWNER has now finalized OD-019 through OD-023 and the engineering handover explicitly authorizes implementation of approved schema/lifecycle decisions on `sanjidewe/foundation-remediation`. This supersedes the earlier Section 7 statement that no schema mutation was authorized and the earlier instruction to stop pending a new OWNER decision.

### Source-level disposition

- Canonical registry `bot_identities` now represents both `MASTER` and `OWN` identities.
- OWN BOT ownership is enforced by a composite FK to `(bot_identities.id, bot_identities.owner_user_account_id)`; one OWN BOT per USER and one MASTER identity are enforced by unique indexes.
- Auth-state and group-configuration rows reference canonical bot identity and cascade on canonical identity deletion.
- Migration `0006_persistent_owned_bot_lifecycle.sql` removes durable `DISCONNECTED`; transport interruption is retained only as runtime state. Existing disconnected rows with a verified phone number are preserved as connected logical sessions; incomplete pairing attempts are removed.
- Migration `0007_owned_bot_provider_identity_guard.sql` validates existing provider identity tuples before adding an all-or-none Baileys identity check. Invalid historical data causes migration failure for explicit reconciliation rather than silent mutation.
- Drizzle declarations now include phone-number, non-negative lifecycle-version, and provider-identity checks, with schema and PostgreSQL integration tests.

### Current gate disposition

FND-03 is **IMPLEMENTED AT SOURCE / PENDING VERIFICATION**, not closed. The remaining blockers are clean and upgrade-path PostgreSQL execution, read-only inspection of the actual non-production database, complete dependency inventory for REVOKED, and OWNER acceptance. The earlier recommendation to stop before source schema changes is superseded by the final Owner Decisions and the explicit handover authorization.

Do not interpret source-level migrations or CI as evidence that they have been applied to Neon. No production database was modified.

## 11. Latest implementation and CI verification addendum — 2026-12-29

The earlier review sections are a point-in-time source/schema assessment. Subsequent final OD-019 through OD-023 and the explicit OWNER handover authorize implementation on `sanjidewe/foundation-remediation`; earlier "implementation pending" and "no schema mutation authorized" wording is superseded for branch engineering.

Source implementation now includes canonical identity migration `0005`, persistent lifecycle migration `0006`, and provider-identity guard migration `0007`. Drizzle declarations and PostgreSQL tests cover the matching owner/type/phone/provider/lifecycle constraints. Runtime tests cover persistent reconnect, stale pairing cleanup, idempotent revocation, transport-close failure cleanup, and same-number reuse with a new bot ID.

CI run [52561822610](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610) passed, including fresh PostgreSQL migration/integration tests. This verifies the repository migrations on CI's clean PostgreSQL database only. It does not prove that migrations were applied to Neon or any OWNER database.

**Current disposition:** source implementation and CI verification are present; live non-production schema reconciliation, representative upgrade-path verification, full ERD/data dictionary, OWNER local verification, and Foundation Readiness Gate acceptance remain pending. No production database was modified.
