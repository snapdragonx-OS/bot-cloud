> **CURRENT-STATUS RECONCILIATION (2026-12-30):** This register contains historical blocker wording. Read [Decision Reconciliation and Reporting Baseline](decision-reconciliation-and-reporting-baseline-2026-12-30.md) and the [OWNER Decision Register](owner-decision-register.md) first. OD-007 key strategy/rotation mode is settled; OD-009 explicitly rejects backup/PITR for the current phase (remove backup/restore as a blocker); OD-018/ADR-025 policy is settled; OD-022 numeric retention periods are approved. These are implementation/evidence tasks only, not pending Owner policy decisions. Any row that says otherwise is superseded. Do not use this historical register as the current blocker list until its rows are individually reconciled to the current branch HEAD.

# Pre-Implementation Blocker Register

**Document ID:** REG-PREIMPL-001  
**Status:** IN REVIEW — foundation implementation in progress; mandatory readiness evidence and OWNER acceptance remain open  
**Version:** 0.5  
**Last updated:** 2026-12-29  
**Decision authority:** OWNER  
**Related records:** ADR-001 through ADR-023 (ADR-014 and ADR-017 are superseded historical records), PD-001 through PD-020, [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md), [Open Questions](open-questions.md), [Requirements Register](../requirements/requirements-register.md), [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md)

## 1. Purpose

This register consolidates unresolved decisions, technical validations, and readiness evidence that must be addressed before the foundation can be accepted and product-feature development can begin.

**Current-status authority:** use [Project Foundation Status — 2026-12-29](project-foundation-status-2026-12-29.md) and [Pre-Feature Foundation Completion Report — 2026-12-29](pre-feature-foundation-completion-2026-12-29.md) for the present implementation and execution status. Earlier G0 wording about conditions before the first source bootstrap is retained as historical gate context and must not be read as a claim that source code has not yet been created.

It is intentionally broader than a list of choices for the OWNER. Some items require an explicit OWNER decision; others require engineering research, a compatibility spike, account setup, or test evidence. A technical unknown must not automatically be turned into a product decision.

This register records the OWNER's 2026-12-26 foundation authorization and the technical decisions in ADR-022. It does not authorize BOT Private, BOT Grup, production WhatsApp rollout, or any other product-feature implementation.

## 2. Current approved boundaries

The following are treated as established inputs to this register:

- Bot Cloud is not an AI chatbot product.
- Bot Cloud must not persist inbound/outbound WhatsApp message bodies, complete provider event payloads, conversation transcripts, or persistent conversational memory.
- One dedicated Master Bot WhatsApp Business Number is the platform-wide sender. Its WhatsApp Business app remains active on an OWNER-controlled primary phone; Bot Cloud connects as a linked device through Baileys under ADR-018.
- The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot through a dedicated OWNER path.
- The OWNER identity is stored as a validated application identity; it is not hardcoded in source code and is not the shared platform sender.
- USERs use their own WhatsApp identities, mapped using Baileys JID/LID forms and controlled aliases, and are automatically enrolled on first valid interaction. They do not receive independent Bot Cloud sender numbers or WhatsApp accounts.
- Product roles are OWNER and USER only.
- WhatsApp is the product operations channel. The public web presence is an informational static website with no backend, dashboard, login, or private data.
- Foundation work must precede BOT Private, BOT Grup, and other product-feature implementation.
- Automated paid plans, subscriptions, payment gateway, billing, usage charging, and in-platform monetization are outside current implementation scope under PD-018. The OWNER handles any commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish that Bot Cloud is free.
- The active approved architecture baseline is recorded in ADR-001 through ADR-013, ADR-015, ADR-016, ADR-018, and ADR-019. ADR-014 and ADR-017 are superseded historical records. Baileys is the OWNER-selected transport; technical implementation and validation remain.

## 3. Gate definitions

The register separates four gates to avoid blocking all engineering on future product decisions.

### Gate G0 — Before the first foundation source-code bootstrap

All G0 blockers must be resolved or explicitly accepted as documented implementation constraints before creating application source code.

### Gate G1 — Before the first real Baileys WhatsApp integration test

All G1 blockers must be resolved enough to safely pair a controlled Master Bot account, receive socket events, identify senders, and send a controlled test response.

### Gate G2 — Before Foundation Readiness Gate acceptance

G2 items require implemented controls, test evidence, operational runbooks, and OWNER acceptance. A decision alone is not evidence of readiness.

### Gate G3 — Before public product launch or feature-specific implementation

