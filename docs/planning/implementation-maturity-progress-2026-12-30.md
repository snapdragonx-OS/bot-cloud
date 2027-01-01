> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This document contains earlier branch/commit findings and is retained for history, design rationale, and its specifically scoped evidence. Its original implementation-status and pending-CI statements are not authoritative for the current branch. Reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status. Implemented work must not be reopened; only the explicitly listed verification, external, or OWNER gates remain open.

# BOT CLOUD — Implementation Maturity Progress

**Date:** 2026-12-30  
**Branch:** `foundation/implementation-maturity-2026-12-30`  
**Parent:** `docs/owner-decision-reconciliation-2026-12-30`  
**Recorded branch HEAD at this update:** `bbab50710bc649f453603aff94535717be196c4b`  
**Purpose:** Record concrete implementation corrections made against settled OWNER decisions. This is not a Foundation Readiness Gate acceptance.

## 1. Completed code correction

### OWN BOT canonical identity versus verified WhatsApp phone number

**Decision coverage:** OD-019, OD-021, PD-020.

**Defect observed at source:** the OWN BOT runtime derived the phone number used for ownership/number uniqueness from the local part of the canonical provider identity (`identity.value.split('@')[0]`). That is invalid when Baileys exposes a LID identity: a LID is not a phone number. The transport already received Baileys' separate `socket.user.phoneNumber` value but the OWN BOT session adapter discarded it.

**Correction made:**
- Propagate Baileys' separately exposed verified phone number from the transport callback through `BaileysBotSessionAdapter` to `OwnedBotRuntimeService`.
- Preserve the canonical JID/LID provider identity separately from the verified E.164 phone number.
- Use a JID-derived phone only as a fallback when the identity itself is a phone JID; never infer a phone number from a LID.
- Fail closed if an OWN BOT connection opens without a valid verified E.164 phone number. Do not create an invalid phone-number mapping or mark the bot connected.
- Add tests for LID plus separately verified phone, LID without a verified phone, and Baileys transport propagation.

**Files changed:**
- `apps/api/src/whatsapp/transport/baileys-session.adapter.ts`
- `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts`
- `apps/api/src/whatsapp/runtime/owned-bot-runtime.service.ts`
- `apps/api/src/whatsapp/runtime/owned-bot-runtime.spec.ts`
- `apps/api/src/whatsapp/transport/baileys.transport.spec.ts`

## 2. Completed code correction — Group Bot silent behavior and diagnostics

**Decision coverage:** OD-023.

**Defects observed at source:**
- Authorized Group Bot commands sent routine success confirmations into the group.
- Unauthorized commands sent denial messages into the group.
- Group metadata-provider failures were converted into authorization-denial errors, causing infrastructure failures to be silently swallowed instead of reaching the operational logger.

**Corrections made:**
- Remove user-facing success and authorization-denial replies from Group Bot command execution.
- Keep authorization denials silent in the group and prevent the protected operation from running, while propagating the denial to sanitized internal diagnostics.
- Preserve metadata-provider/transport failures as operational errors with their original cause, so the inbound runtime can record actionable diagnostics without replying to the group.
- Add API-level tests for authorized silent execution, unauthorized silent rejection, operational-error propagation, and no group reply.
- Implement the Group Bot private-menu actions: explain the existing `.gc close` / `.gc open` commands and provide working back navigation instead of leaving inert menu rows.
- Update server-core authorization tests to distinguish metadata outages from normal authorization denials.

**Files changed:**
- `apps/api/src/whatsapp/group/group.service.ts`
- `apps/api/src/whatsapp/group/group.service.spec.ts`
- `apps/api/src/whatsapp/onboarding/onboarding.service.ts`
- `apps/api/src/whatsapp/onboarding/phase5-completion.spec.ts`
- `packages/server-core/src/group-authorization.ts`
- `packages/server-core/src/group-authorization.spec.ts`

## 3. Completed code correction — preserve encrypted auth state on key failure

**Decision coverage:** OD-007.

**Defect observed at source:** Master Bot legacy-session migration checked for a local plaintext session before validating an existing encrypted database record. A configured but incorrect/corrupt key could therefore allow the legacy migration path to overwrite encrypted auth state without first proving that the existing ciphertext was decryptable.

