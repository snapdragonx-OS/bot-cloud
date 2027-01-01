> **IMPLEMENTATION STATUS NOTE — 2027-01-01:** This register defines requirement approval and traceability; it is not a current implementation backlog. A requirement may be APPROVED while its implementation is SOURCE IMPLEMENTED and/or its additional verification is still OPEN. Do not treat older “in progress” labels here as proof that current source implementation is absent. Reconcile current implementation against [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md) and exact-HEAD CI evidence.

# Requirements Register

**Status:** IN REVIEW — approved foundation constraints registered; detailed technical requirements remain in progress  
**Last updated:** 2026-12-29

This file is the central index of requirements. Detailed requirements may later be grouped into separate files by domain, but each ID must appear here with a link to its canonical specification.

## Business requirements

No BR items have been approved yet.

## Functional requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| FR-001 | Deployment-configured OWNER identity | The system MUST identify the single OWNER using `OWNER_WHATSAPP_NUMBER` and the Master Bot sender using `MASTER_BOT_WHATSAPP_NUMBER`, both supplied through deployment environment variables. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Startup validation rejects missing/invalid values; only the configured OWNER number enters the OWNER path; changing a number requires deployment configuration update and redeployment. |
| FR-002 | Synchronous online-only message processing | The API MUST process current WhatsApp message content synchronously in process memory only after the server and relevant bot runtime are ONLINE and READY; the durable queue MUST NOT be used for inbound messages, commands, or message bodies. | OWNER decisions 2026-12-26 and 2026-12-29; ADR-022; ADR-025 | APPROVED | Tests show only new post-ready events enter processing and message content/inbound receipts are absent from persisted jobs/database/telemetry. |
| FR-003 | Isolated WhatsApp testing | WhatsApp integration tests MUST use a dedicated test account/number and isolated auth state; production session credentials MUST NOT be loaded in development or test. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Local preflight requires a dedicated configured test number and non-production database; pairing verifies the connected number; production pairing mode is refused; test auth state is isolated. |
| FR-004 | CI/CD responsibility split | Pull-request verification MUST run through GitHub Actions; Hostless MUST remain the deployment/CD authority. | OWNER decision 2026-12-26; ADR-022 | APPROVED | PR checks run in GitHub Actions and deployment is triggered only through the approved Hostless path. |
| FR-005 | Runtime process lifecycle | The API and worker MUST start, report readiness, and shut down independently; shutdown MUST stop new work and drain/abandon in-flight work within a bounded grace period. | Foundation Engineering Baseline; G0-08 | IN REVIEW | Lifecycle tests prove independent startup, readiness, graceful shutdown, and bounded forced termination. |
| FR-006 | OWNER-only recovery authorization | OWNER-level recovery actions MUST be authorized only by the WhatsApp identity matching `OWNER_WHATSAPP_NUMBER`. No other sender may authorize OWNER recovery. | ADR-022; G0-10 | APPROVED | Tests prove that the configured OWNER identity is accepted and all other senders are denied access to OWNER recovery actions. |
| FR-007 | Metadata-only queue contract | BullMQ jobs MUST use strict allowlisted schemas containing only identifiers and approved operational metadata; arbitrary payloads and message content MUST be rejected. | ADR-022; Foundation Engineering Baseline; G0-16 | IN REVIEW | Enqueue validation rejects bodies/media/full provider objects; persisted jobs are inspected by canary tests. |
| FR-008 | One OWN BOT per USER | The initial release MUST allow each USER account to own at most one OWN BOT number. | PD-021; OWN BOT Specification; ADR-024 | APPROVED | A second number for the same USER is rejected; a connected number cannot be assigned to another active USER. |
| FR-009 | Provider-confirmed OWN BOT pairing | An OWN BOT MUST NOT become CONNECTED until the WhatsApp transport confirms pairing and the verified number matches the requested number. | PD-021; OWN BOT Specification; ADR-024 | APPROVED | Tests reject unverified identities and number mismatches; only a transport-confirmed pairing can transition PAIRING to CONNECTED. |
| FR-010 | Persistent OWN BOT session | An OWN BOT logical session MUST survive temporary transport interruption and API restart while its canonical identity and valid encrypted auth state remain available; only REVOKED terminates the lifecycle. | OD-019; OD-020; ADR-024 | APPROVED | Tests prove transport close does not mutate logical lifecycle or delete auth state, and startup restores the existing canonical bot identity without duplicate records or pairing. |
| FR-011 | Shared capability rollout | The capability model MUST represent SHARED PRIVATE and SHARED GRUP; only SHARED GRUP is enabled in the initial release. | PD-021; OWN BOT Specification; ADR-024 | APPROVED | Capability catalog exposes SHARED GRUP and denies SHARED PRIVATE by default. |
| FR-012 | Non-production database selection | When NODE_ENV is development or test, the API MUST require TEST_DATABASE_URL and MUST NOT fall back to DATABASE_URL. Local migrations MUST use DATABASE_DIRECT_URL for the same database as TEST_DATABASE_URL. | G0-09; G1-13; Real WhatsApp Integration Test Runbook | IN REVIEW | Automated tests reject DATABASE_URL-only non-production configuration; preflight and migration checks reject missing or mismatched pooled/direct database endpoints. OWNER must verify against the dedicated non-production database. |
| FR-013 | Master Bot connected identity verification | The API MUST keep readiness false and disconnect the Master Bot transport when the connected phone identity does not match MASTER_BOT_WHATSAPP_NUMBER or cannot be verified. | ADR-018; ADR-022; G1-02; G1-06 | IN REVIEW | Tests cover E.164 normalization, device-suffixed phone JIDs, LID non-inference, and malformed identities; OWNER verifies the connected test account and readiness behavior in a real linked-device test. |
| FR-014 | Explicit unsupported inbound outcome | A private-chat inbound message that cannot be processed in the current integration scope MUST receive a clear unsupported-type outcome; it MUST NOT be silently treated as successfully processed. | OD-002; G1-10 | IN REVIEW | Automated tests verify unsupported media receives an explicit response; OWNER confirms the behavior for real WhatsApp message types without storing message content. |