G3 items concern legal/commercial readiness or product behavior that is intentionally deferred. They do not block foundation bootstrap unless the scope changes.

## 4. G0 — Must resolve before foundation source-code bootstrap

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G0-01 | Bootstrap authorization | RESOLVED: On 2026-12-26 the OWNER authorized foundation bootstrap after documentation reconciliation and G0 controls. Scope is limited to foundation shells and technical verification; product features and production WhatsApp use are excluded. | Implement only the approved foundation scope and preserve the G1/G2 production and readiness gates. | RESOLVED — OWNER authorization / ADR-022 |
| G0-02 | Package manager | RESOLVED: The OWNER selected npm Workspaces as the official package-manager/workspace baseline (ADR-019). pnpm is not selected. | Use npm Workspaces; maintain one committed root package-lock.json, use npm ci for clean/CI installs, and document the exact npm version policy and commands during bootstrap. | RESOLVED — OWNER decision / ADR-019 |
| G0-03 | Workspace layout and build order | RESOLVED: ADR-021 approves the workspace members and package responsibilities. npm scripts remain the approved orchestration mechanism; exact build order and scripts require implementation verification. | Implement only the ADR-021 workspace graph, dependency direction, and explicit root/workspace scripts; verify failure propagation. | RESOLVED — workspace design / ADR-021 |
| G0-04 | Repository structure | RESOLVED: ADR-021 defines the authoritative workspace layout and package responsibilities. | Implement and verify the approved layout; do not add unapproved workspace members or duplicate documentation locations. | RESOLVED — workspace design / ADR-021 |
| G0-05 | TypeScript and module format | RESOLVED at OWNER decision level: ESM for server workspaces, NodeNext module resolution/build output, explicit package exports, and separate Next.js bundler configuration are approved. | Keep the approved module baseline; complete OWNER-machine clean install and runtime import verification after pull. | OWNER decision approved; CI type-check and application builds pass on Node.js 26; local Windows verification pending |
| G0-06 | NestJS HTTP adapter | RESOLVED at OWNER decision level: NestJS NodeAdapter (`@nestjs/platform-node`) approved in ADR-023. Compatibility with the pinned NestJS 12.x version and required middleware remains unverified. | Run body parsing/limits, validation, errors, health, request ID, shutdown, and dependency compatibility tests; pin the compatible package. | OWNER decision approved; compatibility evidence pending |
| G0-07 | Test/lint/format standards | RESOLVED at OWNER decision level: Vitest + `@nestjs/testing` + ESLint flat config/typescript-eslint + Prettier + V8 coverage approved in ADR-023. GitHub Actions runs clean install, shared-package build, package/application type-checks, Vitest, lint, formatting, application builds, and a BullMQ PostgreSQL smoke test against the PostgreSQL 18 CI service. The OWNER confirmed CI green on 2026-12-29. | Add the remaining provider-event, security, load/recovery, and explicitly authorized end-to-end evidence; establish coverage reporting/thresholds only after a representative baseline. | Configured CI verified green per OWNER; broader foundation evidence pending |
| G0-08 | Process boundaries and active session lifecycle | OD-003 is explicit: an active logical session is not automatically expired by inactivity, process restart, or temporary WhatsApp disconnection; it remains active until manually deactivated or revoked. This does not authorize transcript storage or persistent conversational memory. A process restart may restore the linked-device transport, but it must not pretend that non-persisted message context was restored. | Verify manual deactivation/revocation and reconnect behavior. Preserve the no-transcript boundary; test API/worker startup, graceful shutdown, socket ownership, bounded drain, and health behavior. | Owner lifecycle decision recorded; implementation and OWNER-run evidence pending |
| G0-09 | Configuration contract | OD-007's shared auth-state encryption-key direction is retained. A local preflight now validates OWNER/Master Bot E.164 values, test database URLs, and the 32-byte key format; non-production API runtime requires TEST_DATABASE_URL and never falls back to DATABASE_URL. Local migrations require the direct endpoint to match the test database host/database. Baileys protocol logging is explicitly silent. | Complete OWNER-machine preflight and database migration verification; prove secrets/auth-state do not appear in source, logs, bundles, or CI artifacts; document shared-key compromise blast radius. | Safeguards implemented; local environment and security evidence pending |
| G0-10 | OWNER identity and recovery authorization | Resolved at decision level in ADR-022: `OWNER_WHATSAPP_NUMBER` is the authoritative OWNER identity; `MASTER_BOT_WHATSAPP_NUMBER` is the Master Bot sender. Only the configured OWNER number may authorize recovery. Number changes are made through deployment variables and redeployment. | Implement startup validation, international-number normalization, OWNER routing enforcement, and tests proving unconfigured senders cannot access OWNER actions. | OWNER decision resolved; implementation evidence pending |
| G0-11 | USER enrollment baseline | RESOLVED by PD-013: every valid first interaction from a non-OWNER sender automatically provisions the minimum USER account and enters the approved USER onboarding. | Implement and test automatic enrollment once, including duplicate socket-event delivery. Remaining account suspension, deletion, and recovery lifecycle is deferred to G3. | RESOLVED — OWNER decision |
| G0-12 | Identity model | PD-020 defines JID/LID identity use and optional phone aliases. A minimum logical identity model and uniqueness proposal are documented in the Foundation Engineering Baseline; pinned-version fixtures are still required. | Validate real Baileys event fixtures and OWNER identity mapping; approve exact identity lifecycle/alias rules before schema freeze. | Product rule approved; technical proposal documented; fixture validation pending |
| G0-13 | Minimum database model | The current Phase 1 Drizzle schema has been inventoried; OD-019 now approves one unique canonical bot identity for Master Bot and every OWN BOT, distinct USER-number and bot-number identities, final 1:1 cardinality (one USER to at most one OWN BOT), explicit `user_id → own_bot_id` ownership, and irreversible full OWN BOT data deletion on REVOKED. | Produce the physical ERD/data dictionary; reconcile all FK, cascade, unique, check, and index constraints against active migrations; map every bot-scoped DB/auth/runtime/cache/queue artifact for complete revocation; add PostgreSQL positive/negative tests and tenant-isolation evidence. | Owner decisions recorded in OD-019; engineering ERD, existing-row impact review, migration reconciliation, non-production verification, and tests remain pending |
| G0-14 | Data inventory and retention | A field-level draft inventory and lifecycle-based retention proposal are recorded in [Data Inventory and Retention Proposal](data-inventory-and-retention-proposal.md), based on the current Drizzle schema and approved architecture. No numeric retention period is approved. | Reconcile against all physical tables, queue schemas, provider integrations, and deployment data; complete engineering/security review; obtain explicit OWNER decisions for every retention category; then implement and test cleanup. | Draft inventory produced; reconciliation/review and separate OWNER retention approval pending |
| G0-15 | Message-processing boundary | Synchronous in-memory processing is approved by ADR-022. The OWNER explicitly accepts the initial-architecture risk that a process crash may lose in-flight message processing and that an outbound send/receipt may become ambiguous. No durable or ephemeral message-body handoff is authorized. Failures must remain explicit; an ambiguous delivery is UNKNOWN and must not trigger automatic resend. | Implement and verify clear failure/UNKNOWN reporting, then test latency, crash/restart, reconnect/redelivery, duplicates, side-effect idempotency, and ambiguous outbound outcomes. Preserve the accepted in-memory boundary; any change requires Owner approval. | OWNER risk acceptance recorded; technical evidence pending |
| G0-16 | Queue responsibility | Metadata-only BullMQ policy is approved. Proposed allowlisted job taxonomy, strict payload schemas, idempotency, and outbox boundary are documented in the Foundation Engineering Baseline. | Finalize schemas and prove persisted payloads contain only IDs/approved metadata; test retries, deduplication, and worker shutdown. | Policy resolved; design documented; implementation evidence pending |
| G0-17 | Security baseline | A draft threat inventory is recorded in [Foundation Security Threat Model](../security/foundation-threat-model.md), covering identity, authorization, Baileys sessions, AI/tool execution, outbound delivery, consent, data, queue, secrets, and operations. The model distinguishes approved boundaries from unverified controls. | Complete engineering/security review; verify field classifications and threat mitigations; add negative/adversarial tests; document residual risks and obtain explicit OWNER acceptance for material risks. | Draft threat model produced; review, implementation evidence, security tests, and OWNER risk acceptance pending |
| G0-18 | Foundation requirements | Initial OWNER-approved requirements are registered. The baseline identifies remaining process, configuration, identity, queue, security, and failure-mode requirements that need stable IDs and test mapping. | Complete atomic requirements and trace each to automated/manual acceptance evidence; do not mark design-only items complete. | In progress — requirements and traceability pending |

