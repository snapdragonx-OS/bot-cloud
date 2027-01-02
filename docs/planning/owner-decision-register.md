# BOT CLOUD
## OWNER DECISION REGISTER

**Document Version:** 1.6  
**Project:** Bot Cloud  
**Document Status:** Owner Decisions Recorded  
**Decision Authority:** Project Owner  
**Purpose:** Source of truth for Owner decisions governing Bot Cloud engineering, product behavior, security, infrastructure, and operations.

---

## 1. Decision Summary

The register contains 24 Owner decisions (OD-001 through OD-024), in addition to the separately numbered Product Decisions (PD).
- All 24 OD decisions are recorded. Their policy status is authoritative; implementation and verification status must be tracked separately.
- No previously approved decision may be presented as pending merely because its implementation evidence remains incomplete.

**Governance rule:** A technical recommendation is not an Owner decision until explicitly approved. No approved policy may be changed without Owner approval.

## 2. Owner Decisions

### A. OWN BOT — Execution and Messaging

#### OD-001 — OWN BOT Execution Model
- **Owner decision:** A — Registered Tools Only.
- **Owner rationale:** Private Bot uses the Click First method.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - OWN BOT may use only registered and authorized tools.
  - Tools must have defined contracts and input validation.
  - Unregistered tools must not execute.
  - The system must not invent execution capabilities that do not exist.
  - The exact Click First interaction contract must follow the Private Bot specification; it is not inferred by this register.

#### OD-002 — Supported WhatsApp Message Types
- **Owner decision:** D — All message types technically supported.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Support message types that the integration can technically receive and handle.
  - Validate every message type and its content.
  - Unsupported or unprocessable messages must produce a clear outcome.
  - Technical support for receiving a message does not imply that every type can be processed by AI.

#### OD-003 — Conversation Context
- **Owner decision:** B — Context within the active session.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Conversation context is available within an active session.
  - Long-term memory is not authorized by this decision.
  - An active session remains active indefinitely until the OWNER or an authorized manual control explicitly deactivates or revokes it.
  - Inactivity, process restart, and temporary WhatsApp disconnection do not by themselves expire the logical session.
  - Reconnection must restore the active-session state without creating a second logical session.
  - Manual deactivation/revocation must take effect explicitly and prevent further use of that session.
  - This does not authorize long-term conversational memory or permanent message-body/transcript storage; context remains limited to the active session and the approved in-memory processing boundary.
  - The implementation must define and test how context is safely re-established after process restart without persisting prohibited message content.

### B. WORKER AND QUEUE

#### OD-004 — Worker Job Execution
- **Owner decision:** D — Registered Job Registry.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Workers process only registered jobs.
  - Each job must have a contract and input validation.
  - Jobs must have execution limits and explicit failure handling.
  - Idempotency must be considered to prevent duplicate processing.
  - Arbitrary or unregistered jobs must not execute.

#### OD-005 — Failed Outbound Message Delivery
- **Owner decision:** No automatic retry and no manual resend/recovery of failed or UNKNOWN outbound messages.
- **Additional Owner requirement:** Every delivery failure must produce clear operational information for diagnosis; this does not require a user-facing reply in Group Bot.
- **Status:** APPROVED — FINAL.
- **Implementation boundaries:**
  - Do not automatically retry failed outbound messages.
  - Do not provide or perform manual resend/recovery for failed or UNKNOWN outbound messages.
  - Record failures and make them visible to the relevant system or operator.
  - Explain the failure reason when it is available.
  - Never report a message as delivered without confirmation.
  - An UNKNOWN state is required when the delivery outcome cannot be established.
  - A failed or UNKNOWN outbound attempt ends without another delivery attempt.

### C. SECURITY AND WHATSAPP POLICY

#### OD-006 — Consent, Opt-out, and Anti-Spam
- **Owner decision:** D — Comprehensive protection.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Consent management.
  - Opt-out handling.
  - Rate limiting.
  - Suppression list.
  - Consent audit records.
  - Risk scoring.
  - Automated protection against suspicious activity.
  - Opt-out requests must not be bypassed by other workflows.