**Correction made:**
- Validate any existing encrypted Master Bot record before considering legacy migration.
- If key ID/version validation or decryption fails, abort startup/migration before writing over the existing encrypted record or deleting legacy files.
- Preserve the existing behavior that a successfully validated encrypted record may be replaced by a newly paired local legacy session.
- Add a regression test that simulates a key-version mismatch and verifies both encrypted record preservation and legacy-file preservation.
- Require `BOT_AUTH_ENCRYPTION_KEY` in every runtime environment, including test and worker environments; remove the test-runtime random-key fallback. This preserves the OWNER-selected shared key policy and fails closed when the key is absent or invalid.
- Master Bot reconnect now reloads the last durable encrypted auth state instead of reusing potentially unsaved in-memory credentials. Transient database failures retry; a typed auth-integrity failure stops automatic retries and preserves ciphertext.
- Update the environment template and configuration tests so no runtime silently generates or replaces the key.

**Files changed:**
- `apps/api/src/whatsapp/auth/baileys-auth-state.ts`
- `apps/api/src/whatsapp/auth/baileys-auth-state.spec.ts`
- `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts`
- `apps/api/src/whatsapp/transport/baileys.transport.ts`
- `packages/config/src/index.ts`
- `packages/config/src/index.spec.ts`
- `apps/api/src/ai/ai-runtime.service.spec.ts`
- `.env.example`

## 4. Completed code correction — Private Bot operation-state responses

**Decision coverage:** OD-023.

**Defects observed at source:** Private Bot image-tool execution began without a PROCESSING response. Failures were sent to the user using raw internal exception text and then swallowed, preventing the inbound runtime's operational logger from receiving the failure.

**Corrections made:**
- Send a localized PROCESSING response before media download/processing begins.
- Deliver successful output through the existing result path.
- Replace raw exception details with the approved user-facing ERROR response.
- Rethrow the original failure after the user-facing response so the inbound runtime can record internal diagnostics.
- Add tests for PROCESSING-before-success and safe ERROR response with diagnostic propagation.

**Files changed:**
- `apps/api/src/whatsapp/private/private.service.ts`
- `apps/api/src/whatsapp/private/private.service.spec.ts`
- `apps/api/src/whatsapp/onboarding/onboarding.service.ts`

## 5. Completed code correction — Private Bot invalid-input handling

**Decision coverage:** OD-001, OD-002, OD-023.

**Defect observed at source:** malformed prompts, unsupported image MIME types, oversized images, and incomplete collage input were treated as server/service errors. This destroyed the active interaction session and could send the wrong ERROR response for an input the user could simply correct.

**Corrections made:**
- Validate prompt length, image MIME type, reported image size, and collage minimum image count before starting the operation.
- Return a clear input-validation response and preserve the active Private Bot session so the user can correct the input.
- Validate the downloaded image size before adding it to the processing session.
- Localize collage continuation controls and cancel response.
- Keep genuine processor/service failures on the OD-023 ERROR path and propagate the original exception for internal diagnostics.

**Files changed:**
- `apps/api/src/whatsapp/private/private.service.ts`
- `apps/api/src/whatsapp/private/private.service.spec.ts`

## 6. Completed code correction — OWN BOT transient reconnect retry exhaustion

**Decision coverage:** OD-020.

**Defect observed at source:** after three reconnect attempts, the runtime called `handleAuthFailure`, converting a transient reconnect-attempt exhaustion into an authentication-failed session and stopping automatic reconnect attempts. This could strand a logically CONNECTED OWN BOT after a temporary transport interruption.

**Correction made:**
- Keep the existing bounded three-attempt reconnect burst.
- When a burst is exhausted, preserve the logical CONNECTED bot record and encrypted auth state.
- Schedule another reconnect burst after 30 seconds instead of converting transient transport failure into AUTH_FAILED.
- Clear scheduled retries after successful reconnection, terminal provider auth failure, lifecycle cleanup/revocation, and runtime shutdown.
- Add a regression test verifying that retry-burst exhaustion does not mark the session AUTH_FAILED and that a later reconnect burst starts.

**Files changed:**
- `apps/api/src/whatsapp/runtime/owned-bot-runtime.service.ts`
- `apps/api/src/whatsapp/runtime/owned-bot-runtime.spec.ts`

## 7. Completed code correction — OWN BOT lifecycle and pairing delivery diagnostics

**Decision coverage:** OD-005, OD-012.

