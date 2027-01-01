> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This document contains earlier branch/commit findings and is retained for history, design rationale, and its specifically scoped evidence. Its original implementation-status and pending-CI statements are not authoritative for the current branch. Reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status. Implemented work must not be reopened; only the explicitly listed verification, external, or OWNER gates remain open.

# Data Inventory and Retention Proposal

**Document ID:** DATA-INVENTORY-001  
**Status:** DRAFT — engineering inventory; OD-022 operational retention schedule OWNER-approved (amended 2026-12-31)  
**Version:** 0.1  
**Last updated:** 2026-12-28  
**Decision authority:** OWNER  
**Related:** OD-008, OD-010, OD-016, OD-024; ADR-012, ADR-022, ADR-026; G0-13, G0-14, G2-14; DATA-001, DATA-002

## 1. Purpose and decision boundary

This document records the data currently represented by the Phase 1 database schema and the additional metadata categories described by the approved architecture. It identifies purpose, source, sensitivity, access, dependencies, deletion behavior, and the applicable approved retention rule or remaining category-specific question for each category.

This is an inventory and proposal, not authorization to collect additional data. OD-022 approves the operational retention schedule (including application/security logs, BullMQ jobs, and failed/unknown outbound receipts); OD-024 approves success deletion and bounded hourly receipt cleanup. Any category not covered by those decisions must remain explicitly unresolved rather than inheriting an invented duration.

The inventory is based on the Drizzle schema under `packages/database/src/schema/`, active migrations, queue job schemas, provider integrations, and the OWNER Decision Register. Source implementation and configured CI are reconciled in the current backlog; physical non-production database reconciliation and deployment evidence remain separate pre-production checks.

## 2. Rules that apply to every data category

1. **No durable message content.** Do not persist inbound or outbound message bodies, media, transcripts, prompts/responses, complete provider event objects, or persistent conversation history in PostgreSQL, BullMQ, logs, traces, or error reports.
2. **Purpose limitation.** Store a field only where an approved runtime or security requirement needs it. A convenient field is not sufficient justification.
3. **Minimum access.** Restrict identity and connection data to the API/runtime paths that need it. Restrict encrypted WhatsApp auth state to the WhatsApp runtime and tightly controlled operational access.
4. **Use approved retention only.** Apply OD-022 and OD-024 exactly where they cover a category. Do not invent a retention duration for any category not covered by an approved decision.
5. **Dependency-aware deletion.** Deletion must account for foreign keys, active sessions, security investigations, and legal obligations. Do not preserve unrelated personal data merely because a dependent record exists.
6. **Inbound message receipt exclusion.** Under ADR-025, do not persist inbound message IDs/receipts or retain them for cross-restart deduplication. Messages received while unavailable are ignored, never replayed, and require no inbound receipt retention schedule.
7. **Permanent account deletion.** OD-016 requires immediate permanent deletion rather than Trash/Archive. A dependency may require a controlled deletion sequence, but it is not permission to retain the account indefinitely.
8. **Backup is excluded for the current phase.** OD-009 does not authorize backup/PITR and accepts permanent loss of prior database contents after catastrophic database loss. The recovery path is fresh database bootstrap and user re-registration/reconnection. Do not track backup/PITR as an unresolved decision.
9. **Content-free diagnostics.** Logs and errors may contain only the minimum operational fields needed to diagnose failures. Never log secrets, auth state, message content, full provider events, or connection strings.
10. **Shared encryption key.** OD-007 selects one auth-state encryption key across environments. Access must be restricted and its wider compromise blast radius documented; this inventory does not redefine key scope or rotation policy.

## 3. Current persisted schema inventory

The following fields are present in the current Drizzle schema. Sensitivity levels are internal handling classifications for engineering purposes, not a claim of legal classification.

