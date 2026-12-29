# Physical Schema Integrity Review — 2026-12-29

**Document ID:** DB-REVIEW-001  
**Status:** ENGINEERING REVIEW — OWNER decisions and live database verification remain open  
**Version:** 0.1  
**Reviewed ref:** `sanjidewe/foundation-remediation`  
**Reviewed commit:** `256c6d6ed18f280b5ab4559d9a97753c356cf708`  
**Decision authority:** OWNER  
**Related:** G0-13, G0-14, FND-03, FND-05, OD-009, OD-010, OD-016, ADR-022, ADR-025

## 1. Scope and limits

This review reconciles the checked-in Drizzle schema, the active Drizzle migration chain under `packages/database/drizzle/`, the legacy SQL migration under `packages/database/migrations/`, and the existing PostgreSQL integration tests.

It is a source-level review only. It does not inspect a live Neon database, query production/test rows, execute migrations, prove that deployed databases have the same schema, or authorize a migration. The reviewed source ref is recorded above so later verification can be tied to an exact baseline.

No foreign key, cascade rule, deletion policy, retention period, or backup behavior is changed by this document.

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

**Required resolution:** add referential integrity only after the OWNER approves account-deletion semantics and engineering verifies existing rows. The deletion sequence must safely stop the runtime and remove encrypted auth state before account/connection cleanup. Do not choose CASCADE, RESTRICT, or SET NULL by inference.

### DB-02 — Bot IDs are polymorphic but have no canonical parent table

- `group_configs.bot_id` is a required text field and is used for both the Master Bot identifier and OWN BOT identifiers.
- `bot_auth_states.bot_id` is the primary key for encrypted auth state and likewise represents Master Bot and OWN BOT sessions.
- The only bot table is `owned_bot_connections`, which cannot represent the Master Bot row without changing its meaning and constraints.
- A direct FK from either field to `owned_bot_connections.id` would therefore fail to model the Master Bot and could incorrectly constrain valid records.

**Required resolution:** engineering should present a canonical bot-identity/connection registry design that can represent Master Bot and OWN BOT uniformly, with ownership/type constraints. OWNER review is required before changing the data model or migration history. Do not add a misleading FK to the OWN BOT table.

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
- `owned_bot_connections.status` uses the PostgreSQL enum `PAIRING | CONNECTED | DISCONNECTED`.
- QR pairing permits a NULL phone number only while `PAIRING`, enforced by the active phone/status check migration.
- `lifecycle_version` is non-null, defaults to zero, and has a non-negative check in migration `0004`.
- `group_configs` is unique on `(bot_id, group_jid)`.
- `bot_auth_states.bot_id` is the primary key, and encrypted credential/key fields are non-null.

These controls do not close the missing relationships or migration drift above.

## 5. OWNER decisions required before schema mutation

| Decision | Why it is required | Safe engineering preparation |
|---|---|---|
| Account deletion behavior for OWN BOT | A foreign key needs a deletion action; deleting an account while a socket or encrypted auth state is active must not orphan a running session. | Propose a controlled lifecycle: stop/close runtime, remove session state, then delete dependent rows and account. Ask OWNER to approve the exact FK action and failure behavior. |
| Canonical bot identity model | Master Bot and OWN BOT share the `bot_id` namespace in group configuration and auth-state storage, but only OWN BOT has a parent table. | Prepare a small ERD and migration proposal for a common bot registry with explicit bot type and optional owner account. |
| Historical invalid-row handling | New check constraints may fail if existing rows violate them. | Provide read-only validation queries and a remediation plan before migration. |
| Retention and cleanup | Auth-state, disconnected connection, and configuration cleanup are tied to account lifecycle and retention decisions. | Keep the current draft inventory; do not set numeric durations or automatic deletion schedules. |

## 6. Recommended implementation sequence after approval

1. Capture a read-only schema snapshot and row-integrity report from the non-production Neon database.
2. Finalize the canonical bot registry and account deletion behavior with the OWNER.
3. Add forward-only migrations; do not edit applied migration files.
4. Align Drizzle declarations with the resulting physical constraints.
5. Add migration tests that start from both a clean database and a representative prior schema.
6. Add negative PostgreSQL tests for orphan accounts, invalid bot references, invalid provider identity/status combinations, and invalid disconnect timestamps.
7. Run the migrations and tests against Neon non-production.
8. Update the ERD, data dictionary, traceability matrix, and blocker status with exact commit and run evidence.

## 7. Gate disposition

**FND-03 remains BLOCKING.** This review narrows the database work and records concrete source-level gaps, but does not claim the physical ERD is accepted, Neon is reconciled, tenant isolation is proven, or the OWNER has approved deletion semantics.

**No database migration or application schema change is authorized by this review.** Proceed with source-level engineering preparation and independent foundation work; stop before any schema change that requires the decisions listed above.