## 5. G1 — Must resolve before a real Baileys WhatsApp integration test

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G1-01 | Baileys transport selection | OWNER confirmed Baileys as the selected transport and instructed engineering to proceed without further provider evaluation. | No further transport-selection work. Continue with the technical implementation and safeguards in ADR-018. | CLOSED — OWNER decision |
| G1-02 | Master Bot number and primary-device ownership | OWNER confirms that a dedicated test WhatsApp Business account/number exists and is accessible. The actual number is not stored in the repository. The local pairing harness requires the configured test number and verifies the connected identity before reporting success. | OWNER must complete the linked-device pairing and confirm the dedicated test account remains separate from production. | OWNER availability confirmed; live pairing evidence pending |
| G1-03 | Primary phone and linked-device control | OWNER confirms access to the dedicated test account/device. The runbook now documents pairing, API shutdown, and stop conditions; device-loss and manual unlink/revocation behavior have not yet been exercised. | OWNER must verify linked-device pairing and manual revocation/re-pairing procedures using only the test account. | OWNER access confirmed; live security/recovery validation pending |
| G1-04 | Baileys package and pairing configuration | @whiskeysockets/baileys@7.2.4 is pinned. The local QR/pairing-code harness now loads the root .env, refuses production mode, checks pairing-code number against MASTER_BOT_WHATSAPP_NUMBER, verifies the connected account, and masks the displayed number. | OWNER must execute the QR or pairing-code flow on the dedicated test account and confirm a stable linked-device connection. | Harness implemented and CI-verified; live pairing evidence pending |
| G1-05 | Linked-device auth-state and key lifecycle | Encrypted database-backed auth-state persistence is implemented for OWN BOT and Master Bot. Legacy Master Bot multi-file state is migrated, decrypted, byte-for-byte verified, and removed from plaintext storage only after successful verification. Fixture tests cover migration, cleanup, unknown key-file fail-closed behavior, and concurrent key writes. Key rotation, restricted-access matrix, revocation, and controlled re-pairing remain unverified. | Complete key lifecycle/access-control design, session revocation procedure, and controlled re-pairing test. Any auth-state backup/restore mechanism requires a separately approved secure design; database backup/recovery remains deferred under G2-02. | Encryption and migration implemented/tested; lifecycle controls pending |
| G1-06 | Socket runtime and connection lifecycle | Master Bot startup/shutdown hooks, readiness/liveness, and bounded reconnect are implemented. Readiness now remains false and the transport is disconnected if the connected phone identity is mismatched or cannot be verified against MASTER_BOT_WHATSAPP_NUMBER. Baileys logs are silent. Cross-process single-session ownership is still unproven. | OWNER must verify ready/not-ready transitions, API restart recovery, and temporary disconnect/reconnect on the dedicated test account. Prove single-active-session ownership before multi-instance deployment. | Identity gate implemented and CI-verified; live runtime evidence pending |
| G1-07 | Ready-only inbound acceptance and stale-event rejection | FINAL OWNER DECISION (ADR-025): only new messages/commands received after the server and relevant bot runtime are fully ONLINE and READY may be processed. Even a syntactically valid command sent during downtime/disconnection/initialization is permanently invalid and must never be queued, persisted as an inbound receipt, replayed, caught up, or answered later. | Gate inbound callbacks before side effects; prove old/history-sync/offline-backlog/previous-socket-generation events—including valid prefixed commands redelivered after reconnect—are ignored; prove no DB receipt, BullMQ job, enrollment, tool execution, or delayed reply; prove new post-ready messages work. Verify group `.` prefix filtering separately. Ephemeral in-memory duplicate suppression while READY is optional. | OWNER decision approved; engineering implementation/evidence pending |
| G1-08 | Baileys sender identity | RESOLVED at product level by PD-020: use Baileys JID/LID identity forms and validated aliases; phone numbers are optional. Exact event shapes and alias mapping need fixture validation. | Versioned Baileys event fixtures and tests proving JID/LID values are preserved, scoped, mapped, and handled when a phone-number alias is unavailable or changes. | Product rule approved; technical test pending |
| G1-09 | OWNER first-contact behavior | RESOLVED at routing level by PD-012: a recognized OWNER is routed to a dedicated OWNER path instead of normal USER onboarding. OWNER commands, menu, help, and permissions remain unspecified but are not blockers for technical socket-event/identity tests. | Implement and test role-based routing. Design detailed OWNER commands after foundation or before OWNER operational tools are implemented. | Routing decision approved; detailed OWNER path deferred |
| G1-10 | Supported inbound message types and OWNER-led testing | Text and supported button/menu replies are accepted. Private-chat messages outside the current processing scope (including common media, location, contact, and other unsupported event types) now receive an explicit unsupported-type response; automated coverage includes an audio-message case. OWNER performs the real WhatsApp message-type matrix. | OWNER must exercise the supported/unsupported message types listed in the runbook and report pass/fail. No live tests have been performed by engineering. | Explicit handling implemented and CI-verified; OWNER-run test matrix pending |
| G1-11 | Outbound delivery and failure reporting | OD-005 is resolved: the Owner selected no automatic retry and requires clear information for every failed delivery. Provider timeout and ambiguous outcomes must not trigger automatic resend; classify them as UNKNOWN when delivery cannot be established. | Implement a content-free outbound state model, capture provider message IDs/status where available, surface failures with bounded diagnostic reasons, and test that no automatic retry/resend occurs. Manual resend/recovery remains undefined and requires Owner approval. | Owner policy approved; implementation and tests pending |
| G1-12 | WhatsApp Business App messaging safeguards | User expectations/consent, opt-out handling, anti-spam restrictions, account restrictions, and limits on automated interactions must be reflected in the integration contract. Cloud API message-template assumptions must not be copied into the Baileys design. | Document and test consent, opt-out, rate limiting, and prohibited/bulk behavior as production operational safeguards. This is not a provider-selection task and does not block foundation engineering; applicable platform terms and legal obligations must be respected before production use. | Production operational readiness |
| G1-13 | Test versus production account | RESOLVED: use a dedicated test WhatsApp Business account/number with isolated credentials and auth state. Production session credentials must never be reused in development or test. | Provision and verify separate test and production configuration boundaries before pairing. | RESOLVED — OWNER decision / ADR-022 |