| Table / field | Purpose and source | Sensitivity | Access boundary | Dependency and deletion behavior | Retention proposal |
|---|---|---|---|---|---|
| `user_accounts.id` | Stable internal account identifier; generated by account enrollment. | Internal identifier | API and repositories; OWNER-only administrative paths where required. | Referenced by identity and USER-owned configuration records. Delete through an account lifecycle operation that handles dependencies. | Retain while the account is active and required records depend on it; post-deletion cleanup timing requires OWNER approval. |
| `user_accounts.role` | Enforces OWNER/USER authorization; assigned by trusted enrollment/configuration logic. | Security-critical | Authorization layer only; never trust a client-supplied role. | Required to evaluate access; remove with account unless a narrowly scoped security record is separately justified. | Active-account lifetime; post-deletion handling requires OWNER approval. |
| `user_accounts.locale` | Stores selected supported locale (`id` or `en`) for localized interaction. | Low | API routing/onboarding layer. | No independent dependency; remove with account. | Active-account lifetime; post-deletion handling requires OWNER approval. |
| `user_accounts.enrolled_at` | Records when automatic enrollment completed. | Operational metadata | API and authorized support path. | Useful for account lifecycle and support; remove or minimize on account deletion. | Operational need only; duration requires OWNER approval. |
| `user_accounts.created_at`, `updated_at` | Account creation and last update timestamps. | Operational metadata | API/repositories; restricted support access. | Used for lifecycle and troubleshooting; timestamps should not become activity tracking beyond this purpose. | Operational need only; duration requires OWNER approval. |
| `user_identities.id` | Internal identity-row identifier. | Internal identifier | API identity resolution and repositories. | Child of `user_accounts`; current FK cascades on account deletion. | Same lifecycle as owning account, subject to approved security exceptions. |
| `user_identities.user_account_id` | Links provider identity to the internal account. | Personal-linkage metadata | API identity resolver and scoped repositories. | FK cascades on account deletion. | Same lifecycle as owning account. |
| `user_identities.provider` | Identifies identity transport/provider (currently Baileys). | Operational metadata | Identity resolver. | Needed to interpret identity uniqueness; remove with identity. | Same lifecycle as identity row. |
| `user_identities.kind` | Distinguishes JID from LID identity. | Personal-linkage metadata | Identity resolver. | Needed for correct identity matching; remove with identity. | Same lifecycle as identity row. |
| `user_identities.value` | Exact provider identity value used for lookup and uniqueness. | Personal data / high sensitivity | Identity resolver only; redact from ordinary logs and errors. | Required for inbound sender resolution; current uniqueness is provider + kind + value. Delete with account/identity unless a separately approved legal/security hold applies. | Active account and operational need; post-deletion period requires OWNER approval. |
| `user_identities.created_at` | Identity registration timestamp. | Operational metadata | Identity resolver and restricted support. | Remove with identity. | Same lifecycle as identity row. |
| `owned_bot_connections.id` | Internal connection identifier. | Internal identifier | API connection lifecycle and repositories. | Parent identifier for connection-related state; remove through disconnect/deletion lifecycle. | Retain while the OWN BOT remains provisioned; delete with REVOKED. |
| `owned_bot_connections.user_account_id` | Associates an OWN BOT connection with its USER. | Personal-linkage metadata | API authorization and owner-scoped repositories. | Required for ownership enforcement; remove when the connection/account is deleted. | Active connection lifecycle; post-deletion period requires OWNER approval. |
| `owned_bot_connections.phone_number` | Requested/verified number for pairing and active-number uniqueness. | Personal data / high sensitivity | Pairing and connection lifecycle only; redact from logs. | Needed while pairing/connected and for preventing duplicate active assignment. Clear or delete when no longer operationally required; exact cleanup point requires OWNER approval. |
| `owned_bot_connections.status` | Pairing/connected/disconnected state. | Operational metadata | API connection lifecycle. | Needed to prevent invalid transitions and active conflicts. | Retain while the OWN BOT remains provisioned; there is no user-facing DISCONNECTED lifecycle or disconnect action. Delete with REVOKED. |
| `owned_bot_connections.lifecycle_version` | Monotonic lifecycle version for concurrency/stale-operation protection. | Operational metadata | API lifecycle service. | Relevant only while the connection record is active or a concurrent operation may still reference it. | Same lifecycle as connection; post-disconnect cleanup requires OWNER approval. |
| `owned_bot_connections.provider_identity_provider`, `provider_identity_kind`, `provider_identity_value` | Stores the verified provider identity associated with the paired connection. | Personal data / high sensitivity | Pairing and connection lifecycle only. | Needed to confirm the connected identity and avoid identity crossover; remove with connection or account. | Retain while the OWN BOT remains provisioned; delete with REVOKED. |
| `owned_bot_connections.created_at`, `updated_at`, `disconnected_at` | Connection lifecycle timestamps. | Operational metadata | API lifecycle and restricted support. | Used for lifecycle and diagnosis; avoid turning them into indefinite user activity history. | Retain while the OWN BOT remains provisioned; delete with REVOKED. |
| `group_configs.id` | Internal group-configuration identifier. | Internal identifier | API group routing and repositories. | Child/configuration data for a bot; delete when the owning configuration is removed. | Active configuration lifetime; post-removal cleanup requires OWNER approval. |
| `group_configs.bot_id` | Associates group settings with a bot. | Internal linkage metadata | API group routing and owner-scoped repositories. | Required to load settings for the correct bot; delete with the configuration. | Active configuration lifetime. |
| `group_configs.group_jid` | Identifies the WhatsApp group targeted by a configuration. | Personal-linkage metadata | Group routing only; redact from ordinary logs. | Required to match group events to configuration; delete when the configuration is removed or group is no longer configured. | Active configuration lifetime; post-removal cleanup requires OWNER approval. |
| `group_configs.enabled` | Enables/disables the group configuration. | Operational metadata | API group routing and configuration controls. | No independent dependency; delete with configuration. | Active configuration lifetime. |
| `group_configs.settings` | JSON configuration for group behavior. Current type is an unrestricted `Record<string, unknown>`. | Potentially high; contents not constrained | API configuration layer only. Must not contain message content, secrets, credentials, arbitrary provider payloads, or unapproved personal data. | Must be validated against an explicit allowlist before use. Delete with configuration. | Active configuration lifetime. Before production, define field-level schema and reject unknown/sensitive keys; cleanup requires OWNER approval. |
| `group_configs.created_at`, `updated_at` | Configuration creation/update timestamps. | Operational metadata | API configuration layer and restricted support. | Remove with configuration; do not retain as an indefinite activity timeline. | Active configuration lifetime; post-removal cleanup requires OWNER approval. |
| `bot_auth_states.bot_id` | Associates encrypted auth state with a bot connection. | Security-critical linkage | WhatsApp runtime only. | Required to load the correct session; delete on explicit disconnect/account deletion after the runtime has safely closed the session. | While the connection is active. Post-disconnect cleanup timing and any legal/security exception require OWNER approval. |
| `bot_auth_states.encrypted_creds` | AES-256-GCM encrypted Baileys credential envelope. | Highly sensitive secret material (encrypted) | WhatsApp runtime only; narrowly restricted operational access. Never expose through APIs, logs, traces, or support exports. | Required to resume an active linked-device session. Delete on explicit disconnect/account deletion after safe shutdown. | Retain while the OWN BOT remains provisioned and not REVOKED; preserve across server restarts. Delete with REVOKED. |
| `bot_auth_states.encrypted_keys` | AES-256-GCM encrypted Baileys key material envelope. | Highly sensitive secret material (encrypted) | WhatsApp runtime only; same controls as encrypted credentials. | Required for active session cryptographic state. Delete on explicit disconnect/account deletion after safe shutdown. | Active session only, subject to OWNER-approved cleanup timing. |
| `bot_auth_states.key_version` | Selects the encryption envelope/key version used to decrypt the stored state. | Security metadata | WhatsApp runtime and restricted security operations. | Needed only while the encrypted envelope exists. Delete with the auth-state row. | Same lifecycle as encrypted auth state. |
| `bot_auth_states.created_at`, `updated_at` | Auth-state row creation/update timestamps. | Security/operational metadata | WhatsApp runtime and restricted support. | Needed for session-state lifecycle and diagnosis; avoid indefinite history. | Same lifecycle as encrypted auth state; post-deletion handling requires OWNER approval. |