#### OD-007 — Encryption Key Strategy
- **Owner decision:** A — One encryption key across environments.
- **Failure handling decision:** APPROVED — FINAL (2026-12-29). If the encryption key is unavailable, incorrect, or corrupt, the system must fail closed. It must preserve the existing encrypted WhatsApp authentication state and must not automatically generate or install a replacement key.
- **Status:** APPROVED — SHARED-KEY STRATEGY AND KEY-FAILURE HANDLING FINAL.
- **Implementation boundaries:**
  - Preserve the Owner's selected shared-key strategy.
  - Access to the key must still be controlled through secret management.
  - Document the increased blast radius if the shared key is compromised.
  - If the key is unavailable, incorrect, or corrupt, block operations that require decryption and fail closed.
  - Never delete, overwrite, reset, or invalidate existing encrypted authentication state merely because decryption failed.
  - Never automatically generate, rotate, or install a replacement encryption key after a key-access or decryption failure.
  - Preserve encrypted authentication records unchanged until the correct key is made available and decryption can be safely resumed.
  - Do not silently replace this decision with per-environment keys.
  - `BOT_AUTH_ENCRYPTION_KEY` rotation is an internal Developer-operated procedure and must be performed manually; the system must never rotate or replace it automatically.
  - Before a planned key rotation, Developers must communicate the required recovery instructions to affected users. Users must revoke the old Bot Cloud-linked WhatsApp sessions/devices as instructed and complete a fresh pairing flow.
  - A key rotation that replaces the key makes authentication state encrypted with the previous key unusable unless it has been safely migrated before replacement. Do not assume old auth state can be decrypted with the new key.
  - This recovery path is operationally similar to OD-009 database-loss recovery: affected users must establish fresh WhatsApp authentication through pairing again. It does not authorize database backup, restoration, or hidden recovery storage.
  - Document and verify the manual rotation runbook before executing a rotation. Preserve the fail-closed rule and never delete or overwrite encrypted auth state merely because the key is unavailable or decryption fails.

### D. INFRASTRUCTURE AND DATABASE

#### OD-008 — Deployment Topology
- **Owner decision:** A — Single region.
- **Region:** Singapore.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Initial deployment uses one region in Singapore.
  - API and Worker follow the single-region deployment direction.
  - Preserve a reasonable path to future horizontal scaling.
  - Do not allow multiple instances to own the same WhatsApp session without safe session-ownership coordination.

#### OD-009 — Database Backup and Recovery
- **Owner decision:** A — No database backup or Point-in-Time Recovery (PITR) mechanism for the current phase.
- **Owner-approved failure recovery model:** If the primary internal PostgreSQL database is lost, dropped, corrupted beyond use, or otherwise unavailable, the service may be brought up against a newly provisioned PostgreSQL database. Initialize the new database from the current schema and migrations; users must register/reconnect and re-establish their bot connections/authentication. The previous database contents are treated as permanently lost; no restoration of the old data is promised.
- **Status:** APPROVED — FINAL (2026-12-29).
- **Rationale:** Avoid additional resource consumption and operating costs for backup/PITR at the current project stage. The OWNER explicitly accepts the resulting permanent data-loss risk and user re-onboarding requirement.
- **Implementation boundaries:**
  - Do not provision or enable scheduled database backups or PITR for the current phase unless the OWNER later changes this decision.
  - Maintain a documented fresh-database bootstrap path using the repository's authoritative schema and forward migrations.
  - The application must be configurable to connect to a newly provisioned PostgreSQL database and must validate schema readiness before accepting traffic.
  - Treat all data in the lost database as unrecoverable, including account records, bot configuration, encrypted WhatsApp auth state, and operational records stored only there.
  - Users must re-register/reconnect and re-authenticate bot connections as required; do not imply that reconnect alone recreates prior account/configuration data automatically.
  - Do not add hidden backup, snapshot, export, or recovery storage as a substitute for the declined mechanism.
  - This decision does not authorize replay or recovery of inbound WhatsApp messages; OD-018 / ADR-025 remains controlling.
  - If this policy is reconsidered, obtain a new explicit OWNER decision before implementation.