## 6. G2 — Must resolve before Foundation Readiness Gate acceptance

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G2-01 | Neon environments | Development/test/production project or branch structure, database roles, connection limits, pool sizes, and migration permissions are not finalized. | Environment topology and least-privilege connection matrix; repeatable creation/reset process for test environments. | OWNER decision + engineering |
| G2-02 | Database loss and fresh-start recovery | RESOLVED BY OWNER (OD-009, 2026-12-29): no scheduled backup, PITR, or independent backup storage in the current phase. If the primary DB is lost, provision a new PostgreSQL DB, initialize from authoritative schema/migrations, and require users to re-register/reconnect; old DB contents are permanently lost. | OWNER reports repeated successful tests of bootstrap from a new PostgreSQL database, schema/migration initialization, and application reconfiguration. The decision is based on this prior test experience. Record the verification as OWNER-REPORTED / OWNER-VERIFIED; do not schedule the same bootstrap test again as an open engineering task. Maintain an operational note that old data is permanently lost and users must re-register/reconnect. | OWNER decision approved; repeated bootstrap/configuration tests reported completed by OWNER (2026-12-29). No independent re-run by this remediation branch is claimed. |
| G2-03 | Hostless deployment topology | Exact app/worker/site resources, region, instance sizing, scaling, health-check paths, domains, deployment commands, and rollback behavior are not selected. | Deployment diagram, resource sizing, configuration map, and non-production deployment evidence. | OWNER decision after technical evaluation |
| G2-04 | CI and deployment authority | RESOLVED: GitHub Actions is the CI authority; Hostless is the CD/deployment authority. The configured GitHub Actions CI is green per OWNER confirmation on 2026-12-29. It includes pull-request and push triggers for the configured branches and cancels superseded runs for the same branch. Hostless CD and repository branch-protection rules are not verified. | Configure required status checks, Hostless deployment triggers, and rollback behavior; verify there is one deployment authority. | CI implemented and verified; CD/branch protection evidence pending |
| G2-05 | Public website scope | RESOLVED by PD-017 / ADR-015: the website is informational only, static, and has no backend, dashboard, account, login, or private data. The NestJS backend remains part of the WhatsApp platform, not the website. | Validate static export and Hostless Sites deployment. Define approved public pages, copy, SEO, contact link, language, and legal content before public release. | Product scope approved; website content and deployment test pending |
| G2-06 | Observability | Logging, metrics, tracing, error reporting, alert provider, access control, retention, and alert recipients are not selected. Message contents and secrets must remain excluded. | Observability design, redaction tests, retention schedule, and alert/runbook evidence. | OWNER decision + technical design |
| G2-07 | Reliability targets | Required availability, event-processing latency, response latency, peak inbound volume, concurrency, queue backlog tolerance, and recovery targets are not defined. | Baseline NFR targets and repeatable load/soak tests proportionate to the initial expected workload. | OWNER decision |
| G2-08 | Queue compatibility and capacity | Official BullMQ v6 documentation confirms a native PostgreSQL backend (`createPostgresBackend`) for PostgreSQL 13+ with the `pg` driver, schema migrations, and a dedicated `LISTEN` connection. CI now installs BullMQ 6.8.0 and pg 8.16.3, applies BullMQ migrations, enqueues a job, and verifies a Worker processes and returns the expected result on isolated PostgreSQL 17. This verifies the basic Node.js/PostgreSQL integration without Redis. Neon-specific connection limits/latency, production pool sizing, retries under failure, shutdown, and application worker integration remain unverified. | Pin BullMQ/pg as worker runtime dependencies after the queue job contract is approved; test retries, shutdown, idempotency and connection budgets against non-production Neon; benchmark expected workloads. | PostgreSQL 17 smoke test green; Neon/capacity and production worker integration pending |
| G2-09 | Alibaba reasoning/tool capability | RESOLVED at product level by PD-016 / ADR-016: AI only reasons about current input and selects/operates authorized tools; it is not a chatbot and has no persistent memory. Exact Alibaba API/model/region and minimum structured tool-selection capability remain open. | Select and test a live Alibaba model/API for the minimum structured reasoning/tool-selection capability required by Bot Cloud; verify region, rate limits, price, data-handling terms, and provider contract compatibility. A mock remains necessary for deterministic tests but does not replace the live integration test. | Product scope approved; live provider validation pending |
| G2-10 | Third-party AI data processing | AI receives only the current input and minimum context needed to reason and select tools. No full WhatsApp history, transcript, or persistent memory is sent. The provider may still process request data under its own terms. | Verify the selected Alibaba service's region, retention, logging, stateful features, and applicable data-processing terms before sending real USER content; use synthetic test input for validation. | Technical/privacy validation + OWNER review |
| G2-11 | Secrets governance | Hostless Secrets is selected, but per-environment separation, which app receives which secret, who may view/edit them, rotation cadence, and incident response are not documented. | Secret ownership matrix, least-privilege injection, rotation and compromise runbook. | Security design |
| G2-12 | Cost guardrails | Expected monthly cost ceilings and alerts across Hostless, Neon, WhatsApp connectivity/usage, and Alibaba are not established. | Initial operating budget, usage assumptions, alert thresholds, and scale-up approval process. | OWNER decision |
| G2-13 | Test coverage | CI currently passes 121 automated tests across 24 test files, including six PostgreSQL integration tests. Coverage reporting/thresholds, provider-event fixture breadth, negative security tests, load/recovery tests, and live end-to-end tests remain incomplete. | Define and approve measurable coverage/exit criteria; add the remaining technical test suites and evidence without running real WhatsApp E2E before its separately authorized stage. | Existing CI evidence green; quantitative criteria require OWNER approval |
| G2-14 | Data deletion and audit metadata | Account/identity deletion, operational metadata deletion, security event retention, and audit-record access are not specified. | Lifecycle and retention matrix for all persisted platform data; tests for deletion and legal/operational exceptions. | OWNER decision + privacy/security review |
| G2-15 | Production support | Alert ownership, incident severity, escalation, provider outage response, status communication, and manual recovery responsibilities are not documented. | Basic operations runbook and OWNER escalation flow. | OWNER decision |