## Non-functional requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| NFR-001 | No durable message content | No inbound/outbound message body, media payload, transcript, prompt/response history, or complete provider event object may be persisted in PostgreSQL, BullMQ job data, logs, traces, or error reports. | PD-008, PD-010, ADR-012, ADR-022 | APPROVED | Automated tests and seeded canary strings confirm absence from durable stores and observability output. |
| NFR-002 | Workspace dependency direction | Applications may depend on packages; packages MUST NOT depend on applications; circular workspace dependencies are prohibited. | ADR-021 | APPROVED | Dependency graph check/build validation finds no forbidden or circular imports. |
| NFR-003 | Server ESM module contract | Server workspaces SHOULD use ESM with NodeNext resolution and explicit package exports; the website MUST retain its framework-managed bundler configuration. | OWNER approval; Foundation Engineering Baseline; G0-05 | APPROVED | API and worker build and execute from emitted output on Node.js 26; workspace imports resolve without TS path-alias bypasses. |
| NFR-004 | Content-free observability | Logs, traces, metrics labels, and error reports MUST NOT contain message content, complete provider event objects, secrets, or auth-state material. | PD-008, PD-010, ADR-012, ADR-022 | APPROVED | Canary payload tests confirm prohibited content is absent from observability sinks. |
| NFR-005 | OWN BOT session isolation | Each OWN BOT MUST use a distinct session namespace and single active socket owner, isolated from the Master Bot and other USER sessions. | PD-021; ADR-024 | APPROVED | Runtime integration tests prove no session/auth-state crossover and reject concurrent socket ownership. |

## Data requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| DATA-001 | Message content exclusion | The platform MUST NOT persist inbound/outbound message bodies, media content, complete provider event payloads, transcripts, or persistent conversational memory. | PD-008, PD-010, ADR-012 | APPROVED | Schema, queue, logging, tracing, and error-reporting tests demonstrate content exclusion. |
| DATA-002 | Metadata purpose and retention inventory | Every durable metadata field MUST have a documented purpose, access boundary, sensitivity classification, and proposed retention/deletion rule before production use. | OWNER decision 2026-12-26; ADR-022; [Data Inventory and Retention Proposal](../planning/data-inventory-and-retention-proposal.md) | IN REVIEW | Draft inventory is reconciled against all physical stores, reviewed by engineering/security, and separately approved by OWNER; no unapproved retention period is applied. |

## Security requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| SEC-001 | OWNER identity configuration protection | `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` MUST be supplied through deployment environment configuration, validated at startup, and excluded from logs and client bundles. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Configuration validation rejects missing or malformed numbers; source, logs, and website bundles contain no deployed values. |
| SEC-002 | Test/production credential isolation | Production WhatsApp credentials and auth state MUST NOT be accessible to development or test workloads. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Local pairing refuses NODE_ENV=production, requires the dedicated configured test number, and writes to the local test auth directory; API uses the non-production TEST_DATABASE_URL only. OWNER verifies that no production auth state is reused. |
| SEC-003 | OWNER/USER authorization boundary | Every operation MUST enforce server-side role and ownership authorization; access MUST be denied by default and USER-owned data MUST be scoped to the requesting account. | PD-012, PD-020; Foundation Engineering Baseline; G0-17 | IN REVIEW | Negative tests prove USER A cannot read/change USER B data and USER cannot invoke OWNER-only operations. |
| SEC-004 | Baileys auth-state protection | Baileys auth state and session keys MUST be encrypted at rest, access-restricted to the WhatsApp runtime, and excluded from logs/traces/errors. | ADR-018; Foundation Engineering Baseline; G0-17 | IN REVIEW | Encryption/access tests and observability canary tests prove isolation; recovery/revocation procedure is documented. |
| SEC-005 | OWN BOT pairing authorization | Only the USER who owns the Bot Cloud account and the WhatsApp number owner completing the pairing flow may authorize an OWN BOT connection. | PD-021; ADR-024 | APPROVED | A typed phone number alone cannot create a connected session; transport confirmation and verified-number match are required. |