**Defects observed at source:**
- Asynchronous OWN BOT connection lifecycle callback failures were swallowed by the transport adapter without reaching the Nest application logger.
- Pairing QR and pairing-code delivery callbacks were invoked without rejection handling, allowing outbound delivery failures to become unhandled promise rejections.

**Corrections made:**
- Forward asynchronous connection lifecycle callback failures from Baileys transport through the session adapter with the owning bot ID.
- Record sanitized operational failure details for connection lifecycle, pairing QR delivery, pairing-code delivery, inbound processing, reconnect failures, and credential persistence failures through the existing application logger. Full phone/JID/LID values and common secret forms are redacted; original error causes are retained where available.
- On credential persistence failure, synchronously revoke inbound READY eligibility, close the affected Baileys socket, and allow the normal reconnect lifecycle to recover only after durable auth storage is available.
- Preserve the original persistence error cause in sanitized diagnostics.
- Do not retry failed pairing material delivery automatically; preserve OD-005's no-automatic-retry rule.
- Add transport regression tests confirming a failed outbound send is attempted exactly once and asynchronous lifecycle callback failures reach diagnostics with their original error.

**Files changed:**
- `apps/api/src/whatsapp/transport/baileys-session.adapter.ts`
- `apps/api/src/whatsapp/transport/baileys-session.adapter.spec.ts`
- `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts`
- `apps/api/src/whatsapp/transport/baileys.transport.ts`
- `apps/api/src/whatsapp/transport/baileys.transport.spec.ts`

## 8. Completed code correction — OWN BOT auth integrity classification and QR recovery

**Decision coverage:** OD-007, OD-020.

**Defects observed at source:**
- Reconnect exhaustion treated all failures identically, so a transient transport failure and a persistent encrypted-auth integrity failure could not be handled differently.
- OWN BOT manual recovery checked Baileys `creds.registered` as proof of pairing. Baileys QR-linked devices can legitimately have `registered=false`; the persisted linked-device identity `creds.me` is the appropriate signal.

**Corrections made:**
- Introduce a typed `AuthStateIntegrityError` for encrypted-record key-version/key-ID mismatch, malformed envelope, and decryption/integrity failures.
- Preserve fail-closed behavior and encrypted ciphertext on integrity failure; do not schedule futile reconnect loops for a known-corrupt or wrong-key record.
- Continue scheduled reconnect bursts for transient transport failures without changing the logical bot record or deleting encrypted auth state.
- Allow QR-linked session recovery when `creds.me.id` exists, regardless of the `registered` boolean. Recovery is idempotent for already active sessions, cancels any pending reconnect timer before a manual attempt, and schedules another automatic retry after a transient manual recovery failure. Malformed credentials are classified as integrity failures and do not enter retry loops.
- Show the recovery action only when the session is `RECOVERY_REQUIRED` or `NOT_RUNNING`; do not offer a redundant recovery action while the session is connected or reconnecting.
- Add regression coverage for QR-linked recovery, encrypted-auth integrity classification, real transient transport-start failures across a bounded reconnect burst, and recovery-menu eligibility. The user-facing status maps transient STARTING/DISCONNECTED states to RECONNECTING.

**Files changed:**
- `apps/api/src/whatsapp/auth/bot-auth-store.ts`
- `apps/api/src/whatsapp/auth/bot-auth-store.spec.ts`
- `apps/api/src/whatsapp/runtime/owned-bot-runtime.service.ts`
- `apps/api/src/whatsapp/runtime/owned-bot-runtime.spec.ts`

**Additional OD-019 correction — fail-closed revocation on socket-close failure:**
- Keep the transport registered until `close()` succeeds; a failed close retains the handle for a later retry.
- Keep adapter generation and session/pairing state until disposal succeeds.
- Abort permanent database deletion when transport disposal fails; the runtime reports revocation failure and the user can retry. No success is reported while a transport remains.
- Shutdown attempts every transport close and aggregates failures instead of stopping at the first socket error.

**Additional files changed:**
- `apps/api/src/whatsapp/transport/bot-transport-registry.ts`
- `apps/api/src/whatsapp/transport/bot-transport-registry.spec.ts`
- `apps/api/src/whatsapp/transport/baileys-session.adapter.ts`
- `packages/server-core/src/owned-bot-session-manager.ts`
- `packages/server-core/src/owned-bot-session-manager.spec.ts`