## 7. G3 — Deliberately deferred until after foundation or before public launch

These topics should not block the initial foundation bootstrap unless the OWNER explicitly moves them into scope.

| ID | Area | Deferred question | When required |
|---|---|---|---|
| G3-01 | BOT Private | Feature catalogue, first feature, configuration, commands, interaction flows, and feature-specific acceptance criteria. | Before BOT Private implementation. |
| G3-02 | BOT Grup | Desired group experience, OBA eligibility, Groups API access, group limits, supported message types, and alternatives if unavailable. | Before BOT Grup architecture/implementation. |
| G3-03 | Product onboarding | Complete returning-user flow, invalid input, cancel/back/restart, timeout, account recovery UX, and post-selection behavior. | Before onboarding product implementation. |
| G3-04 | Media and files | Which media types are supported, download/processing rules, temporary file storage, object storage provider, retention, and size limits. | Before any media/file feature is approved. |
| G3-05 | Messaging beyond service replies | Proactive message use cases, templates, opt-in collection, opt-out, localization, and business-initiated campaign constraints. | Before scheduled/proactive messaging features. |
| G3-06 | Automated commercial/payment features | Paid plans, subscriptions, payment gateway, automated billing, quota/usage charging, refunds, invoices, and in-platform monetization are excluded from current implementation scope under PD-018. The OWNER handles commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish a free product or free tier. | No implementation is required now. Revisit only if the OWNER later approves automated commercial functionality. |
| G3-07 | Legal and public-facing policy | Privacy notice, terms of service, consent language, data-controller/processor responsibilities, and country-specific compliance review. | Before public launch and collection/processing of real user data. |
| G3-08 | Public website content | Public product pages, explanation copy, language strategy, visual design, SEO, legal/footer content, contact details, and Master Bot click-to-chat link. | Before public website release; there is no dashboard or website backend. |
| G3-09 | User support | User-facing support process, complaint handling, number changes, account recovery, and service notices. | Before public release. |