## Integration requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| INT-001 | Baileys test isolation | The Baileys integration test MUST use a dedicated test WhatsApp Business account/number, separate from production Master Bot credentials and auth state. | ADR-018; OWNER decision 2026-12-26; ADR-022 | APPROVED | Local preflight and pairing enforce the configured dedicated test identity; the OWNER must complete the real pairing and confirm no production credentials/auth state were used. |
| INT-002 | Synchronous online-only inbound path | The initial live-message path MUST accept only new events received while the server and relevant bot runtime are ONLINE and READY, keep message content in API-process memory, and MUST NOT enqueue any inbound message/command/event or persist an inbound receipt. | ADR-022; ADR-025 | APPROVED | Integration tests prove offline/stale events are rejected before side effects and no inbound event/receipt enters BullMQ or PostgreSQL. |

Baileys transport selection is approved. The local pairing/preflight/migration workflow and connected-account readiness gate are implemented; OWNER-led live pairing, JID/LID identity fixtures, online-only stale-event rejection, group `.` prefix filtering, group capabilities, and runtime compatibility remain technical validation work.

## Requirement record format

For each new requirement, capture:

| Field | Description |
|---|---|
| ID | Stable requirement ID, such as FR-001. |
| Title | Short, specific name. |
| Requirement statement | One clear, testable obligation. |
| Rationale | Why it is required. |
| Source | Related PD, approved specification, or verified external constraint. |
| Owner | OWNER or responsible system component. |
| Priority | Must-have, should-have, or could-have, approved by OWNER. |
| Status | DRAFT, IN REVIEW, APPROVED, BLOCKED, or SUPERSEDED. |
| Acceptance criteria | How compliance will be verified. |
| Canonical specification | The document that defines full behavior. |

## Additional approved requirements — ADR-025 (2026-12-29)

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| FR-015 | Ready-only inbound acceptance | The API MUST accept an inbound WhatsApp event for processing only when the server and the relevant bot runtime are fully ONLINE and READY and the event is demonstrably new within the active runtime/socket generation. A syntactically valid command received while OFFLINE, STARTING, STOPPING, disconnected, or not READY is permanently invalid and MUST NOT be processed after recovery or provider redelivery. | OWNER final decision 2026-12-29; ADR-025 | APPROVED | Tests prove no processing, enrollment, DB write, queue job, tool side effect, or outbound reply for downtime events, including after restart/reconnect; only a new post-ready event is processed. |
| FR-016 | Group command prefix filtering | In group mode, only messages beginning with the configured `.` command prefix may proceed as command candidates. Ordinary group chat without the prefix MUST be discarded as early as practical, without forwarding message content to command/business processing or writing message content to logs. This filter MUST NOT override FR-015/NFR-006; a prefixed command received outside READY remains permanently invalid. Private-chat behavior is unchanged by this group-specific rule. | OWNER clarification 2026-12-29; ADR-025 | APPROVED | Baileys transport/fixture tests prove `.gc close` is a candidate, `gc close` and ordinary chat are discarded early, no content is logged, and prefixed events received offline are still rejected after reconnect. |
| FR-017 | Canonical bot identity and ownership | Master Bot and every OWN BOT MUST reference one canonical bot identity; OWN BOT ownership MUST be explicit, valid, and unique per USER. Configuration, auth state, and group settings MUST reference that identity with database-enforced integrity. | OD-019; ADR-024 | APPROVED | PostgreSQL tests prove MASTER/OWN type rules, one Master Bot, one OWN BOT per USER, owner matching, valid bot references, and cascade deletion. |
| NFR-006 | Reject stale and unverifiable inbound events | The system MUST reject history-sync/offline backlog events, events from an earlier socket/process generation, and events whose freshness cannot be verified. A command prefix or otherwise valid command syntax MUST NOT bypass this rejection. | ADR-025 | APPROVED | Pinned Baileys fixtures and integration tests cover old generation, history-sync, missing/invalid timestamps, and reconnect redelivery; fail-closed behavior is verified. |
| INT-003 | No durable inbound receipt or replay | The inbound pipeline MUST NOT persist inbound message IDs/receipts for cross-restart deduplication, enqueue inbound messages for deferred processing, or replay/catch up messages after recovery. Optional duplicate suppression while READY MUST be bounded, in-memory only, and scoped to the active process/socket generation. | ADR-025 | APPROVED | Database and BullMQ inspection confirms no inbound receipt/deferred job; restart/reconnect test proves no delayed response. |
