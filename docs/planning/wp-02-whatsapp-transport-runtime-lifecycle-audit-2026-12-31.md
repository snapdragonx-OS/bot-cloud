> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This work-package record is retained for its detailed findings and implementation rationale. Its older branch/commit and pre-latest-CI status statements are historical. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status and remaining gates. Do not repeat source implementation already recorded as complete.

# WP-02 — WhatsApp Transport and Runtime Lifecycle Audit

**Project:** BOT CLOUD  
**Work package:** WP-02 — WhatsApp Transport and Runtime Lifecycle  
**Priority:** P1  
**Status:** SOURCE IMPLEMENTED for the approved lease, credential-persistence READY barrier, and lifecycle drain changes; configured CI passed at later reference HEAD; dedicated runtime/multi-process verification remains open  
**Audit date:** 2026-12-31  
**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/audit-worklog-2026-12-31`  
**Audited commit:** `8f4e80b0a968893d72260039b47b22924715b2f3`  
**CI evidence:** GitHub Actions run [#52920892842](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52920892842), conclusion SUCCESS for the audited commit.

---

## 1. Purpose and boundaries

This audit examines the WhatsApp transport and runtime lifecycle from the current source, tests, migrations, and approved architecture decisions. It covers Master Bot and OWN BOT startup, pairing, authentication-state persistence, connection transitions, reconnect, disconnect, revocation, inbound readiness, multi-instance ownership, and shutdown.

This is a source/test audit. The green CI run confirms the configured automated checks for the audited commit; it does not prove live WhatsApp behavior, multi-replica runtime behavior, or production readiness.

No live WhatsApp account was connected, no production credential or auth state was accessed, no deployment was performed, and no production database was changed.

## 2. Controlling decisions

- **ADR-018:** Baileys `@whiskeysockets/baileys@7.2.4` is the OWNER-selected transport. Keep Baileys behind the transport adapter. Maintain one active socket owner for the Master Bot session, bounded reconnect/backoff, disconnect classification, graceful shutdown, and session invalidation.
- **ADR-022:** process WhatsApp message content synchronously and transiently. Test and production WhatsApp credentials/auth state must be isolated. Auth state must be encrypted at rest and accessible only to the runtime.
- **ADR-025:** Master Bot and every OWN BOT accept only demonstrably fresh inbound messages after process and bot readiness. Offline, stale, history-sync, old-generation, ambiguous-timestamp, and reconnect-backlog events are ignored. No inbound replay, durable inbound receipt, or deferred inbox is permitted.
- **OD-020 / OWN BOT lifecycle:** temporary transport interruption does not terminate the logical OWN BOT. Revocation is the terminal lifecycle action.
- **ADR-024 / identity model:** Master Bot is the platform sender identity; OWN BOT has an independent USER-owned linked-device session. JID/LID identity must not be conflated with a verified E.164 phone number.

No product policy is changed by this audit.

## 3. Source-confirmed implementation

### 3.1 Transport and inbound event boundary

- `apps/api/src/whatsapp/transport/baileys.transport.ts` creates the pinned Baileys socket with `syncFullHistory: false` and `markOnlineOnConnect: false`.
- The transport accepts only `messages.upsert` events classified as ordinary `notify` without a resend request ID. It ignores `append` and resend events.
- Inbound events carry provider timestamp, receipt time, bot ID, and socket generation. Missing/invalid timestamps are not converted into an eligible freshness timestamp.
- Master Bot uses `createMasterInboundHandler` as the earliest application boundary. It checks expected socket generation, process readiness, Master Bot readiness, and the later of process/socket ready boundaries before onboarding or persistence.
- OWN BOT checks process readiness, held runtime lease, active socket generation, READY generation, freshness boundary, connected session state, and active transport before execution.
- Inbound message bodies are not written to the database or queued by these transport handlers.
- Baileys provider JID/LID is retained as provider identity. Phone number extraction is separately validated and does not replace canonical provider identity.

### 3.2 OWN BOT runtime ownership and lifecycle

- `PostgresOwnedBotRuntimeLease` uses a PostgreSQL session-level advisory lock keyed by canonical OWN BOT ID. The dedicated checked-out connection holds the lock for the transport lifetime.
- A competing API instance fails to acquire the same OWN BOT lock. If the lock connection emits an error, the lease is removed locally and the runtime is notified to stop/dispose the local transport.
- OWN BOT lifecycle operations are serialized per bot ID through an in-process lifecycle queue.
- Startup restoration acquires a lease before starting each CONNECTED OWN BOT. Pending PAIRING records are treated as provisional and abandoned on process restart rather than resumed.
- Pairing supports QR and pairing-code methods with a 120-second in-memory expiry. Reconnect is bounded to three immediate attempts, with a scheduled retry burst after 30 seconds for transient failures.
- Auth-integrity failures are distinguished from transient transport failures. The code preserves the logical OWN BOT and encrypted auth record on integrity failure rather than deleting or silently overwriting credentials.
- Revocation removes runtime state, disposes the transport, deletes the OWN BOT lifecycle, and releases its lease.

### 3.3 Authentication-state persistence

- `EncryptedBotAuthStore` encrypts credentials and Signal keys separately using the shared AES-256-GCM auth-state encryption helpers and records a key ID/version.
- Load rejects key-version/key-ID mismatches, malformed envelopes, and decryption failures as `AuthStateIntegrityError`.
- Baileys auth writes are serialized through a promise queue to prevent an older snapshot from overwriting a newer snapshot.
- Master Bot legacy multi-file migration verifies the encrypted round-trip before deleting the plaintext directory. Unknown legacy key files and invalid encrypted state fail closed.
- Existing tests cover wrong key, wrong key version, corrupt envelope, legacy migration, preservation of source data on failed migration, and concurrent auth-state writes.

### 3.4 Shutdown

- API shutdown first sets process and Master Bot readiness false, increments the Master Bot socket generation, clears the Master Bot reconnect timer, closes the Master Bot transport, calls OWN BOT runtime shutdown, and then closes runtime-lease and primary database pools.
- OWN BOT shutdown clears reconnect timers and readiness/generation maps, stops registered transports, and releases all held advisory leases.

## 4. Findings and verification gaps

### WP02-F01 — Master Bot cross-instance socket ownership is not enforced in the API runtime

**Priority:** P1  
**Evidence:** SOURCE-CONFIRMED  
**Location:** `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts`, `connectMasterBot` and `onModuleInit`; contrast with `PostgresOwnedBotRuntimeLease` used for OWN BOT.

The OWN BOT runtime acquires a PostgreSQL advisory lease before starting or restoring an OWN BOT transport. The Master Bot runtime does not acquire an equivalent cross-process lease before calling `startBaileysTransport`. Each API process that initializes with the same Master Bot encrypted auth state can therefore attempt to open its own Master Bot socket.

This does not establish that multiple Master Bot sockets are currently running in production. It establishes that the source does not enforce the single-owner invariant required by ADR-018 across API replicas.

**Impact:** concurrent linked-device sessions can race on the same account/auth state, produce duplicate event streams, and undermine the single-active-owner lifecycle assumption.

**Proposed correction:** reuse a PostgreSQL session-level advisory lease for the canonical `master-bot` identity. Acquire before starting the socket; fail closed or remain not-ready if another instance owns it; release only after socket shutdown. The lock must remain held for the complete Master Bot transport lifetime. Add two-runtime contention, lock-loss, startup-failure, and graceful-shutdown tests.

**OWNER decision:** APPROVED on 2026-12-31. Implement the PostgreSQL session-level advisory lease for canonical `master-bot` using the established OWN BOT lease pattern. No source implementation is recorded as complete until code and tests are committed.

### WP02-F02 — OWN BOT shutdown does not explicitly drain per-bot lifecycle queues before releasing leases

**Priority:** P2  
**Evidence:** SOURCE-CONFIRMED  
**Location:** `apps/api/src/whatsapp/runtime/owned-bot-runtime.service.ts`, `enqueueLifecycle` and `shutdown`.

Lifecycle operations are serialized per bot, but `shutdown()` clears timers/maps, calls `registry.stopAll()`, and releases all leases without explicitly awaiting the outstanding promises held in `lifecycleQueues`. A startup/reconnect/revoke operation already in flight may still be awaiting database or adapter work when shutdown releases the lease and closes the lease pool.

**Impact:** a shutdown race could leave an operation incomplete or allow an in-flight operation to continue after the process has relinquished ownership. No runtime incident is established by the source observation.

**Implementation:** initial shutdown barrier committed: shutdown rejects new lifecycle queue work, clears retry timers and readiness, waits for already-enqueued lifecycle promises to settle, stops registered transports, then releases leases. Pending credential-generation state is also cleared. **Verification remaining:** deterministic blocked start/reconnect/revoke race tests and dedicated multi-process runtime verification.

**OWNER disposition required:** no product decision is implicated. Engineering can implement after confirming the intended graceful-shutdown invariant remains consistent with ADR-018.

### WP02-F03 — Auth-state persistence failure revokes READY, but pending credential writes are not themselves a readiness gate

**Priority:** P2  
**Evidence:** SOURCE-CONFIRMED  
**Location:** `apps/api/src/whatsapp/transport/baileys.transport.ts`, `creds.update`; `apps/api/src/whatsapp/auth/baileys-auth-state.ts`.

The transport invokes auth persistence asynchronously for each `creds.update`. If persistence rejects, it closes the socket and emits a close lifecycle event. The current code does not explicitly block inbound execution while a credential write is pending; it relies on the write eventually succeeding or failure causing READY revocation.

**Impact:** an inbound event could be processed while a newer auth-state snapshot is not yet durably confirmed. This is a durability/readiness question, not evidence of corrupted credentials or an observed data-loss incident.

**Proposed correction:** test ordering and failure behavior under delayed/rejected credential writes. If the invariant is that the latest credential snapshot must be durable before further inbound work, add a generation-scoped persistence barrier and revoke READY while it is unresolved. Preserve serialized writes and fail-closed behavior.

**OWNER decision:** APPROVED on 2026-12-31. Initial implementation committed: Baileys transport emits synchronous persistence-pending and post-save callbacks; Master Bot and OWN BOT revoke inbound READY while writes are pending and restore it only after successful serialized persistence, scoped to the active socket generation. Persistence failure retains the existing close/fail-closed path. Focused transport and adapter tests were added. **CI status:** run `52922450930` stopped at API type-check due to TS2412 on the new optional phone field; changed the field declaration to explicit `string | undefined` in commit `cb57143bcead5e90ba6470ca25ff945da3369c3e`. That earlier CI state is superseded: configured CI passed at later reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)).

### WP02-F04 — Current tests establish many lifecycle branches but do not establish live Baileys behavior or multi-process Master Bot exclusivity

**Priority:** P1  
**Evidence:** TEST-CONFIRMED for existing unit/integration scenarios; OPEN / UNVERIFIED for live and multi-process scenarios.

Current tests cover transport event classification, Master/OWN BOT freshness gates, OWN BOT advisory-lock contention and lock loss, auth-state integrity, legacy migration, reconnect, pairing expiry/cancellation, identity verification, and lifecycle generation races.

Not established by the current test evidence:
- two independently running API processes competing for the Master Bot session;
- a real PostgreSQL advisory-lock connection loss while a real Baileys socket is active;
- real Baileys 7.2.4 QR/pairing, reconnect, logout, identity callback, and shutdown behavior against a dedicated non-production WhatsApp test account;
- long-running stability/soak behavior;
- live history-sync/offline backlog behavior against the pinned Baileys version.

No live WhatsApp test was run as part of this audit.

## 5. WP-02 verification plan

1. Resolve WP02-F01 ownership strategy and implement the approved Master Bot cross-instance guard.
2. Add a shutdown barrier and deterministic OWN BOT lifecycle race tests for WP02-F02.
3. Add delayed/successful/failed credential persistence ordering tests and implement any approved READY barrier for WP02-F03.
4. Expand integration tests for Master Bot and OWN BOT process/socket generation transitions, lease loss, and recovery.
5. Verify the exact pinned Baileys 7.2.4 event behavior in a controlled non-production test account only after explicit authorization to connect that account.
6. Record any runtime verification with environment, exact commit, test identity redacted, and actual evidence. CI alone must not be labelled runtime verification.

## 6. OWNER decisions and recorded dispositions

### Decision WP02-D01 — Master Bot cross-instance ownership

**OWNER decision: APPROVED — 2026-12-31.** Use the existing PostgreSQL session-level advisory-lock mechanism for canonical `master-bot`, so only one API process can own the Master Bot Baileys socket at a time.

**Recommendation:** APPROVE. This directly enforces the already-approved ADR-018 single-active-owner requirement and does not change product behavior or the selected transport.

**Implementation scope:** acquire the lease before starting the Master Bot socket; remain not-ready if another instance owns it; retain the lock for the full transport lifetime; release only after transport shutdown. Add contention, lock-loss, startup-failure, and graceful-shutdown tests.

### Decision WP02-D02 — READY behavior during auth-state persistence

**OWNER decision: APPROVED — 2026-12-31.** Master Bot and OWN BOT must revoke inbound READY eligibility while a `creds.update` persistence operation is pending, and restore READY only after the current credential snapshot is durably saved.

**Recommendation:** APPROVE. This is the safer fail-closed interpretation of the credential durability boundary. A failed write already causes the transport to close; the additional barrier prevents inbound processing during an unresolved write.

**Implementation scope:** use a generation-scoped pending-persistence barrier shared by transport lifecycle readiness; preserve serialized auth writes and existing close-on-failure behavior. Tests must cover delayed success, rejection, overlapping writes, and stale-generation completion.

## 7. Acceptance criteria

WP-02 cannot close until:
- exactly one API process can own the Master Bot transport;
- each OWN BOT transport has exactly one active lease owner;
- shutdown drains in-flight lifecycle operations before releasing ownership;
- auth-state integrity failures preserve ciphertext and require controlled recovery/re-pairing;
- pending/failed credential persistence cannot silently permit unsafe inbound processing under the approved rule;
- Master Bot and OWN BOT reject all unavailable/stale/old-generation inbound events without side effects;
- lifecycle tests pass on the current branch;
- controlled live WhatsApp verification is either explicitly authorized and completed, or clearly recorded as an OWNER-deferred item without claiming runtime success.

**Current disposition:** OWNER approved WP02-D01 and WP02-D02 on 2026-12-31. Initial source changes and focused unit tests are committed on the working branch: namespaced advisory leases; Master Bot lease acquisition/release and lock-loss handling; credential-persistence READY barrier for both Master Bot and OWN BOT; OWN BOT lifecycle queue drain before lease release. The current HEAD has no verified CI run yet, and the newly added/changed tests have not been executed in this environment. Multi-process runtime contention, shutdown race behavior, and live Baileys behavior remain OPEN / UNVERIFIED. No live WhatsApp test or production operation has been performed.


---

## 8. Current-HEAD status reconciliation — 2027-01-01

This section supersedes the older status statement that current HEAD had no verified CI run and that the committed lifecycle changes had not been tested.

**Implementation status: IMPLEMENTED in source.** At HEAD `73873a484c3627ec6ab007a0ce466ccd66d5cc69`, source includes PostgreSQL advisory lease ownership paths, socket generation and READY/freshness guards, credential-persistence READY barriers, encrypted serialized auth-state writes, lease-loss handling, and OWN BOT lifecycle queue drain/shutdown handling. The associated tests are present in the branch.

**Verification status: CI-CONFIRMED.** Exact-HEAD GitHub Actions runs [53016900997](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016900997) and [53016908407](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016908407) completed successfully, including automated tests, type-checking, lint, formatting, and builds.

**Remaining OPEN runtime evidence:**
1. Deterministic two-process contention and lease-loss verification for Master Bot and OWN BOT.
2. Database/lease connectivity loss while an active Baileys socket exists.
3. Additional deterministic race coverage for shutdown versus reconnect, pairing, revoke, and queued lifecycle operations.
4. Live Baileys verification on a dedicated non-production account, only if separately authorized.

Do not describe the implemented lease, credential barrier, or shutdown-drain code as missing. Keep source implementation, automated CI verification, and live/multi-process runtime verification as separate statuses. No live WhatsApp account or production environment was accessed by this audit.