## 8. Additional inconsistencies and design risks to resolve

1. **OWNER versus USER routing:** Resolved at product level. A recognized OWNER enters a dedicated OWNER path; an unknown valid non-OWNER sender is automatically enrolled as USER. Detailed OWNER commands remain open.
2. **Baileys implementation and BOT Grup:** OWNER selected Baileys 7.2.4 as the linked-device baseline and instructed engineering to proceed without further provider evaluation. Baileys is unofficial. Applicable platform terms and legal obligations must be respected before production; this is a production operational consideration, not a transport-selection gate or a reason to stop foundation engineering. BOT Grup requires direct group-capability tests against the pinned Baileys release.
3. **No message storage versus asynchronous jobs:** BullMQ's PostgreSQL backend persists job data. A message-processing design cannot rely on a durable job containing the message body. This needs a tested architecture, not just a logging convention.
4. **Website versus platform backend:** The public website has no backend. The NestJS backend remains necessary for the Baileys socket, identity, routing, reasoning, tools, and message delivery.
5. **AI use boundary:** AI is limited to reasoning about current input and selecting/operating tools. Do not build chat-first behavior, persistent context, or product-specific tools before their feature specifications are approved.
6. **Operational metadata versus privacy:** Event IDs, delivery metadata, sender identity, security logs, and diagnostics may be retained only for defined purposes and periods. "No message archive" does not mean unlimited metadata retention.
7. **Queue approval versus workload evidence:** BullMQ PostgreSQL is an approved starting decision, but compatibility, throughput, listener capacity, and actual need still require testing.

