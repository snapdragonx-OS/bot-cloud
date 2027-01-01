# ADR-024 — OWN BOT and Shared Capability Architecture

**Status:** OWNER-approved; OWN BOT lifecycle/canonical identity source implementation and configured CI verification complete at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`; OWNER local and non-production verification pending  
**Date:** 2026-12-29  
**Decision owners:** OWNER

## Context

Bot Cloud uses one dedicated Master Bot WhatsApp Business number as the sender for BOT PRIVATE and BOT GRUP. The OWNER's personal WhatsApp identity is separate and is used to operate the Master Bot. OWN BOT allows each USER to connect one WhatsApp number they own and use it as an independent bot sender.

The architecture must preserve the sender model of BOT PRIVATE and BOT GRUP, isolate every OWN BOT session, and enforce the final lifecycle and identity decisions in OD-019, OD-020, and OD-021.

## Decision

1. BOT PRIVATE and BOT GRUP continue to use the platform-owned Master Bot WhatsApp number.
2. OWN BOT uses the USER's own WhatsApp number and an independent linked-device session.
3. Each USER may own at most one OWN BOT in the current phase. Every OWN BOT has exactly one USER owner.
4. Master Bot and every OWN BOT have one unique canonical identity in the database. USER WhatsApp identity and OWN BOT WhatsApp identity remain separate.
5. bot_auth_states, group_configs, and all other bot-scoped records reference the canonical bot identity. OWN BOT connection metadata must reference the same canonical identity and matching USER owner.
6. The logical OWN BOT session persists across temporary transport interruption and Bot Cloud server restart while valid encrypted authentication state remains available. Reconnect restores the existing canonical identity and must not create duplicate bot, connection, or auth-state records.
7. There is no USER-facing DISCONNECTED lifecycle state or ordinary disconnect mechanism. A temporary socket loss is runtime/health information only. REVOKED is the only terminal lifecycle action.
8. REVOKED permanently deletes the canonical OWN BOT identity, ownership, WhatsApp number mapping, connection metadata, encrypted auth state/keys, group configuration, bot-scoped records, runtime state, caches, pending bot-scoped metadata jobs, and temporary artifacts. Deletion is idempotent and fail closed. The USER account and separate USER WhatsApp identity remain.
9. After REVOKED, the same WhatsApp number may begin a wholly new lifecycle only through fresh pairing, a new canonical bot ID, and new ownership/connection/auth-state records. No data from the revoked lifecycle may be reused.
10. The shared capability architecture supports SHARED PRIVATE and SHARED GRUP as distinct capability families. SHARED GRUP is enabled initially; SHARED PRIVATE remains modeled but disabled until separately approved.
11. Shared capability implementations remain platform-managed and are invoked through permission-checked interfaces; they are not copied into each OWN BOT.
12. Pairing must be authorized by the actual owner of the WhatsApp number. A phone number supplied in a message is not proof of ownership.

## Consequences

- Existing BOT PRIVATE and BOT GRUP sender behavior remains unchanged.
- The canonical bot registry is the parent identity for Master Bot and OWN BOT references.
- PostgreSQL enforces USER ownership, one OWN BOT per USER, bot identity references, and cascading deletion of bot-scoped records.
- Runtime reconnect and lifecycle operations must coordinate a single active socket owner per canonical bot identity.
- Auth-state preservation is mandatory across temporary socket loss and restart. Encryption-key failures remain fail closed and must never trigger auth-state deletion.
- Baileys is unofficial; applicable platform terms, legal obligations, and production readiness remain operational requirements.

## Migration and verification

- Existing applied migrations are immutable; all schema changes use forward-only migrations.
- Migration must fail closed when existing bot-scoped records cannot be classified safely or existing OWN BOT ownership references are invalid.
- Add positive and negative PostgreSQL tests for canonical identity types, owner cardinality, foreign keys, and cascade deletion.
- Real WhatsApp E2E and production operations remain subject to the explicit OWNER authorization boundaries in the handover.

## Implementation status

This ADR records the approved architecture. The canonical identity, database persistence, encrypted auth-state, pairing/runtime, reconnect, and revocation source implementation is present and configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). OWNER local/non-production verification, broader runtime scenarios, and production readiness remain separate gates.


## Implementation verification update — 2026-12-29

The OWN BOT lifecycle and canonical identity portion of this ADR is implemented on `sanjidewe/foundation-remediation`:

- Canonical MASTER/OWN identity and explicit ownership constraints are enforced in PostgreSQL.
- Auth-state and group-config records reference the canonical identity and cascade on permanent deletion.
- OWN BOT logical sessions survive temporary transport loss and API restart; reconnect uses the same bot ID and encrypted auth state.
- No durable DISCONNECTED state or ordinary disconnect action remains. Incomplete pairing attempts are provisional and are removed on startup if not completed.
- REVOKED deletes the canonical identity and bot-scoped data, clears runtime/transport references, and is idempotent. Same-number reuse creates a new bot ID.

CI run [52561822610](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610) passed build, type-check, unit/integration tests, PostgreSQL migrations, lint, formatting, and BullMQ PostgreSQL smoke test. OWNER local verification and read-only non-production database reconciliation remain pending. This status does not imply BOT PRIVATE, BOT GRUP, Worker registry, retention, or all shared capability implementation is complete.