#### OD-010 — Data Retention
- **Owner decision:** D — Hybrid retention policy.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Retain important data according to application needs.
  - Limit the lifetime of temporary data.
  - Bound log retention and clean logs automatically.
  - Prevent completed jobs from accumulating indefinitely.
  - Historical OD-010 allowance for event receipts is superseded for inbound WhatsApp messages by OD-018 / ADR-025. Do not retain inbound message IDs or receipts; only bounded in-memory duplicate suppression while READY is permitted.
  - Do not store message payloads permanently without a defined need.
  - Cleanup must account for active processes and data dependencies.
  - Exact operational metadata retention durations are approved in OD-022: application logs 14 days, security events 14 days (OWNER amendment 2026-12-31 aligning Hostless platform history), completed BullMQ jobs 24 hours, failed BullMQ jobs 7 days, and outbound delivery receipts: SUCCESS deleted after confirmation; FAILED and UNKNOWN retained for a maximum of 7 days, with hourly cleanup in batches of at most 1,000 rows. Source implementation is present and configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`; Hostless configuration/retention evidence and separately scoped failure-path/overlap verification remain open.

### E. AI PROVIDER AND OPERATIONS

#### OD-011 — AI Provider and Region
- **Owner decision:** Alibaba is the selected AI service provider and AI infrastructure provider for all AI-model capabilities used by the platform, including LLMs, image models, and other model-related services.
- **Requested region:** Singapore, subject to the selected Alibaba service's actual regional availability and verification.
- **Status:** APPROVED — PROVIDER DIRECTION FINAL; per-capability model/service selection is an engineering implementation detail.
- **Owner architectural principle:** AI is an optional accessory capability, not the platform's core dependency. The platform's primary value and core workflows must be based on tools that can operate without AI. AI capabilities must be detachable/disableable and removable from features without breaking their non-AI core functionality.
- **Implementation boundaries:**
  - Use Alibaba as the provider/infrastructure direction for AI model services, including LLM, image generation/understanding, and other applicable model capabilities.
  - Select the specific Alibaba product, model, API, and service per capability during engineering based on functionality, availability, cost, and verified regional/data-processing constraints; do not treat each model choice as a separate pending Owner decision unless it changes an approved product, cost, or data policy.
  - Keep AI integration behind replaceable provider adapters/capability boundaries.
  - Features and tools must remain useful without an AI provider connection; AI failure, disablement, or removal must not disable their non-AI functionality.
  - Do not make AI inference a mandatory dependency for core tool execution, authorization, validation, scheduling, or deterministic business rules.
  - Verify service availability, API support, regional processing, and applicable data-processing terms before integrating a specific Alibaba capability.

#### OD-012 — Observability
- **Owner decision:** A — Application logs only.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Application logging is the initial observability requirement.
  - Logs must support diagnosis of application failures.
  - Avoid logging sensitive payloads or unnecessary data.
  - Metrics, distributed tracing, and dashboards are not initial Owner requirements.
  - Avoid unnecessary load on the internal database.

#### OD-013 — SLA and Reliability Target
- **Owner decision:** A — No SLA set yet.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Do not publish or promise an availability SLA.
  - The application must still implement correct health checks and error handling.
  - Reliability targets may be decided later.

#### OD-014 — Usage and Cost Limits
- **Owner decision:** No general usage limits for users. Restrictions apply only when a user consumes paid resources, such as AI services.
- **Status:** POLICY APPROVED; PAID-RESOURCE LIMITS AND BILLING DETAILS DEFERRED UNTIL PRODUCTION READINESS.
- **Owner clarification:** The immediate priority is to make all project functionality work. Paid-resource usage limits and related commercial controls are intentionally deferred until the project is ready for production.
- **Implementation boundaries:**
  - Ordinary platform usage and core workflows must not be subject to general daily usage caps.
  - Do not block foundational functionality or engineering verification on paid-resource quota, allowance, top-up, spending-cap, or billing decisions.
  - Paid-resource metering and commercial controls may be designed and finalized during production-readiness work.
  - The specific paid-resource dimensions, included allowances, top-up rules, spending caps, reset periods, and behavior when an allowance is exhausted are deferred; do not invent or activate production billing rules before Owner approval.
  - Revisit this topic at the production-readiness stage and obtain explicit Owner approval for the final commercial rules.

### F. TESTING AND PRODUCTION READINESS

#### OD-015 — Minimum Testing Requirements
- **Owner decision:** B — Build, unit tests, and integration tests.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Build must pass.
  - Unit tests must run.
  - Integration tests must run.
  - Test results must be verifiable.
  - Security, load, and recovery testing are not part of the minimum requirement selected here.
  - Real WhatsApp E2E testing with an actual account still requires explicit Owner authorization.

#### OD-016 — Account and User Data Deletion
- **Owner decision:** A — Immediate and permanent deletion.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Delete data permanently from the active system.
  - Do not provide Trash or Recycle Bin as a recovery area.
  - Account deletion must consider dependent records.
  - No database backup/PITR is authorized for the current phase under OD-009. If the OWNER later approves backups, define safeguards so deleted accounts or data are not unintentionally reintroduced after a restore before enabling them.
  - Applicable legal retention obligations must still be respected.

#### OD-017 — Operational Support
- **Owner decision:** B — Documentation and runbooks.
- **Status:** APPROVED.
- **Implementation boundaries:**
  - Operational documentation must be available.
  - Runbooks must describe procedures for handling operational problems.
  - A broader incident escalation framework has not been selected.

## 3. Outstanding Decisions and Details

The following must not be treated as approved specifications:

1. Retention durations are approved under OD-022; engineering implementation and verification remain outstanding.
2. Paid-resource metering, limits, allowances, top-ups, spending caps, reset behavior, and billing rules are deferred until production readiness under OD-014; no current engineering phase should be blocked by these commercial decisions.
3. Exact Alibaba model/product and API configuration is an engineering selection per capability, not an unresolved Owner provider decision; escalate only if the selection changes approved product, cost, or data policy.
4. Implement the Owner-approved terminal handling of failed or UNKNOWN outbound messages; no automatic retry or manual resend is permitted.
5. Exact Click First interaction contract, if not already specified in the Private Bot documentation.


OD-009 is no longer pending. Backup/PITR is intentionally disabled for the current phase; catastrophic database loss is handled by provisioning a fresh database and requiring user re-registration/reconnection, with permanent loss of old database contents accepted by the OWNER.

`BOT_AUTH_ENCRYPTION_KEY` manual rotation follows the recovery principle described above: users are notified and instructed to revoke the previous WhatsApp-linked session and pair again. Database loss and key rotation are distinct events, but both can require fresh WhatsApp pairing because the previous authentication state cannot be reused.

The active-session lifetime is no longer an outstanding Owner decision: OD-003 now specifies manual deactivation/revocation with no automatic inactivity expiry. The technical method for restoring session operation after process restart, without persisting prohibited message content, remains an engineering requirement.

## 4. Engineering Constraints

All subsequent implementation must respect these constraints:

1. Do not change Owner decisions without approval.
2. Do not execute OWN BOT capabilities outside Registered Tools.
3. Do not execute unregistered Worker jobs.
4. Do not automatically retry WhatsApp outbound delivery.
5. Do not allow outbound delivery failures to remain silent.
6. Use Singapore as the initial deployment region.
7. Avoid unnecessary storage of data and logs.
8. Do not impose general daily usage limits; apply usage controls only to paid-resource consumption under OD-014.
9. Do not treat CI success as proof of production readiness.
10. Do not run real WhatsApp E2E tests without explicit Owner authorization.
11. Do not introduce backup/PITR or hidden data-recovery storage for the current phase; follow the OWNER-approved fresh-database bootstrap and user re-onboarding model in OD-009.

## 5. Change Control

Any change to a decision in this register must:
- Identify the affected decision ID.
- Explain the reason for the change.
- Describe technical and operational impact.
- Receive explicit Owner approval.
- Update this register and its change history.

A PENDING item must never become APPROVED through assumption or an engineering recommendation.

## 6. Status Definitions

- **APPROVED:** The Owner has provided the decision.
- **PENDING:** The Owner has not made the decision or final selection.
- **IMPLEMENTED:** The implementation has been completed.
- **VERIFIED:** The implementation has passed the relevant verification.

APPROVED does not automatically mean IMPLEMENTED or VERIFIED.

---

**Document Owner:** Project Owner  
**Document:** Bot Cloud — Owner Decision Register  
**Version:** 1.7  
**Status:** Recorded for Engineering Reference

## OD-018 — Inbound messages require a ready server and bot
- **Owner decision:** A message is valid for processing only when the server is alive and the relevant bot runtime is fully ready. If the server or bot is unavailable, the message is ignored and invalid for later processing.
- **Status:** APPROVED — FINAL (2026-12-29).
- **Implementation boundaries:**
  - Never queue, persist for later, replay, catch up, or send delayed responses for messages received while unavailable.
  - Do not store inbound message IDs/receipts in PostgreSQL or durable BullMQ jobs for cross-restart deduplication.
  - After restart/reconnect, process only demonstrably new events received after readiness; reject history-sync, offline backlog, old socket-generation events, and events whose freshness cannot be verified.
  - Fail closed when readiness or freshness is uncertain.
  - Optional duplicate suppression while ready may be bounded and in-memory only.
  - Applies to Master Bot and every OWN BOT, without exception.
  - No inbound receipt retention period is needed or approved because durable inbound receipts are not authorized.
- **Authority:** ADR-025. This supersedes any conflicting inbound receipt/idempotency proposal in ADR-008, ADR-012, ADR-018, ADR-022, OD-010, or planning documents.

## OD-019 — Canonical bot identity, 1:1 USER–OWN BOT cardinality, and irreversible OWN BOT revocation
- **Owner decision:** APPROVED — FINAL (2026-12-29).
- **Canonical identity model:**
  - Master Bot and every OWN BOT must each have one unique canonical bot identity in the database.
  - The canonical identity model must represent both Master Bot and OWN BOT without requiring configuration/authentication tables to point polymorphically at the OWN BOT connection table.
  - Every USER WhatsApp number has its own user identity. Every USER-owned bot WhatsApp number has its own distinct bot identity. A USER identity and its OWN BOT identity are separate identities and must never be conflated.
  - The ownership relationship must be explicit and enforceable: `user_id → own_bot_id`. A USER may own the corresponding OWN BOT identity; the database must enforce uniqueness and valid ownership according to the approved product cardinality.
  - Bot configuration and authentication records must reference the canonical bot identity.
- **Revocation rule — final, non-negotiable:**
  - `REVOKED` means permanent deletion of all data belonging to that OWN BOT. It is not a soft-disable, disconnected state, archive, or recoverable status.
  - Delete the bot's canonical identity/ownership record, WhatsApp number identity for that bot, connection record, encrypted authentication state and keys, group configurations, and every other bot-scoped persisted record.
  - Remove bot-specific runtime sessions, in-memory state, caches, pending bot-scoped jobs/metadata, and any bot-owned temporary artifacts so no residual bot data remains in the active system.
  - Stop and close the bot runtime and invalidate its authentication before/while performing deletion; a revoked bot must not reconnect or resume.
  - Deletion must be idempotent and fail closed: do not report revocation complete while any bot-scoped data or active runtime remains.
  - Revoking an OWN BOT does not by itself delete the USER's separate account or USER WhatsApp identity; those are governed by account deletion. This does not weaken the requirement to remove every record belonging to the revoked bot.
  - Do not silently reinterpret `DISCONNECTED` as `REVOKED`; ordinary disconnection and permanent revocation are distinct lifecycle states.
- **Engineering boundaries:**
  - Prepare a canonical bot registry/identity ERD and forward-only migration plan.
  - Do not rewrite applied migrations.
  - Verify all referencing tables, queues, caches, runtime maps, and cleanup paths before implementing revocation.
  - Add PostgreSQL positive/negative tests for unique identities, valid ownership, invalid bot references, and complete deletion.
  - No schema migration or destructive production operation is authorized by recording this decision alone; implementation and testing remain subject to the foundation gates and existing authorization boundaries.


## OD-020 — Persistent OWN BOT session and REVOKED-only lifecycle termination
- **Owner decision:** APPROVED — FINAL (2026-12-29).
- **Lifecycle model:**
  - There is no USER-facing DISCONNECTED state or ordinary disconnect mechanism for an OWN BOT.
  - A temporary WhatsApp transport interruption or Bot Cloud server restart does not terminate the bot, its canonical identity, ownership, or logical session.
  - The platform must retain encrypted WhatsApp authentication state internally and restore the existing session after a server restart without requiring the USER to pair/scan a QR code again, provided the database and valid authentication state remain available.
  - Encrypted credentials and keys are backend implementation details. Do not expose them, their values, or a user-facing control to manage them in the product UI.
  - The only terminal bot lifecycle action is `REVOKED`. Revocation permanently deletes all bot-scoped data, including canonical identity, ownership link, WhatsApp number identity/mapping, connection metadata, encrypted credentials, encrypted keys, configuration, and runtime/cache state.
  - Reconnection using the same WhatsApp number must resolve to/reconcile the existing canonical bot identity and existing bot record. It must not create duplicate bot identities, connection rows, auth-state rows, or stale records.
  - Server restart/reconnect must be idempotent: restore or update the existing bot session; never append a second logical bot/session for the same canonical identity or same owned number.
- **Relationship to OD-019:**
  - This decision supersedes the OD-019 wording that describes ordinary `DISCONNECTED` as a separate bot lifecycle state. `REVOKED` remains the only terminal lifecycle state.
  - A transport-level socket loss may be tracked internally as transient runtime/health information for reconnect logic, but it is not a user-facing bot lifecycle state and must not cause auth-state deletion.
  - OD-019's canonical identity, 1:1 ownership, and complete irreversible revocation requirements remain unchanged.
- **Implementation boundaries:**
  - Reconcile the existing schema enum/status fields with this lifecycle; do not retain a user-facing or durable DISCONNECTED lifecycle state merely for UI presentation.
  - Preserve encrypted auth state across process restarts while the bot remains provisioned and not revoked.
  - Ensure one active runtime owner per canonical bot identity and safe reconnect coordination.
  - Enforce uniqueness/idempotency for canonical bot identity, owned WhatsApp number mapping, connection, and auth-state records.
  - On REVOKED, stop the runtime, invalidate the session, delete encrypted credentials/keys and every bot-scoped record, and verify no residual state remains.
  - OD-009 remains controlling for catastrophic database loss: because backup/PITR is not enabled, a lost database cannot restore the old auth state; users must re-register/reconnect and re-authenticate against the fresh database.
- **Authority:** This decision clarifies OD-019 and the session restoration behavior in OD-003. It does not authorize schema mutation, production revocation, or live WhatsApp operations outside existing foundation gates.


## OD-021 — Reuse of a WhatsApp number after OWN BOT revocation
- **Owner decision:** APPROVED — FINAL (2026-12-29).
- **Decision:** A WhatsApp number previously associated with an OWN BOT that was permanently `REVOKED` may be registered again as an OWN BOT.
- **Required behavior:**
  - Re-registration requires a new WhatsApp pairing/authentication flow.
  - Create a new canonical bot identity and a new ownership/connection/auth-state record set for the new OWN BOT lifecycle.
  - Do not restore, recover, reuse, or associate any data from the revoked bot lifecycle with the new bot. This includes old canonical IDs, configuration, group settings, encrypted credentials, encrypted keys, runtime state, caches, and bot-scoped metadata.
  - The previous revocation remains permanent and complete; reusing the same phone number does not reverse or weaken it.
  - Enforce uniqueness for currently provisioned bot-number ownership while permitting a new lifecycle after the previous bot's records have been permanently deleted.
  - Ensure stale runtime events, delayed jobs, caches, and old auth material cannot attach to or affect the newly created bot identity.
- **Relationship to OD-019 / OD-020:** OD-019's complete irreversible deletion and OD-020's persistent auth-state behavior remain unchanged. OD-021 clarifies only that the same WhatsApp number may begin a wholly new bot lifecycle after revocation.
- **Authority:** This is an Owner-approved lifecycle rule. It does not authorize schema mutation, production pairing, revocation, or live WhatsApp operations outside existing foundation gates.


## OD-022 — Operational metadata retention schedule
- **Owner decision:** APPROVED — FINAL (2026-12-29).
- **Approved retention schedule:**
  | Data category | Retention |
  |---|---:|
  | Application Logs | 14 days (amended 2026-12-31; Hostless-aligned) |
  | Security Events | 14 days (amended 2026-12-31; Hostless-aligned) |
  | Completed BullMQ Jobs | 24 hours |
  | Failed BullMQ Jobs | 7 days |
  | Outbound Delivery Receipts | SUCCESS: delete after confirmation; FAILED/UNKNOWN: maximum 7 days |
- **Zero-retention interpretation:** A duration of `0` means the record is not retained after the event/operation completes and its immediate operational use ends. It does not mean suppress required live processing or diagnostics while an operation is in progress.
- **Implementation boundaries:**
  - Apply bounded automatic cleanup using the approved durations; retention age is measured from the relevant event/completion timestamp, with the precise timestamp field documented per store.
  - Do not retain inbound WhatsApp message IDs/receipts or message payloads. OD-018 / ADR-025 remains controlling; this schedule applies only to outbound delivery receipts.
  - BullMQ jobs remain metadata-only and must never contain inbound message bodies, media, or message-dependent work for later execution.
  - Retention limits do not override OD-019/OD-020: on OWN BOT REVOKED, delete every bot-scoped record and runtime artifact immediately as part of revocation, regardless of the normal retention window.
  - Account and bot deletion must remove eligible dependent records; applicable legal retention obligations and specifically documented lawful holds remain governed by OD-016. Do not create broad or indefinite exceptions by default.
  - Logs and security events must remain content-minimized and must not include secrets, auth state, message bodies, or unnecessary full phone/JID/LID identifiers.
  - Cleanup must be safe, idempotent, observable without leaking deleted data, and must not delete active jobs or records before their approved retention window.
- **Authority:** This decision closes the exact duration selections under OD-010. It does not authorize production rollout, new data collection, inbound receipt persistence, backup/PITR, or changes to other Owner decisions.

## OD-023 — Private Bot and Group Bot response behavior
- **Owner decision:** APPROVED — FINAL (2026-12-29).
- **Private Bot (Click First):** Provide user-facing responses according to the operation state:
  - `PROCESSING`: inform the user that the request is being processed and ask them to wait.
  - `SUCCESS`: deliver the successful result/output.
  - `ERROR`: clearly inform the user that a server/service error prevented completion and that they may submit a new request later.
  - `USAGE_LIMIT`: explain that the applicable paid-resource allowance/limit has been reached and indicate the appropriate package/top-up path when available.
- **Group Bot (Command Registry):** Silent by default, including when a registered command or its function encounters an error. Do not send routine processing, success, or error replies into the group.
- **Operational diagnostics:** Group silence is a user-facing interaction rule, not permission to hide failures from system diagnostics. Record and expose actionable operational failure information through the approved internal logging/operations path, subject to OD-022 retention and content-minimization rules.
- **Separation:** Do not apply Private Bot's Click First response contract to Group Bot. Group Bot's Command Registry interaction contract remains distinct.
- **Relationship to OD-005:** No automatic retry or manual resend of failed/UNKNOWN outbound messages remains in force. Group Bot's silent user-facing behavior does not remove internal delivery-failure observability.
- **Authority:** This decision defines response behavior only. It does not authorize production deployment, live WhatsApp E2E testing, or changes to the existing inbound readiness rules.


## OD-024 — Outbound delivery receipt minimization and bounded cleanup

- **Owner decision:** APPROVED — FINAL.
- **Decision:** Do not retain successful outbound delivery receipts permanently. Delete a `SUCCESS` receipt after successful delivery is confirmed. Retain `FAILED` and `UNKNOWN` receipts for a maximum of seven days, then delete them automatically.
- **Cleanup schedule:** Run the registered cleanup every hour, deleting no more than 1,000 eligible receipt rows per batch. Repeated scheduled runs must make bounded progress until the eligible backlog is cleared.
- **Implementation boundaries:**
  - Preserve an initial minimal `UNKNOWN` receipt where required to represent an ambiguous outbound attempt and prevent sending when the initial receipt write fails.
  - Remove durable `SUCCESS` receipts after success is confirmed; do not retain successful delivery history permanently.
  - Retain `FAILED` and `UNKNOWN` records for no longer than seven days.
  - Keep cleanup bounded to 1,000 rows per batch; do not issue an unbounded receipt deletion.
  - Preserve OD-005: no automatic retry, manual resend, or recovery of failed or UNKNOWN outbound attempts. Failures must remain diagnosable during their retention window.
  - Do not change inbound message handling or persist inbound message receipts.
  - OWN BOT revocation and account deletion continue to take precedence over ordinary retention.
  - Implementation, regression tests, and CI verification must be tracked separately; this approval does not authorize production database mutation or deployment.
- **Authority:** OWNER approval on 2026-12-31; see ADR-026.


## Implementation-status reconciliation — 2027-01-01

This register remains authoritative for OWNER policy decisions; it is not the source-of-truth for current code implementation status. Any older statements above that say implementation or verification is outstanding are historical unless they match the current [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md). In particular, approved retention policy OD-022 and outbound receipt behavior OD-024 have source implementation, and the configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). Do not re-open implementation tasks already recorded as SOURCE IMPLEMENTED. Keep OWNER policy approval, source implementation, automated CI evidence, live/runtime verification, and operational acceptance as separate statuses. No policy decision is changed by this addendum.


---

## AI Orchestration Owner Decisions — 2027-01-02

The following decisions were explicitly made by the OWNER during the AI-orchestration review. They use the existing AI-DEC identifiers from the AI Orchestration Work Plan; they do not create duplicate OD or PD identifiers.

### AI-DEC-01 — Private AI and Group AI capability contract
- **Owner decision:** B — Private AI and Group AI have the same AI capabilities. Their differences are limited to interaction context and visibility.
- **Additional fixed Owner rule:**
  - Master Bot Group AI capabilities must not be inherited by or automatically carried over to OWN BOT.
  - Non-AI group functions must continue to operate normally in OWN BOT.
  - Separating AI capability must not disable or regress existing non-AI group functionality.
- **Implementation constraint:** Capability parity between Private AI and Group AI does not authorize copying Master Bot Group AI into OWN BOT. Preserve the OWN BOT boundary and its non-AI shared group functions.

### AI-DEC-02 — AI tool approval
- **Owner decision:** B — Engineering Approval.
- Engineering may add and activate tools based on technical requirements.
- Owner approval is required for high-risk tools or tools with side effects.
- Engineering remains responsible for tool safety, validation, authorization and compliance with the approved architecture.

### AI-DEC-03 — Second AI provider
- **Owner decision:** B — A second live provider is not mandatory for the current milestone.
- Keep the architecture multi-provider-ready.
- A second provider may be integrated in a later milestone.
- The initial provider must operate reliably.
- This does not authorize locking the architecture to one vendor.

### AI-DEC-04 — Provider fallback and retry
- **Owner decision:** B — No Automatic Fallback.
- A request uses only its selected/configured provider.
- If that provider fails, report the failure; do not silently switch to another provider.
- Automatic provider fallback is not permitted.

### AI-DEC-06 — AI operational metadata retention
- **Owner decision:** Store AI operational metadata in PostgreSQL with a **7-day retention period**.
- Delete eligible metadata automatically after seven days.
- This decision covers operational metadata only. It does not authorize storing prompts, conversation contents, generated responses, media files, or media payloads.
- The exact allowlisted metadata schema must remain content-minimized and sanitized. This AI-specific retention decision does not amend the general retention schedule in OD-022.

### AI-DEC-07/08 — Confirmation for side-effecting actions
- **Owner decision:** B — Risk-based confirmation.
- High-risk actions require user confirmation before execution.
- Low-risk actions may execute directly when allowed by the registered tool's permissions.
- Engineering must classify tool risk. An unclassified tool must not be treated as automatically safe.

### AI-DEC-09 — AI concurrency and performance posture
- **Owner decision:** A — Stability first.
- Use conservative concurrency limits.
- Prioritize server stability.
- Queue requests that exceed available processing capacity.
- Do not aggressively increase concurrency at the expense of server stability.

### AI-DEC-10 — Security review ownership
- **Owner decision:** B — Internal Engineering Review.
- Engineering may conduct the security tests internally; an independent reviewer is not required by this decision.
- Engineering must provide the Owner with the test-results report and retain supporting evidence.
- This decision does not itself close security findings or declare the system security-approved. Evidence and remediation status must be tracked separately.

**Status:** The above Owner choices are recorded. Implementation, specification reconciliation, tests, and operational verification remain separate engineering statuses.