Additional verification hardening: completed the Baileys transport test doubles with the full transport interface and removed a duplicate fixture property that would obstruct TypeScript verification.

## 9. Completed code correction — inbound no-replay after accepted processing failure

**Decision coverage:** OD-018 / ADR-025.

**Defect observed at source:** the in-memory inbound pipeline only remembered a message ID after successful dispatch. If dispatch failed, the same provider message ID could be processed again if Baileys redelivered it within the same active runtime.

**Corrections made:**
- Once an inbound event passes the runtime readiness/freshness gates and enters processing, remember its message ID whether dispatch succeeds or fails.
- Keep duplicate suppression bounded and in-memory only; validate the configured capacity and evict the oldest ID when full. Use collision-safe composite keys. No PostgreSQL receipt or BullMQ job was introduced.
- Apply the same bounded in-memory duplicate suppression to Group Bot commands, which bypass the private-message pipeline.
- Add tests proving duplicate group commands and failed group command executions are not replayed.

**Files changed:**
- `packages/server-core/src/whatsapp-inbound-pipeline.ts`
- `packages/server-core/src/whatsapp-inbound-pipeline.spec.ts`
- `apps/api/src/whatsapp/onboarding/onboarding.service.ts`
- `apps/api/src/whatsapp/onboarding/group-inbound-deduplication.spec.ts`
- `apps/api/src/whatsapp/onboarding/phase5-completion.spec.ts`

## 10. Additional worker diagnostics correction

Worker failure logs now include a sanitized job name, registration state, retry category, and error type without logging job payloads or raw error messages. A regression test verifies that sensitive job data is excluded.

**Files changed:**
- `apps/worker/src/registered-job-processor.ts`
- `apps/worker/src/registered-job-processor.spec.ts`

## 11. Partial OD-016 implementation — permanent account deletion cascade

**Code implemented:**
- Add a permanent user-account deletion repository method.
- The method relies on existing database foreign-key cascades for user identities, OWN BOT identity/connection, encrypted auth state, and group configuration.
- Add a PostgreSQL integration test that creates the dependent records, deletes the user account, and asserts that all dependent rows are gone.

**Files changed:**
- `packages/database/src/repositories/user-account.repository.ts`
- `packages/database/src/database.integration.spec.ts`

**Still not complete:** the authorized user-facing deletion flow and runtime orchestration are not implemented. The caller must successfully stop/revoke an active OWN BOT before invoking the repository delete method. No claim of end-to-end account deletion readiness is made.

## 12. Verification status

| Evidence | Status |
|---|---|
| Source-level correction | CODE-OBSERVED on this branch |
| Regression tests added | CODE-OBSERVED on this branch |
| GitHub Actions — current implementation | CI-VERIFIED: PR #13, run [52723717975](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52723717975), tested SHA `2816ff68a3814ae8502be741e84fb4cfa7cfd22f`. |
| Test execution | 38 test files and 229 tests passed, including PostgreSQL integration tests. |
| Build and static checks | Shared-package build, package/app type-check, lint, formatting, app build, and BullMQ PostgreSQL verification all passed. |
| Controlled Baileys/WhatsApp LID integration | NOT VERIFIED; requires the authorized non-production account and runtime. |

CI evidence applies to the exact tested SHA above. Any later commit must be re-verified before claiming the branch HEAD is CI-VERIFIED.

## 13. Work deliberately held

The following must not be filled in by assumption. They remain engineering verification or require missing technical facts:
- Alibaba capability-specific model/endpoint/region selection and live provider contract: provider direction is already approved, but the exact service availability and data-processing implications must be verified before choosing a concrete model/endpoint.
- Hostless resource sizing, secret injection and log-retention enforcement: platform configuration/evidence is not available from repository source alone.
- Application-log and security-event retention: implementation must follow the actual configured log sink and storage behavior; do not invent a new database log store.
- Application-log and security-event retention: OD-022 durations are approved, but cleanup must be verified against the actual configured log sink/storage; do not invent a new database log store.
- Consent/rate-limit/suppression/risk-scoring controls: implement only against a precise approved interaction and data contract; do not invent message retention or user-facing flows.
- Manual auth-key rotation runbook: OD-007 policy is implemented as manual-only and the key is now mandatory in every environment, but the exact operator sequence for user notification, linked-device revocation, preserving old ciphertext, provisioning the replacement key, and fresh pairing must be formalized before any rotation.
- Cross-process OWN BOT session ownership: the current lifecycle serialization is process-local. Multi-instance coordination must not be improvised; deployment topology and single-owner enforcement need evidence against the actual Hostless deployment model.