### Historical recommendation for H — CI/CD and database recovery

The CI/CD portion below has been superseded by the OWNER-approved decision in ADR-022. The backup/recovery recommendation below is superseded by final OWNER decision OD-009 (2026-12-29): no database backup/PITR for the current phase. The numeric recovery targets below are historical proposals only; they are not approved and must not be implemented.

**CI/CD recommendation**

- Use **GitHub Actions for CI**: run format/lint checks, TypeScript type-check, unit tests, integration/contract tests, and build on every pull request and on pushes to main.
- Require the relevant CI status checks to pass before a pull request can merge into main. Keep deployment out of GitHub Actions initially to avoid a second deployment authority.
- Use **Hostless for CD/deployment**: connect the repository so changes merged/pushed to main trigger deployment; use Hostless pull-request review apps/previews for isolated review. Promote the tested main build to production and use Hostless rollback when a deployment fails.
- Store CI-only test credentials in GitHub Actions secrets only when unavoidable; keep production runtime secrets in Hostless Secrets. CI must never receive production tokens or the real Master Bot credentials.

**Database recovery recommendation**

- Enable Neon point-in-time/branch restore with at least a 7-day history target if the selected plan supports it and the cost is acceptable.
- In addition, schedule a daily encrypted database backup to storage independent from Neon (an S3-compatible provider may be selected later), retaining 30 days. This protects against account/project-level failure and provides an independent copy.
- Perform a monthly restore drill into a separate non-production branch and verify schema migrations and identity/configuration integrity.
- Proposed initial service objectives for OWNER review: **RPO <= 24 hours** and **RTO <= 4 hours**. These are recommendations, not approved service commitments; adjust after a restore test and cost review.
- Exclude message bodies, complete provider event payloads, AI prompts/responses, and conversation history from all backups because they must never be stored in the platform database under ADR-012/ADR-016.

The CI/CD responsibility split is approved by ADR-022. Database backup/PITR is declined for the current phase under OD-009. G2-02 now tracks fresh-database bootstrap and user re-onboarding verification, not a restore test.

## 9. Recommended execution order