### Schema observations requiring follow-up

- `group_configs.settings` currently accepts an unrestricted JSON object. Before production, replace this with a strict, versioned schema and explicit key allowlist; otherwise field-level inventory and content-exclusion guarantees cannot be proven.
- The current schema now includes a metadata-only `outbound_delivery_receipts` table under OD-005/OD-022. It contains no message body or recipient identifier; direct-recipient receipts are optionally linked to `user_accounts` for deletion cascade. No inbound receipt table is authorized under OD-018 / ADR-025.
- `owned_bot_connections.user_account_id`, `group_configs.bot_id`, and `bot_auth_states.bot_id` should be checked against the intended foreign-key and cascade behavior in the physical migration. Do not assume a relationship is enforced just because the logical model describes it.
- The auth-state envelope is encrypted, but encryption does not make it non-sensitive. Access, key custody, log redaction, deletion, and restore safeguards remain mandatory.

## 4. Additional data categories in the approved architecture

These categories are architectural requirements or proposals, not confirmation that the current schema already stores them.

| Category | Minimum permitted content | Purpose | Sensitivity / access | Deletion dependency | Retention proposal |
|---|---|---|---|---|---|
| Outbound delivery receipt | Local attempt ID, bot ID, optional USER account ID, provider message ID if returned, message type, status (`UNKNOWN`, `SERVER_ACK`, `DELIVERED`, `READ`, `PLAYED`, `FAILED`), bounded failure code/reason, and timestamps. No recipient identifier or rendered message body. | Record provider-confirmed outcome and explain failures. | Operational metadata; API delivery path and restricted support. | No automatic retry, manual resend, or recovery action. OWN BOT revocation and USER account deletion remove associated records. | Under OD-024 / ADR-026: delete provider-confirmed `SUCCESS` after confirmation; retain `FAILED` and `UNKNOWN` for a maximum of seven days. Hourly cleanup deletes at most 1,000 eligible receipt rows per execution. Source implementation and PostgreSQL integration coverage exist on the current WP-03 branch; the configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`; interruption/overlap failure-path verification remains separately open. |
| BullMQ job metadata | Allowlisted job type, internal IDs, bounded status/attempt metadata, due time, and approved scalar fields. No message content, auth state, arbitrary nested payload, or provider event. | Execute approved durable background work. | Operational metadata; worker and restricted operations. | Completed jobs: 24 hours from completion. Failed jobs: 7 days from terminal failure. Cleanup must not remove active work; inbound messages and message-dependent work are prohibited from BullMQ under OD-018. |
| Application logs | Timestamp, severity, service, request/correlation ID, stable error code, sanitized operational context. | Diagnose operational failures. | May become personal data if identifiers are included; restricted operator access. | No separate app-side log store is identified or authorized; logs are accessed through Hostless Logs. Verify actual project membership/access controls. | OD-022 (as amended by OWNER on 2026-12-31) aligns application-log retention with Hostless's documented 14-day platform history, measured from the platform's event/log history window. Hostless is the OWNER-confirmed destination and collects app/Worker/Cron stdout/stderr. Actual project access controls and log emission/redaction remain subject to verification. Exclude secrets, message content, full JIDs/LIDs/phone numbers, auth state, connection strings, and raw provider errors. |
| Security events | Minimum event type, actor/account reference where necessary, target reference, outcome, timestamp, and reason code. | Detect/triage unauthorized access and suspicious activity. | Security-sensitive; restricted security/OWNER access. | No dedicated security-event table is authorized; approved events should be emitted as sanitized Hostless log events only after source/event coverage is verified. | OD-022 (as amended by OWNER on 2026-12-31) aligns security-event log retention with Hostless's documented 14-day platform history. Hostless log collection does not itself emit security events: event coverage, restricted access, and redaction remain subject to source and project verification. Security events must be deliberately emitted as sanitized log events; do not create a separate event store under this decision. Account deletion and applicable legal retention obligations or specifically documented lawful holds require a documented process; avoid storing message bodies as evidence. |
| Configuration/deployment secrets | Secret values only in approved deployment secret storage; repository contains placeholders only. | Runtime authentication and provider access. | Secret material; least-privilege deployment/runtime access. | Revoke/replace under an approved incident or rotation procedure; never place values in database metadata or logs. | Key rotation/revocation policy remains an open OWNER decision. |
| In-memory inbound content | Current message only while synchronously processing the event. | Execute the current approved operation. | Highly sensitive; API process memory only. | Release references after processing/abandonment; never persist, enqueue, log, trace, or copy to an ephemeral content store. | No durable retention. OD-003 active context persists only content-free session metadata; prompts, message bodies, and media remain unpersisted. |
| Temporary media/download artifacts | No category is currently approved for storage. If a future feature requires it, document source, location, encryption, access, cleanup trigger, and failure cleanup first. | Not applicable until a feature is approved. | Potentially highly sensitive. | Must be deleted after the approved operation and account/feature lifecycle. | No storage or retention period is approved. |

## 4A. Hostless deployment logging — platform evidence and policy boundary

**OWNER-REPORTED deployment target:** BOT CLOUD runs / is intended to run on Hostless. Hostless is therefore the identified deployment logging destination; this does not authorize an additional logging vendor or a new database-backed event store.

**PLATFORM-DOCUMENTED capabilities (documentation checked 2026-12-31):**
- Hostless collects output written by apps, workers, and cron jobs to standard output and standard error. Its Logs view supports time range, resource/process type, severity, and text filters. Hostless recommends one structured JSON event per line and warns against logging secrets or authorization headers. Source: [Hostless Application Logs](https://docs.hostless.cloud/app/logs).
- Hostless currently documents 14 days of logs, resource metrics, request analytics, and traces on every account plan. Source: [Hostless account plans](https://docs.hostless.cloud/billing/account-plans).

**OWNER disposition (2026-12-31):** OWNER approved aligning application-log and security-event retention with the deployed platform's documented 14-day history. OD-022 is amended accordingly; this is an explicit policy alignment, not a claim that Hostless provides a configurable seven-day TTL. Hostless's documented 14-day platform history is the selected retention boundary for these two log categories. Verify actual project access controls, emitted event coverage, structured logging, and redaction before operational closure.

**Implementation and verification requirements:**
1. API and Worker must emit structured, content-free events to stdout/stderr; no message bodies/media, prompts, credentials, authorization headers, auth state, connection strings, full JIDs/LIDs, or phone numbers.
2. Security events must be deliberately emitted by approved application paths; Hostless collection does not create security events automatically.
3. Verify actual Hostless project membership/access controls and any available retention configuration in the deployed project. Documentation alone does not prove project settings.
4. Test redaction and event coverage on a non-production deployment before claiming runtime verification.

This section records the platform capability and the unresolved retention mismatch. It does not create a new retention policy, authorize new data collection, or approve production deployment.

## 5. Deletion lifecycle proposal

The following sequence is a design proposal and must be tested against actual foreign keys and runtime ownership before implementation:

1. Authenticate the OWNER-authorized or USER-owned deletion request. A USER may delete only records within their own account boundary.
2. Stop accepting new work for the target bot/connection and prevent new session ownership.
3. Close the active Baileys socket/session safely. Do not leave a live runtime using state that is being deleted.
4. Delete encrypted auth-state material and associated session metadata after the runtime confirms it no longer needs them.
5. Delete dependent group configuration, identity rows, owned-bot connection rows, and the account record in a deterministic order consistent with enforced constraints.
6. Remove eligible provider receipts, delivery metadata, queue records, and security metadata according to their approved purpose and retention schedule. Do not delete evidence subject to a documented legal/security hold without the required authorization.
7. Confirm the deletion outcome without exposing the deleted personal data in logs or user-facing responses.
8. If backup is later enabled, apply the separately approved restore/deletion safeguards so deleted records are not silently reintroduced.

The exact ordering, transactional boundaries, active-job behavior, security-event exception, and failure recovery require implementation tests and OWNER approval. This sequence does not authorize a soft-delete state or indefinite tombstone unless the OWNER separately approves it.

## 6. Retention decision schedule for OWNER

The Owner-approved schedule under OD-022 uses lifecycle-driven deletion for account/bot data and bounded time-based cleanup for operational records:

| Data category | Approved basis / current implementation | Remaining verification or decision |
|---|---|---|
| Active account and identity | Retain while account is active and required for identity resolution. | Account deletion remains governed by OD-016; remove dependent identity data as part of permanent account deletion. |
| Provisioned OWN BOT connection and phone/identity metadata | Retain only while needed for safe lifecycle completion, conflict prevention, or approved support. | No separate disconnect retention: keep metadata while provisioned; remove all bot-scoped metadata with REVOKED. |
| Encrypted auth state | Retain only while the linked-device session is active. | Retain encrypted auth state across server restarts while provisioned; delete credentials and keys only on REVOKED (or account deletion as applicable). |
| Group configuration | Retain while configuration is enabled or intentionally disabled but still configured. | Define cleanup behavior for removed groups and deleted bots. |
| Outbound delivery receipts | SUCCESS: delete after confirmation; FAILED/UNKNOWN: maximum 7 days. | OD-024 / ADR-026 govern status-specific retention. The cutoff uses `COALESCE(outcome_at, attempted_at)`; no automatic retry or manual resend under OD-005. |
| Completed BullMQ jobs | 24 hours from completion. | OD-022 approves the duration; cleanup must not remove active work. |
| Failed BullMQ jobs | 7 days from terminal failure. | OD-022 approves the duration; metadata-only jobs, never inbound message work. |
| Application logs | 14 days, aligned with Hostless's documented platform log history. | Duration is OWNER-approved by the 2026-12-31 OD-022 amendment. Verify actual Hostless project settings, access controls, and content-free redaction. |
| Security events | 14 days, aligned with Hostless's documented platform log history for sanitized security-event log entries. | Duration is OWNER-approved by the 2026-12-31 OD-022 amendment. Source event construction/emission and API/Worker integrations exist; verify actual Hostless settings, event coverage, access controls, and redaction. Applicable legal obligations and documented lawful holds under OD-016 still apply. |
| Backups | Not authorized for the current phase under OD-009. | No backup/PITR or restore workflow is an active requirement. The approved recovery model is fresh-database bootstrap with accepted permanent loss and user re-registration/reconnection. Revisit only after a new OWNER decision. |

## 7. Required technical verification

Before G0-14 or G0-13 can close, collect evidence for:

- [ ] Physical schema and migration inventory matches this document.
- [ ] Every persisted column has a purpose, source, sensitivity, access boundary, and deletion dependency.
- [ ] Every JSON/JSONB field has a strict schema and rejects unknown keys and prohibited content.
- [ ] Foreign keys, cascades, uniqueness, and tenant ownership constraints match the documented lifecycle.
- [ ] Repository methods enforce account scope; negative tests cover cross-USER access.
- [ ] Auth-state ciphertext and encryption metadata never appear in API responses, logs, traces, test artifacts, or ordinary support output.
- [ ] Canary message bodies, media markers, prompts, and provider payloads are absent from database rows, BullMQ payloads, logs, traces, and errors.
- [ ] Completed/failed job cleanup does not remove active work or required idempotency records.
- [ ] Account and bot deletion tests cover active sockets, in-flight work, dependent configuration, and failure during cleanup.
- [ ] Restore/deletion behavior is tested only after backup/recovery is separately approved; no backup policy is implied here.
- [x] Outbound delivery receipt retention source implementation: SUCCESS deletion after confirmation; FAILED/UNKNOWN seven-day cutoff; hourly cleanup capped at 1,000 receipts per execution; PostgreSQL integration coverage includes a 1,005-row backlog across repeated passes.
- [ ] Verify cleanup under injected database interruption, success-status/delete partial failure, scheduler restart, and cross-instance overlap. Configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)).
- [ ] Verify Hostless project access controls, API/Worker stdout/stderr structured event coverage, and security-event emission/redaction.
- [x] OWNER disposition recorded: application logs and security-event logs align with Hostless's documented 14-day platform history; verify actual project settings and event coverage before operational closure.

## 8. Open decisions and ownership

| ID | Decision | Owner |
|---|---|---|
| DATA-RET-01 | Exact retention duration for account/identity and provisioned connection metadata. | OWNER (account-deletion details only; bot data is removed on REVOKED) |
| DATA-RET-02 | Event/idempotency receipt window. | CLOSED — not applicable under ADR-025; inbound receipts are not authorized. |
| DATA-RET-03 | Outbound receipt duration and handling of failed/`UNKNOWN` delivery. | CLOSED — 7-day metadata-only receipt retention; `UNKNOWN` remains unknown until provider confirmation; no automatic retry or manual resend under OD-005. |
| DATA-RET-04 | Completed/failed BullMQ job retention and cleanup schedule. | CLOSED by OD-022: completed 24 hours; failed 7 days. |
| DATA-RET-05 | Application log retention and access roles. | Duration CLOSED by amended OD-022 (14 days, Hostless-aligned); verify actual Hostless access controls and settings. |
| DATA-RET-06 | Security-event retention, legal hold criteria, and deletion authority. | Duration CLOSED by amended OD-022 (14 days, Hostless-aligned); applicable legal obligations and documented lawful holds remain under OD-016. Source event emission is implemented; verify actual settings/access controls and complete event coverage. |
| DATA-RET-07 | Auth-state deletion timing and key rotation/revocation policy. | Auth-state retained until REVOKED/account deletion; key rotation/revocation policy remains OWNER decision |
| DATA-RET-08 | Account deletion exceptions and dependency safeguards. | OWNER for any lawful exception. Backup/restore safeguards are not applicable to the current OD-009 no-backup/PITR phase. |
| DATA-RET-09 | Whether any future feature may store temporary media artifacts. | OWNER, per feature scope |

## 9. Approval record

- Engineering inventory: **DRAFT — prepared for review**.
- Security/privacy review: **PENDING**.
- OWNER retention schedule: **APPROVED — OD-022 (2026-12-29), amended by OWNER on 2026-12-31 for Hostless alignment.**
- Production retention implementation: **PARTIALLY IMPLEMENTED** — outbound receipt TTL is implemented and CI-tested. **OWNER-REPORTED:** Hostless is the deployment platform. **PLATFORM-DOCUMENTED:** Hostless collects app/Worker/Cron stdout/stderr and provides 14 days of log/metrics/traces history. Application-log/security-event emission, project access controls, and redaction remain NOT VERIFIED; the 14-day policy alignment is OWNER-approved, but operational controls still require verification. Approval does not authorize production rollout.
- Approved durations: application logs 14 days; security-event logs 14 days (Hostless-aligned); completed BullMQ jobs 24 hours; failed BullMQ jobs 7 days; outbound delivery receipts 7 days.

Approval of this inventory does not approve new product features, message-content storage, backup/recovery, automatic outbound retries, or a change to any existing Owner decision.


## 10. OD-020 lifecycle clarification

Under OD-020, OWN BOT has no user-facing `DISCONNECTED` lifecycle state or ordinary disconnect action. Temporary transport loss and server restart do not end the provisioned bot session. Encrypted WhatsApp authentication state remains stored internally and is restored after restart, without QR re-pairing, while the database and valid auth state remain available.

The same WhatsApp number must resolve to the existing canonical bot identity and records. Reconnect/restart must reconcile existing records idempotently rather than create duplicates or accumulate stale connection/auth rows.

`REVOKED` is the only terminal bot lifecycle action and deletes the canonical identity, ownership link, number mapping, connection metadata, encrypted credentials and keys, configurations, and all other bot-scoped state. This lifecycle rule does not change OD-009: loss of the database without backup/PITR still requires fresh registration and re-authentication.


## 11. OD-021 — same-number registration after REVOKED

A WhatsApp number whose previous OWN BOT was permanently revoked may be used again, but only as a new bot lifecycle:
- Require a fresh WhatsApp pairing/authentication flow.
- Allocate a new canonical bot identity and new bot-scoped records.
- Never restore or reuse the previous bot's identity, configuration, group settings, auth credentials/keys, runtime state, caches, or metadata.
- Ensure the old bot's runtime generation/session cannot affect the new bot, even when the phone number is identical.
- Current-number uniqueness applies to active/provisioned bot records; it must not become a permanent number blacklist after all old bot records have been deleted.

This is not a retention exception or a recovery mechanism. The old bot remains permanently deleted. No old bot data may be retained solely to make same-number re-registration possible.


## 12. OD-022 — Owner-approved operational retention schedule

| Category | Approved retention | Retention anchor |
|---|---:|---|
| Application Logs | 14 days | Hostless platform log history window |
| Security Events | 14 days | Hostless platform log history window |
| Completed BullMQ Jobs | 24 hours | Completion timestamp |
| Failed BullMQ Jobs | 7 days | Terminal failure timestamp |
| Outbound Delivery Receipts | SUCCESS: delete after confirmation; FAILED/UNKNOWN: maximum 7 days | Success confirmation or failure/unknown retention anchor |

A configured retention value of `0` means do not retain the record after the event/operation completes and immediate operational use ends. It does not suppress necessary live processing or diagnostics while the operation is active.

OD-018 / ADR-025 continues to prohibit durable inbound message IDs/receipts and inbound message payload persistence. The outbound receipt window above does not create an inbound receipt exception. BullMQ remains metadata-only and must not carry inbound messages or message-dependent deferred work.

OD-019 / OD-020 revocation takes precedence over normal retention: all OWN BOT-scoped data and runtime artifacts must be removed as part of permanent revocation, without waiting for the ordinary TTL. Account deletion and applicable legal obligations remain governed by OD-016. Any lawful hold must be specifically documented and narrowly scoped; no general indefinite retention exception is implied.

The schedule is **OWNER-APPROVED**, including the 2026-12-31 amendment aligning application logs and security-event logs with Hostless's documented 14-day platform history. Outbound receipt cleanup and its seven-day boundary are implemented in source with PostgreSQL integration coverage; the configured CI passed at the reference HEAD; interruption/overlap verification remains separately open. Application-log/security-event emission, project access controls, structured logging, and redaction remain engineering verification work.