These are not Owner policy questions where the relevant policy is already settled. They are held because implementation details or environment evidence are not sufficiently grounded.

## 14. Next verification sequence

1. Complete full CI on the final branch HEAD, including the new OD-003/OD-005 tests and PostgreSQL retention boundary.
2. OWNER pulls this branch and performs the planned local verification against the authorized non-production environment.
3. A controlled live Baileys delivery/receipt check remains separate and must use the already-authorized non-production account.
4. Record exact commit SHA, command, result and sanitized evidence. Do not reuse test evidence from another branch or SHA.


## 15. Scope guard

No OWNER decision was changed. No production credentials, production database, real production WhatsApp account, or live destructive operation was used. No ambiguous data schema, billing, backup/PITR, inbound receipt/replay, or new user-facing product capability was introduced.

## 16. OD-003 implementation — content-free active interaction context

**Status:** Implemented in the current branch; automated verification included in the final CI run.

- Added `private_bot_sessions`, keyed by `(bot_id, user_account_id)`, storing only the selected local Image Tool and timestamps.
- Added `pending_own_bot_interactions`, keyed by the same sender-bot/USER scope, storing only `PAIRING_CODE` or `REVOKE_CONFIRM` and the target OWN BOT ID when applicable.
- Private Image Tools restore the selected tool after process restart and prompt for fresh input. In-progress prompts, images, and media bytes are intentionally not restored or persisted.
- Pairing-code input state and permanent-revocation confirmation state survive a new onboarding-service instance.
- There is no inactivity TTL. Explicit cancel, operation completion/failure, USER account deletion, and OWN BOT revocation remove the applicable state.
- USER account foreign-key cascades remove session metadata. OWN BOT revocation removes bot-scoped private session metadata.
- No WhatsApp message body, prompt, media bytes, provider event payload, transcript, or long-term conversation memory is stored.

**Verification coverage:** private-service restart test; pairing-code and revocation-confirmation restart tests; PostgreSQL session scoping and account-deletion cascade tests.

## 17. OD-005 implementation — outbound delivery receipt state

**Status:** Implemented in the current branch; automated verification included in the final CI run.

- Added `outbound_delivery_receipts` with local attempt ID, bot ID, optional USER account association, message type, provider message ID, status, bounded failure code/reason, and timestamps.
- All Baileys outbound methods (TEXT, BUTTONS, LIST, IMAGE, DOCUMENT) create an `UNKNOWN` receipt before invoking the provider send operation. If the initial receipt cannot be stored, the outbound send is not attempted.
- Provider status events map to `SERVER_ACK`, `DELIVERED`, `READ`, `PLAYED`, or `FAILED`. A resolved local send promise alone never marks a message delivered.
- Ambiguous send/transport exceptions remain `UNKNOWN`; explicit provider delivery errors become `FAILED`. Late provider receipts can update the database after an API process restart.
- Status transitions are monotonic; a later ambiguous exception cannot downgrade a provider-confirmed delivery/read state.
- Failure codes and sanitized failure details are available to operations logs and the receipt registry. No recipient identifier or message body is stored.
- No automatic retry, manual resend, or recovery action is implemented for `FAILED` or `UNKNOWN` attempts.
- USER account deletion cascades receipts linked to that account. OWN BOT revocation immediately removes that bot's receipts.

**Verification coverage:** transport tests for receipt-before-send, provider acknowledgement, late receipt, ambiguous failure, and single send attempt; PostgreSQL tests for metadata minimization, monotonic status, account-deletion cascade; Worker integration test for the seven-day boundary.

## 18. OD-022 receipt retention implementation

- Added the seven-day outbound receipt cleanup to the existing hourly metadata retention job.
- The cleanup uses the first provider outcome timestamp; if the outcome remains `UNKNOWN`, it uses local send-attempt resolution time. It deletes records older than seven days.
- OWN BOT revocation and USER account deletion take precedence over the ordinary TTL.
- Completed BullMQ (24 hours) and failed BullMQ (7 days) retention behavior remains unchanged.
- Application-log and security-event retention still require verification against the actual Hostless/log-sink configuration; no speculative database log store was added.
