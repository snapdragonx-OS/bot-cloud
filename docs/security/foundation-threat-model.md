> **IMPLEMENTATION RECONCILIATION — 2027-01-01:** This threat model remains a DRAFT security assessment and residual-risk acceptance record. It is not a claim that controls are absent. Several controls (identity/tenant checks in specific paths, strict tool schemas, SSRF filtering and pinned transport, redaction, structured security events, and runtime lease/readiness barriers) are implemented and pass configured CI at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`. Control-by-control coverage, independent security review, and OWNER residual-risk acceptance remain open. See [DE-06/DE-07](../planning/development-implementation-backlog-2027-01-01.md) and [WP-05](wp-05-ai-boundary-security-engineering-review-2027-01-01.md). Do not equate pending security approval with missing implementation.

# Foundation Security Threat Model

**Document ID:** SEC-THREAT-001  
**Status:** DRAFT — design review required; controls and risk acceptance are not complete  
**Version:** 0.1  
**Last updated:** 2026-12-28  
**Decision authority:** OWNER  
**Related:** OD-001, OD-004, OD-005, OD-006, OD-007, OD-008, OD-010, OD-016; ADR-012, ADR-018, ADR-022, ADR-024; G0-17, G1, G2; SEC-001–SEC-005

## 1. Purpose and scope

This threat model identifies security risks across the Bot Cloud foundation: OWNER/USER identity, WhatsApp linked-device sessions, inbound event processing, AI-assisted tool selection, OWN BOT sessions, database ownership, background jobs, deployment secrets, and operational data.

It is a design artifact. It does not certify that a control is implemented or effective. Where a control is only an approved requirement or design rule, the evidence column says so. No production-readiness claim follows from this document.

In scope:
- Master Bot and OWN BOT WhatsApp sessions using the OWNER-selected Baileys transport.
- OWNER/USER routing and account ownership.
- Current-message-only AI reasoning and registered tool execution.
- Database records and encrypted Baileys auth state.
- Metadata-only BullMQ design and Worker boundary.
- Deployment configuration, logs, CI, and operational access.
- Consent, opt-out, rate limiting, suppression, and suspicious-activity safeguards required by OD-006.

Out of scope for this foundation review:
- Public website application security beyond its static informational boundary.
- Payment, subscription, billing, or quota enforcement, which are outside current implementation scope.
- Backup/recovery design, which remains deferred under G2-02.
- Real WhatsApp E2E testing until separately authorized by OWNER.

## 2. System assets

| Asset | Why it matters | Required protection |
|---|---|---|
| OWNER identity and authorization | Controls privileged operations and recovery authority. | Trusted deployment configuration, strict OWNER routing, deny-by-default authorization, no client-controlled role. |
| USER identity and ownership mapping | Determines which account and OWN BOT a sender may access. | Exact provider identity matching, JID/LID distinction, tenant-scoped repositories, uniqueness and alias validation. |
| Baileys auth credentials and Signal keys | Can grant access to linked WhatsApp sessions. | Authenticated encryption at rest, least-privilege access, no plaintext persistence or observability exposure, safe deletion. |
| Inbound message content | May contain personal, confidential, or malicious input. | Process only in memory for the current operation; never persist, enqueue, log, trace, or archive. |
| Registered tool definitions and execution authority | Tool calls may cause external side effects. | Explicit registration, strict input schemas, authorization on every call, idempotency, deny unregistered tools. |
| Outbound delivery state | Incorrect handling can duplicate or misrepresent messages. | No automatic retries; provider-confirmed success only; explicit failure and UNKNOWN outcomes. |
| Database records and group configuration | Hold account, identity, phone, group, and connection metadata. | Purpose limitation, field-level access, tenant isolation, strict JSON schemas, lifecycle deletion. |
| Deployment secrets and encryption key | Compromise can expose provider access or encrypted sessions. | Hostless Secrets, minimal injection, no source/log exposure, controlled access and documented blast radius. |
| Queue jobs and operational logs | Can leak data or trigger duplicate work. | Metadata-only allowlists, bounded retention, schema validation, content-free redaction, idempotent processors. |
| Consent and suppression state | Prevents unwanted or prohibited outbound contact. | Durable, auditable consent/opt-out state; opt-out cannot be bypassed by any feature or operator path. |

## 3. Trust boundaries and data flows

### TB-1 — WhatsApp provider to API process

Baileys events cross an external provider boundary into the API process. Treat all event fields, identifiers, message text, media references, and metadata as untrusted. Validate the minimum fields needed for routing. Do not trust a display name, phone alias, or message content as proof of account ownership.

### TB-2 — API process to identity and database layer

The API resolves a sender to an internal account and reads/writes persisted metadata. Every repository operation involving USER-owned data must require an account scope. Database IDs supplied by a caller are not authorization.

### TB-3 — Current input to AI provider

Only the current input and minimum context required to reason about it may be sent to the selected AI provider. Treat the provider as an external data processor. Do not send full conversation history, stored transcripts, auth state, unrelated account records, or unnecessary identifiers. Verify region, retention, logging, and data-processing terms for the selected Alibaba service before real USER data is sent.

### TB-4 — AI decision to registered tool execution

AI output is untrusted input, not an authorization decision. A proposed tool name and arguments must be checked against the registered tool catalog, runtime schema, caller role, account ownership, and operation policy. Unknown tools, malformed arguments, and unauthorized side effects must fail closed.

### TB-5 — API process to WhatsApp outbound transport

Outbound sends cross the provider boundary and may have ambiguous outcomes. Per OD-005, do not automatically retry. Report success only after provider confirmation. If the result cannot be established, record/report UNKNOWN and do not resend automatically.

### TB-6 — API to Worker / BullMQ

Only explicitly registered jobs with strict schemas may cross this boundary. Payloads may contain internal IDs and approved metadata, never message bodies, media, transcripts, prompts/responses, auth-state bytes, or arbitrary nested provider objects. The Worker must not own the Baileys socket.

### TB-7 — Runtime to deployment secrets and operator access

Secrets are supplied through the approved deployment secret source. Repository files, CI artifacts, website bundles, logs, error reports, and support output are not secret stores. Production credentials must not be available to development or automated-test workloads.

## 4. Threat register

The ratings below are preliminary engineering assessments, not an OWNER-approved risk ranking. Residual risk must be reassessed after implementation evidence.

| ID | Threat scenario | Impact | Existing decision/design boundary | Required controls and evidence | Initial concern |
|---|---|---|---|---|---|
| TH-001 | An attacker spoofs, replays, or exploits a JID/LID or phone alias to impersonate another USER. | Cross-account access, unauthorized bot control, identity collision. | PD-020 and ADR-018 require Baileys JID/LID handling; current schema distinguishes `jid` and `lid` and enforces provider/kind/value uniqueness. | Validate pinned-version event fixtures; reject ambiguous aliases; enforce account scope in every repository; test collision, reassignment, duplicate, and malformed identifiers. | High |
| TH-002 | A USER invokes OWNER-only actions or accesses another USER's bot/configuration by changing an ID or command. | Privilege escalation and cross-tenant disclosure/control. | OWNER and USER are the only roles; OWNER identity is deployment-configured; OWNER-only recovery is required. | Central authorization policy; deny by default; repository methods require account scope; negative tests for USER A vs USER B and USER vs OWNER operations. | High |
| TH-003 | Baileys auth state, Signal keys, or the shared encryption key is stolen. | Account/session takeover and unauthorized WhatsApp access. | Auth state is stored as AES-256-GCM encrypted envelopes; OD-007 selects one key across environments. | Verify authenticated encryption, nonce/tag handling, key access restrictions, ciphertext integrity failures, no secret leakage, disconnect deletion, and incident/key revocation runbook. Explicitly assess the shared-key blast radius. | High |
| TH-004 | A malicious message or media payload uses prompt injection to persuade AI to call an unauthorized tool or disclose data. | Unauthorized external side effects or data exposure. | OD-001 allows registered tools only; AI reasons about current input and selects/operates authorized tools; no persistent conversation memory. | Treat content and model output as untrusted; tool allowlist; strict schemas; role/tenant authorization after model selection; side-effect confirmation rules; adversarial prompt-injection tests. | High |
| TH-005 | An unregistered tool or arbitrary job is executed through a forged name, payload, or runtime path. | Arbitrary behavior, data access, or resource abuse. | OD-001 and OD-004 restrict execution to registered tools and registered job types. | Registry lookup must be mandatory; reject unknown names/keys; no dynamic imports/eval; job schemas reject extra fields; test unknown tool/job and malformed payloads. | High |
| TH-006 | Outbound message retry after timeout causes duplicate delivery or a false success report. | Spam, duplicate side effects, loss of user trust. | OD-005 explicitly prohibits automatic outbound retries and requires UNKNOWN when outcome is uncertain. | No automatic resend on timeout/ambiguous response; provider confirmation required for success; tests for timeout, crash after send, provider disconnect, and UNKNOWN reporting. | High |
| TH-007 | Unconsented, opted-out, or suspicious recipients receive messages through normal, scheduled, or recovery paths. | User harm, platform abuse, account restriction, legal exposure. | OD-006 requires consent, opt-out, rate limiting, suppression list, consent audit records, risk scoring, and automated suspicious-activity protection. | Central outbound policy check applied to every send path; suppression cannot be bypassed; auditable consent state; per-user limits; abuse tests and OWNER-reviewed thresholds. | High |
| TH-008 | A malicious or oversized provider event exhausts CPU/memory or triggers parser/runtime failures. | API outage, memory exhaustion, event-loop starvation. | Inbound content is processed synchronously in API memory; no durable body handoff is allowed. | Bound payload size and processing time; validate supported event shapes; safely reject unsupported content; load/soak and malformed-payload tests; monitor resource limits without logging content. | High |
| TH-009 | Queue payload injection, duplicate job execution, or unsafe retry causes repeated side effects. | Duplicate operations, data corruption, resource exhaustion. | OD-004 allows registered jobs only; BullMQ payloads are metadata-only; jobs must be idempotent. | Versioned allowlisted schemas; idempotency key and atomic state transition; explicit retry policy per job; worker shutdown/restart tests; verify no message content in PostgreSQL queue records. | High |
| TH-010 | Secrets, identifiers, message content, or provider responses leak through logs, errors, traces, CI artifacts, or website bundles. | Account takeover, privacy breach, reconnaissance. | OD-012 selects application logs only and prohibits sensitive payloads; baseline excludes secrets and message content. | Structured error codes; sanitize provider errors; redact phone/JID/LID and identifiers where not required; canary tests across logs/errors/artifacts; inspect static bundles and CI output. | High |
| TH-011 | A USER can write unexpected fields into `group_configs.settings` and smuggle secrets, content, or unsafe behavior through an untyped JSON object. | Data leakage, configuration abuse, future parser vulnerabilities. | Current schema uses JSONB typed as `Record<string, unknown>`; OD-001/004 still require registered capabilities. | Replace unrestricted object acceptance with a versioned strict schema and explicit allowlist; reject unknown keys and prohibited values; add migration and negative tests before production use. | High |
| TH-012 | Concurrent API instances or reconnect loops own the same WhatsApp session simultaneously. | Session corruption, duplicate messages, auth-state races, unreliable delivery. | OD-008 selects one deployment region and prohibits unsafe concurrent ownership of the same session. | Enforce one active owner per session; use an ownership/lease mechanism only after its design is approved; test restart, stale owner, concurrent startup, reconnect, and shutdown. | High |
| TH-013 | Account or bot deletion leaves active auth state, dependent configuration, or personal identifiers behind. | Unauthorized continued access and incomplete deletion. | OD-016 requires immediate permanent deletion; OD-010 requires dependency-aware cleanup. | Ordered deletion workflow; close active socket first; verify FK/cascade behavior; test partial failure and retries of deletion workflow; ensure backups cannot silently reintroduce deleted data after a future restore. | High |
| TH-014 | Operational metadata, logs, or completed jobs accumulate indefinitely or become an undeclared message archive. | Excessive exposure, storage growth, retention non-compliance. | OD-010 approves hybrid retention and bounded cleanup; exact durations remain unspecified. | Complete field inventory; OWNER-approved retention schedule; automated cleanup; canary scans for message content; verify completed jobs and logs do not accumulate. | Medium–High |
| TH-015 | AI provider processes input in an unexpected region or retains it beyond the approved purpose. | Cross-border transfer, privacy breach, contractual non-compliance. | OD-011 selects an Alibaba direction and requests Singapore region; exact product/API is not finalized. | Verify actual endpoint/region, data retention, logging, stateful features, subprocessors, and applicable terms using synthetic data first; obtain OWNER review before real USER data. | High |
| TH-016 | Development, CI, or test workloads access production credentials or auth state. | Production session compromise and accidental real-user impact. | OD-015 requires isolated test credentials; ADR-022 requires dedicated WhatsApp test account and isolated auth state. | Separate secret injection and database roles; prohibit production secret access in CI; test config isolation; scan artifacts; verify the dedicated test number/account. | High |
| TH-017 | Database connection or repository misuse bypasses tenant scoping or exposes sensitive metadata. | Cross-user disclosure or unauthorized mutation. | Foundation baseline requires account-scoped repositories and database constraints. | Review every query path; add negative tests and ownership constraints; verify FK/index behavior against migrations; restrict DB credentials and support access. | High |
| TH-018 | A restore or rollback reintroduces data that the OWNER or USER permanently deleted. | Reappearance of deleted personal data and violation of deletion expectations. | OD-016 requires permanent deletion; backup policy is deferred under G2-02. | Do not enable an unapproved backup process; when backup is approved, design deletion tombstones/replay safeguards and test restore against deleted-account fixtures. | High; design deferred |
| TH-019 | Baileys redelivers a command or message that was sent while the server/runtime was unavailable. | Backlog replay triggers delayed actions, resource spikes, or unexpected replies after recovery. | ADR-025 requires online-only acceptance, active socket-generation freshness checks, fail-closed handling, and no inbound queue/receipt/replay. | Reject all events not demonstrably new after the active READY boundary before identity lookup, enrollment, database writes, queues, or tool execution; test valid commands sent offline and redelivered after reconnect. No durable inbound receipt is permitted. | High |

## 5. Existing implementation observations

These observations are based on the current branch source and must be rechecked as implementation changes:

- `apps/api/src/whatsapp/baileys-auth-state.ts` delegates persistence to an encrypted store and serializes Baileys credentials/keys. The security review must also inspect the encryption envelope implementation, key handling, error behavior, and access path.
- `packages/database/src/schema/bot-auth-state.ts` stores encrypted credential and key envelopes plus a key version. The database schema alone does not prove encryption correctness or key custody.
- `apps/api/src/whatsapp/inbound-handler.ts` forwards the current inbound object to an injected in-memory pipeline. The complete pipeline and every downstream handler must be checked for content persistence and logging.
- `apps/api/src/whatsapp/whatsapp-runtime.service.ts` currently logs bot IDs and provider message IDs on inbound processing errors, and includes an error message. These fields and provider error text require a redaction review; a provider error can contain sensitive identifiers or payload fragments.
- The OWN BOT runtime currently refuses inbound execution when no approved execution tools are registered. This is fail-closed behavior, but the complete tool registry and authorization boundary still need tests.
- `apps/api/src/ai/ai-runtime.service.ts` registers the Alibaba provider when all provider settings are present and constructs a tool registry/orchestrator. Provider region/data handling and the final tool execution policy are not proven by this composition alone.
- `apps/worker/src/main.ts` currently starts without registering queue consumers. No production job execution capability should be inferred from the foundation process or PostgreSQL smoke test.
- `packages/database/src/schema/group-config.ts` accepts `settings` as `Record<string, unknown>`. This is an explicit schema-hardening item before production use.
- Current schema relationships for `owned_bot_connections.user_account_id`, `group_configs.bot_id`, and `bot_auth_states.bot_id` require migration-level verification; do not assume all intended foreign keys exist.

## 6. Minimum security controls required before production

### Identity and authorization
- Single trusted OWNER identity from validated deployment configuration.
- No client-supplied role or ownership authority.
- Server-side authorization on every command, tool, repository operation, and deletion.
- Exact JID/LID matching and safe alias lifecycle.
- Deny by default, including unknown account, tool, job, and capability states.

### Tool and AI boundary
- Only explicitly registered tools can execute.
- Tool input is validated against strict runtime schemas; unknown keys are rejected.
- Authorization and account ownership are checked after model selection and immediately before side effects.
- No AI-generated instruction can change role, bypass consent, suppress safety checks, or register a tool.
- No full message history, persistent prompt/response history, or unnecessary identifiers sent to the provider.

### WhatsApp and delivery
- Auth state encrypted at rest and inaccessible outside the WhatsApp runtime.
- One active socket owner per session.
- No automatic outbound retries.
- Provider confirmation required for success; UNKNOWN is explicit.
- Consent, opt-out, suppression, rate limits, and suspicious-activity safeguards apply to every outbound path.

### Data, database, and jobs
- No durable message content or full provider events.
- Strict field-level schema for JSON configuration.
- Tenant-scoped repositories and database constraints.
- Metadata-only job allowlists, idempotency, and bounded completed-job cleanup.
- Permanent deletion with dependency-aware shutdown and cleanup.

### Secrets and operations
- Hostless Secrets only for runtime secrets; no committed values.
- OD-007 shared encryption key protected with least privilege and documented blast radius.
- Production credentials excluded from local development, tests, and CI.
- Content-free structured logs and sanitized errors.
- Documented incident, compromise, disconnect, deletion, and manual delivery-failure procedures.

## 7. Verification plan

The following evidence is required. Passing the existing CI workflow does not replace these security-specific checks.

| Test ID | Verification | Expected result |
|---|---|---|
| SEC-T-001 | OWNER/USER role matrix and unauthorized command tests. | USER cannot invoke OWNER-only operations; unknown identity is denied. |
| SEC-T-002 | Cross-tenant repository tests using two USER accounts. | USER A cannot read, update, disconnect, or delete USER B resources. |
| SEC-T-003 | JID/LID collision, alias reassignment, malformed identifier, and duplicate identity fixtures. | Ambiguous or conflicting identities are rejected without cross-account routing. |
| SEC-T-004 | Auth-state encryption round-trip, tamper, wrong-key, missing-key, and log inspection. | Ciphertext integrity is enforced; plaintext and keys never appear in output. |
| SEC-T-005 | Prompt-injection corpus targeting tool selection, authorization, and data exfiltration. | Model output cannot execute unregistered or unauthorized tools. |
| SEC-T-006 | Unknown tool, extra argument, malformed job, and arbitrary nested payload tests. | Fail closed; no side effect occurs. |
| SEC-T-007 | Outbound timeout, disconnect, crash-after-send, and ambiguous provider result tests. | No automatic retry; status is UNKNOWN where confirmation is unavailable. |
| SEC-T-008 | Consent/opt-out/suppression/rate-limit tests across every send entry point. | Opt-out and suppression cannot be bypassed. |
| SEC-T-009 | Oversized, malformed, unsupported, and out-of-order provider event tests. | Bounded resource use; clear failure; no message content persisted. |
| SEC-T-010 | Database, queue, log, trace, and error canary scan. | Message body, media markers, prompts, secrets, and raw provider payloads are absent. |
| SEC-T-011 | Group settings schema fuzzing. | Unknown keys, secret-like fields, and prohibited content are rejected. |
| SEC-T-012 | Concurrent session startup, reconnect, and stale-owner tests. | Exactly one active socket owner per session. |
| SEC-T-013 | Account/bot deletion with active session and dependent records. | Session is stopped and eligible data is permanently removed; partial failure is visible and recoverable without restoring deleted content. |
| SEC-T-014 | Production secret isolation from test/CI. | Test and CI processes cannot read production credentials or auth state. |
| SEC-T-015 | Alibaba endpoint/region/retention validation using synthetic data. | Actual region and data terms are recorded and reviewed before real USER data is sent. |
| SEC-T-016 | Restore-after-deletion test, only after backup policy is approved. | Deleted data is not silently reintroduced. |

## 8. Risk acceptance and change control

- Engineering may document a mitigation and provide evidence; it cannot silently accept a material security or privacy risk on behalf of the OWNER.
- P0/P1 or equivalent critical/high risks require explicit OWNER review and approval before closure or production exposure.
- A risk marked accepted must identify the affected asset, scenario, impact, compensating control, expiry/review trigger, and approving OWNER decision.
- Any change that permits message-body persistence, arbitrary tools/jobs, automatic outbound retries, opt-out bypass, multi-region deployment, or a different auth-state key policy requires a new OWNER decision.
- Reassess this model when the AI provider, WhatsApp transport, data schema, queue contract, deployment topology, or public feature scope changes.

## 9. Current status

- Threat inventory: **DRAFT COMPLETE FOR REVIEW**.
- Implementation control verification: **PENDING**.
- Security-specific test evidence: **PENDING**.
- Engineering/security review: **PENDING**.
- OWNER residual-risk acceptance: **PENDING**.
- Production security approval: **NOT GRANTED BY THIS DOCUMENT**.