1. Complete the remaining G0 engineering work. G0-01 authorization, G0-03/G0-04 workspace design, and the OWNER identity/message-processing policies are resolved by the OWNER and ADR-021/ADR-022. Prioritize implementation evidence, remaining technical contracts, data model, and security requirements.
2. Start only the approved foundation bootstrap scope after G0 is closed.
3. Complete a controlled Baileys linked-device test, including pairing, auth-state protection, JID/LID mapping, reconnect, idempotency, and group capability tests.
4. Resolve G2 with non-production deployment, recovery, security, performance, and repeatable test evidence.
5. Obtain explicit OWNER acceptance of the Foundation Readiness Gate.
6. Only then begin deferred product discovery and implementation under separate feature approvals.

This sequence does not require BOT Private or BOT Grup feature decisions before the foundation is built.

## 10. External references for technical verification

- Baileys v7.2.4 release: https://github.com/WhiskeySockets/Baileys/releases/tag/v7.2.4
- Baileys security policy: https://github.com/WhiskeySockets/Baileys/security
- WhatsApp Terms for WhatsApp Business App: https://www.whatsapp.com/legal/WhatsApp-Terms-for-WhatsApp-Business-App
- NestJS HTTP adapters: https://docs.nestjs.com/techniques/performance
- Hostless overview and deployment capabilities: https://docs.hostless.cloud/overview
- Hostless Git deployment and rollback: https://docs.hostless.cloud/app/deployments
- Hostless pull-request review apps: https://docs.hostless.cloud/app/review-apps
- GitHub Actions workflow triggers: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- GitHub required status checks: https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
- Hostless app runtime contract: https://docs.hostless.cloud/app/overview
- Hostless workers: https://docs.hostless.cloud/app/workers
- Hostless health checks: https://docs.hostless.cloud/app/healthcheck
- Hostless Secrets: https://docs.hostless.cloud/app/secrets
- Neon branching: https://neon.com/docs/introduction/branching
- Neon instant restore: https://neon.com/docs/postgres/backup-restore/branch-restore
- Alibaba Model Studio regions and service deployment scope: https://www.alibabacloud.com/help/en/model-studio/regions/
- Alibaba Model Studio API keys: https://www.alibabacloud.com/help/en/model-studio/get-api-key
- Alibaba Model Studio data retention policy: https://www.alibabacloud.com/help/en/model-studio/data-retention-policy

## 11. Approval and status

- **Audit finding:** The repository has approved high-level technology and product boundaries, but implementation-level contracts and testable foundation requirements are incomplete.
- **Register status:** IN REVIEW — OWNER decisions recorded; engineering evidence and remaining gates pending.
- **Decision status:** This register does not approve any new product behavior or change ADRs.
- **Code authorization:** Conditional foundation bootstrap authorization recorded by OWNER on 2026-12-26; execution is blocked until all G0 blockers are closed.
- **Implementation status:** Conditional foundation bootstrap authorization; source implementation must not start until G0 is closed.


## 12. OWNER decisions recorded on 2026-12-26

The following decisions are authoritative and must be applied across implementation and documentation:

- Conditional foundation bootstrap authorization is recorded. It becomes executable only after all G0 blockers are closed. Scope, once executable, covers foundation bootstrap only.
- OWNER and Master Bot identities are configured through `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER`; changing either number requires deployment configuration update and redeployment.
- Current WhatsApp message content is processed synchronously in process memory. BullMQ is metadata-only.
- Metadata retention must follow a minimization-first recommendation, but proposed periods require separate OWNER approval.
- WhatsApp integration testing uses a separate test number/account and isolated auth state.
- OD-009 is APPROVED: no database backup/PITR in the current phase; catastrophic database loss uses fresh-database bootstrap and user re-onboarding. G2-02 remains open only for engineering verification of that approved fresh-start procedure.
- GitHub Actions owns CI; Hostless owns CD; preview deployments are conditional on platform support.
- Repository/workspace layout follows ADR-021. No unapproved workspace members, duplicate package responsibilities, or miscellaneous root-level documents.

**Authorization boundary:** Do not implement BOT Private, BOT Grup, production WhatsApp operations, automated billing, or any deferred product feature under this authorization. Baileys transport selection is closed by OWNER decision; continue implementation and technical validation.

## OWNER decision — inbound message availability (2026-12-29)

ADR-025 is the authoritative final decision for G1-07. Remove the previously proposed PostgreSQL metadata-only inbound receipt design and its retention/cleanup work from scope. The server/bot readiness gate must reject inbound events before any side effect. No inbound backlog, replay, catch-up, or delayed response is allowed. A message received while unavailable remains invalid permanently, including after the server restarts. This applies to Master Bot and all OWN BOTs.
