> **STATUS RECONCILIATION — 2027-01-01:** This is a historical foundation-readiness plan, not the current implementation-status report. It contains pre-bootstrap and pre-integration statements that are no longer accurate for the current repository HEAD. Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source-confirmed work items and [Branch Implementation Audit and Documentation Reconciliation](branch-implementation-audit-reconciliation-2027-01-01.md) for exact-HEAD implementation/CI reconciliation. The approved product and security gates in this document remain constraints unless superseded by an approved decision. Do not treat the old checklist as proof that its listed components are absent.

# Foundation Engineering and Readiness Plan

**Document ID:** PLAN-FOUNDATION-001  
**Status:** IN PROGRESS — foundation implementation exists; Foundation Readiness Gate remains OPEN  
**Version:** 0.3  
**Decision owner:** OWNER  
**Last updated:** 2027-01-01 (status reconciliation)  
**Related decisions:** ADR-001 through ADR-022; ADR-014 and ADR-017 are superseded historical records  
**Related roadmap:** [Discovery Roadmap](discovery-roadmap.md)

## 1. Purpose and sequencing rule

Bot Cloud follows a **foundation-first** development sequence.

The platform foundation must be built, integrated, tested, documented, and accepted before product feature development begins. BOT Private capabilities, BOT Grup capabilities, and other user-facing feature modules are intentionally deferred until the Foundation Readiness Gate in this document is passed.

Choosing the first BOT Private feature or finalizing the entire future feature catalogue is **not a prerequisite for foundation engineering**.

This plan does not authorize product feature implementation. It defines the work and evidence required to establish a stable platform base. The detailed checklist is the engineering execution baseline. Each technical acceptance test must produce evidence; the OWNER retains acceptance authority for the Foundation Readiness Gate.

## 2. Scope boundary

### Included in foundation engineering

- Repository and workspace bootstrap.
- Native local development environment on Windows/Node.js; no local Docker or Docker Compose.
- Public Next.js informational website shell built as static output; no website backend, dashboard, user login, or website database.
- NestJS backend and Baileys socket-runtime application shell.
- Background worker process using the approved BullMQ PostgreSQL backend.
- Shared TypeScript contracts, configuration, and validation conventions.
- Neon development/test environment separation and controlled schema migrations.
- Core platform concepts required for safe operation: Baileys JID/LID sender identity, OWNER-specific routing, automatic USER enrollment on first valid interaction, ownership boundaries, tenant isolation, and bot-routing interfaces.
- Baileys linked-device transport using the approved two-number model. The Master Bot WhatsApp Business app remains on the OWNER-controlled primary phone, and the Bot Cloud runtime connects as a companion device. Baileys is the OWNER-selected transport. Implement the linked-device connection and validate QR/pairing, encrypted auth-state, socket events, reconnect, JID/LID identity, and group capabilities.
- Alibaba AI provider adapter boundary and a provider contract test; provider-specific code stays isolated and configurable.
- Hostless deployment layout, environment configuration, and Docker/container build at deployment runtime only.
- Logging, health checks, test automation, security controls, and operational documentation.

### Explicitly deferred

- BOT Private product capabilities and feature catalogue implementation.
- BOT Grup product capabilities and group-specific interaction implementation.
- Full product onboarding and detailed user-facing workflows beyond the approved entry-point contract.
- Notes, reminders, media processing, calendar, and other product feature modules (deferred until approved).
- Any internal message archive, chat transcript store, or persistent conversational-memory subsystem; these are outside the approved platform boundary.
- Automated paid plans, subscriptions, payment gateways, billing, quota/usage charging, refunds, and in-platform monetization are excluded from current implementation scope under PD-018. The OWNER may handle commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish a free product or free tier; revisit automation only after an explicit OWNER-approved scope change.
- Object storage implementation until a required foundation or approved feature needs persistent binary assets.
- A second AI provider and nonessential agent-orchestration framework.

A technical smoke test or mock used to validate an integration is not considered a released product feature.

## 3. Foundation workstreams

### F1. Repository and developer workflow

- Use npm Workspaces as the approved package-manager/workspace baseline under ADR-019 and maintain one root package-lock.json.
- Implement the exact workspace members and package responsibilities approved in ADR-021: apps/api, apps/worker, apps/website, packages/server-core, packages/contracts, packages/database, and packages/config.
- Use root and workspace npm scripts without Turborepo. Implement explicit dependency-aware build/test order against the approved ADR-021 graph and verify failure propagation.
- Establish the proposed ESM + NodeNext server TypeScript settings, with a separate Next.js bundler configuration, then prove clean build/runtime compatibility on Node.js 26 and NestJS 12. See [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md).
- Use the proposed Vitest + ESLint/typescript-eslint + Prettier baseline only after OWNER confirmation; establish type checking, test conventions, build scripts, and dependency/version pinning.
- Establish Git ignore rules, example environment files with placeholders, and secret-handling conventions.
- Verify the project can be installed, checked, tested, and built natively on Windows without Docker.

**Evidence:** A clean checkout can install dependencies and run all local verification commands without Docker.

### F2. Application process boundaries

- Establish the Next.js static informational website shell and verify its output does not require a request-time application server.
- Establish the NestJS API/socket runtime application shell.
- Establish the BullMQ worker process using shared domain packages.
- Establish explicit module boundaries and dependency directions.
- Keep business/domain modules independent from Next.js transport code, Baileys-specific event types, and Alibaba SDK types.
- Verify the backend and worker can run independently while sharing the same domain contracts.

**Evidence:** All three process types build and start; health checks work; the backend and worker share packages without circular dependencies.

### F3. Configuration and runtime secrets

- Define typed, validated environment configuration for web, API, and worker processes.
- Separate local, test, and deployed environment configuration.
- Use untracked local environment files containing actual development values; commit only placeholder examples.
- Use Hostless environment variables and built-in Secrets for deployed credentials.
- Keep secrets out of Git, browser bundles, build artifacts, and logs.
- Verify separate pooled and direct Neon connection strings are configured for their distinct uses.

**Evidence:** Missing or malformed required configuration fails safely at startup, and secret checks find no committed credentials.

### F4. Database and persistence baseline

- Create separate Neon development/test data environments; never use production data as a normal development database.
- Define migration ownership, review, execution, and rollback/forward-recovery procedures.
- Establish the minimum platform schema only after the foundational identity and ownership contracts are agreed.
- Define records needed for OWNER, USER, Baileys identities, shared sender configuration, linked-device session metadata, and routing references.
- Define tenant-isolation rules and test them at the data-access boundary.
- Do not persist inbound/outbound WhatsApp message bodies, complete provider event payloads, chat transcripts, or persistent conversational memory in application tables.
- Define only the minimum durable account/configuration/identity/routing records and justified operational metadata, with a purpose and retention period for each field.
- Ensure transient message content never enters database rows, persisted BullMQ job payloads, logs, traces, metrics labels, or error dumps.
- Do not model BullMQ's internal bullmq schema in Drizzle; BullMQ owns it.

**Evidence:** A clean development database can be migrated from zero, tested, and reset without touching production. Cross-USER data access tests demonstrate isolation.

### F5. WhatsApp integration foundation

- Proceed with the OWNER-selected Baileys transport. Do not reopen provider selection; complete the technical integration and security safeguards.
- Keep the dedicated Master Bot WhatsApp Business app active on an OWNER-controlled primary phone. Connect the Bot Cloud runtime as a linked/companion device through the exact pinned package baseline, @whiskeysockets/baileys@7.2.4.
- Pin the exact Baileys version and commit the package-manager lockfile. Do not use floating dependency ranges, the latest tag, an unverified fork, or a development branch.
- Implement the QR/pairing setup as a protected OWNER-only operation. QR codes and pairing codes must be short-lived and must never be shown to ordinary USERs or written to logs.
- Design encrypted persistent Baileys authentication-state storage. Keep encryption keys in Hostless Secrets, restrict auth-state access to the WhatsApp runtime, and define logout, session revocation, and controlled re-pairing procedures. Any auth-state backup/restore mechanism requires a separately approved secure design; it is not implied by the deferred database backup/recovery decision (G2-02).
- Keep Baileys behind a platform-owned WhatsApp transport interface. Domain modules must not import Baileys-specific types or depend directly on its SDK.
- Resolve inbound sender identities using Baileys JID/LID forms. Preserve exact identifiers and their type/scope; phone numbers are optional aliases and must not be the sole canonical identity key. Store controlled OWNER/USER identity mappings in the application database.
- Define socket-event normalization, online/readiness gating, group command-prefix filtering, history-sync rejection, stale-event rejection, reconnect behavior, and safe outbound delivery handling. Any duplicate suppression for inbound events is bounded in-memory and scoped to the active READY process/socket generation; no durable inbound receipt or cross-restart idempotency is allowed.
- Keep message bodies, media, history-sync content, and complete provider event objects transient. Do not persist inbound WhatsApp message IDs, event receipts, or inbound idempotency metadata. Persist only independently justified platform metadata and outbound delivery outcomes; ADR-025 prohibits durable inbound receipts regardless of message-content minimization.
- Keep the OWNER's personal WhatsApp identity separate from the Master Bot shared sender. Recognized OWNER -> dedicated OWNER path; unknown valid non-OWNER sender -> automatically provision the minimum USER account and enter the approved USER onboarding.
- Establish outbound message composition, provider-error normalization, rate-limit handling, and delivery metadata collection where the transport provides it.
- Validate one-to-one interactive UI behavior required by the click-first UX, including menus, buttons, selection lists, and interactive responses.
- Validate group receive/send behavior, participant events, and required group capabilities separately before BOT Grup is approved. Do not assume group support from the transport selection alone.
- Validate compatibility with the approved Node.js 26 LTS runtime and Hostless deployment environment before production.

**Evidence:** A controlled Master Bot WhatsApp Business account pairs successfully with the Bot Cloud runtime using the pinned Baileys version; the connection survives restart and recovers through the documented reconnect procedure; auth state is encrypted and access-controlled; JID/LID identity mapping works; OWNER traffic routes to the OWNER path; a new non-OWNER sender is automatically enrolled once; events received before readiness or during downtime are never processed after recovery; only new events received during READY may enter the synchronous path; duplicate suppression while READY is ephemeral only; outbound delivery works; group capabilities are documented; and no inbound message ID/receipt, message body, media, auth state, or complete provider event object is persisted or exposed in observability.

### F6. Queue and asynchronous processing foundation

- Integrate BullMQ 6.x and @nestjs/bullmq 12.x with the approved Neon PostgreSQL backend.
- Use Neon's direct, non-pooled connection for the BullMQ backend because of LISTEN / NOTIFY.
- Bound pg.Pool instances and account for dedicated listeners against Neon connection limits.
- Verify worker startup, graceful shutdown, retries, delayed jobs, backoff, deduplication, and job failure visibility.
- Use idempotent processors.
- Establish a transactional-outbox pattern for business transactions that must reliably schedule follow-up work.
- Process current WhatsApp message content synchronously in process memory. BullMQ is limited to durable metadata-only background jobs unrelated to deferred inbound messages; no durable or ephemeral message-body handoff is authorized. Under final OWNER decision ADR-025, accept inbound events only after the server and bot runtime are fully ready. Messages received during downtime, disconnection, initialization, or shutdown are invalid permanently: do not enqueue, persist inbound receipts, replay, catch up, or send delayed replies after recovery. Reject history-sync/offline backlog and prior socket-generation events; fail closed when freshness cannot be verified. Optional duplicate suppression while ready is bounded in-memory only. Measure crash/reconnect behavior, stale-event rejection, and outbound ambiguity. If acceptance criteria fail, stop and request a separately reviewed decision.
- Benchmark representative technical jobs; retain Redis/Valkey only as a future fallback if the measured requirement justifies it.

**Evidence:** Queue integration tests pass against a non-production Neon branch; connection budgets and failure/retry behavior are documented. Persisted job payloads contain only allowlisted identifiers and metadata. No message-body handoff/store is introduced. Crash loss, provider redelivery, duplicate side effects, and ambiguous outbound outcomes are tested and documented.

### F7. AI provider foundation

- Define the minimum provider-neutral contract for current-input reasoning and structured tool-selection/execution results. Streaming is not a foundation requirement unless later justified.
- Implement and test the live Alibaba adapter behind the internal provider interface for the selected minimum reasoning/tool-selection capability.
- Keep provider ID, model ID, endpoint, region, generation settings, and credentials external to business logic.
- Choose and validate the exact Alibaba API surface, model, region, and SDK for the initial integration test.
- Add a mock provider and contract tests to demonstrate that domain logic does not depend on Alibaba.
- Test only current-input reasoning and structured tool-selection capabilities. Do not implement a chatbot conversation loop, persistent memory, or product-specific tools/features.
- Do not add a second provider or LangGraph unless a concrete foundation requirement justifies it.

**Evidence:** The live Alibaba adapter passes contract tests for the approved reasoning/tool-selection capability and can be replaced by a mock without changes to authorization or domain rules.

### F8. Hostless deployment foundation

- Verify Hostless resource types and define the initial deployment mapping for the static informational website, NestJS API/socket runtime, and worker. The website is a static Site; only the platform API/socket runtime and worker are server-side processes.
- Define build and start commands, runtime versions, health checks, ports, environment variables, and deployment configuration.
- Keep Docker/container image build and execution inside the Hostless deployment/runtime process; do not require Docker locally.
- Verify Hostless can reach Neon using the correct pooled and direct connections.
- Verify Hostless Secrets injection, deploy, restart, logs, and rollback behavior.
- Define development/test and production service separation.

**Evidence:** The static website is deployed and served without a backend; the non-production API/socket runtime and worker run separately with health checks and reach their required dependencies.

### F9. Security, reliability, and operations

- Verify socket/session integrity and reject invalid requests.
- Enforce OWNER/USER ownership and tenant isolation in backend boundaries.
- Apply input validation, safe error responses, rate limits, and abuse safeguards at the foundation boundary.
- Define logging that avoids unnecessary message content, credentials, and personal data.
- Establish request correlation and job correlation identifiers.
- Establish health/readiness endpoints, error reporting, basic metrics, and alert thresholds.
- Define secret rotation and incident procedures for the selected services. Database backup, restore, and disaster recovery remain deferred under G2-02; Baileys auth-state must remain encrypted and access-restricted, with session revocation and controlled re-pairing documented.
- Define expected baseline availability, response latency, volume, and connection capacity before production sizing.

**Evidence:** Security and recovery tests are documented and pass for the foundation scope; operational runbooks exist.

### F10. Automated verification and documentation

- Establish unit, integration, end-to-end, and contract-test layers.
- Run formatting, lint, type checks, tests, and builds in CI.
- Test the complete foundation path with fixtures and test credentials:
  Baileys live socket event -> server/runtime READY gate and active socket-generation freshness validation (ADR-025) -> early event filtering (for group chats, ignore ordinary chat unless it begins with the configured `.` command prefix) -> reject history-sync/offline backlog/stale or ambiguous events -> JID/LID identity resolution -> OWNER route or automatic USER enrollment -> transient current-input reasoning -> authorized tool registry -> outbound WhatsApp adapter. A syntactically valid command is still permanently invalid if it was sent while the server/runtime was OFFLINE, STARTING, STOPPING, disconnected, or not READY. Reject before identity resolution, enrollment, database writes, queue insertion, or other side effects. Never create durable inbound idempotency receipts or replay inbound work; optional duplicate suppression while READY is in-memory only. Synchronous processing is the approved initial path; any change requires a separately approved ADR. Persist no message body, media, complete provider event object, prompt, or model response as conversation history.
- Maintain a traceability link from architectural decisions to foundational requirements and tests.
- Document local setup, deployment, environment variables, migrations, recovery, and troubleshooting.

**Evidence:** CI passes on a clean checkout, and the foundation smoke test is repeatable from documented instructions.

## 4. Foundation Readiness Gate

Product feature development may begin only after all mandatory criteria below are satisfied and the OWNER explicitly accepts the gate.

- [ ] All foundational ADRs and implementation choices are internally consistent; remaining proposals are either approved or explicitly excluded from the foundation.
- [ ] Repository bootstrap uses the ADR-021 workspace members and npm Workspaces with a committed root package-lock.json; clean installation with npm ci, explicit root/workspace npm scripts, TypeScript module configuration, lint, type-check, test, and build workflows are stable. Required task order is explicit and does not depend on a dedicated task orchestrator.
- [ ] Static informational website exports and deploys without a website backend; API/socket runtime and worker process shells build and start independently.
- [ ] Local development works on the native Windows/Node.js environment without Docker.
- [ ] Non-production Neon environment, schema migration workflow, and tenant-isolation tests are verified.
- [ ] BullMQ PostgreSQL backend works with a direct Neon connection; pool/listener budgets, retries, shutdown, and idempotency are verified, and persisted job payloads exclude message content.
- [ ] The synchronous in-process socket event path is demonstrated; offline/STARTING/STOPPING/disconnected events, old socket-generation events, history-sync/backlog, and provider redelivery after reconnect are rejected permanently; only new events received after READY are processed. Duplicate suppression while READY is memory-only. No inbound queue, receipt, replay, catch-up, or delayed response is created. Ambiguous outbound outcomes meet their separate acceptance criteria.
- [ ] The dedicated Master Bot WhatsApp Business app remains on the OWNER-controlled primary phone and the Bot Cloud runtime pairs as a linked device using the exact @whiskeysockets/baileys@7.2.4 baseline. Encrypted auth-state persistence, session recovery/revocation, JID/LID normalization, history-sync filtering, duplicate-event handling, controlled outbound delivery, and available delivery metadata pass tests without persisting message bodies or complete provider event payloads.
- [ ] The OWNER's separate personal WhatsApp identity maps to the OWNER account and receives the dedicated OWNER route; new non-OWNER senders are automatically enrolled as USERs on first valid interaction; unauthorized senders cannot obtain OWNER privileges; tenant isolation is tested.
- [ ] The selected live Alibaba model/API supports the approved reasoning/tool-selection capability; its adapter uses external configuration, validates structured output, and passes provider contract tests. A mock provider can replace it without changing authorization or domain rules.
- [ ] Hostless non-production deployment successfully serves the static public website and runs the separate API/socket runtime and worker with runtime secrets injected securely.
- [ ] Security, logging, health checks, error handling, protected auth-state handling, and operational runbooks meet the agreed foundation baseline. Database backup/restore is tracked separately under G2-02 and remains deferred.
- [ ] CI passes from a clean checkout; the end-to-end foundation smoke test is repeatable.
- [ ] Requirements, architecture records, test evidence, known limitations, and deferred items are traceable and documented.
- [ ] OWNER explicitly approves the Foundation Readiness Gate.

A failed item keeps the gate open. A feature-specific dependency may be deferred only if the feature is explicitly excluded from the first post-foundation implementation scope and the deferment does not weaken platform security or integrity.

## 5. What this gate does not mean

Passing the Foundation Readiness Gate does not automatically approve every future product feature or mean the product is production-ready for unrestricted public use.

After the gate, each product capability still requires:
- an approved feature specification and user flow;
- functional and non-functional requirements;
- data and privacy requirements;
- acceptance criteria and test cases;
- external-provider capability validation where applicable;
- explicit OWNER approval before implementation.

## 6. Current open decisions and dependencies

The following foundational items still need resolution or verification:

- Exact workspace member layout, package boundaries, dependency direction, build order, and root/workspace script conventions. npm Workspaces and npm-script orchestration are settled by ADR-019 and ADR-020.
- ESM is the proposed server module format. NestJS NodeAdapter and the Vitest/ESLint/Prettier toolchain are OWNER-approved under ADR-023; compatibility evidence and exact version pinning remain under G0-06/G0-07. See [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md).
- Neon development/test branch strategy and access separation.
- Minimal OWNER/USER identity and routing contracts, including deployment-configured OWNER/Master Bot numbers, Baileys JID/LID mapping, automatic USER enrollment, and sender-to-account mapping.
- Exact Baileys package pinning; QR/pairing; encrypted auth-state persistence; session recovery/revocation; single-socket ownership; JID/LID alias mapping; group capabilities; Node.js 26/Hostless compatibility; and test-account setup.
- Exact Alibaba API/product surface, model, region, endpoint, SDK, and capability set.
- Hostless deployment resource mapping, runtime limits, region, and resource sizing.
- Public website content, design, SEO, domain, supported languages, legal/contact information, and content approval. The website has no backend or private-data functions.
- Logging/metrics/error monitoring baseline and recovery expectations.
- Agreed foundation-level capacity and performance targets.

## 7. Approval and implementation status

- **Sequencing principle:** Foundation-first; defer BOT Private, BOT Grup, and other product feature implementation until the Foundation Readiness Gate passes.
- **Foundation checklist:** Engineering execution baseline; technical evidence pending and OWNER acceptance required at the gate.
- **Implementation status (2026-12-29):** foundation source implementation is in progress and is present in the repository. This is not a declaration that every historical G0 pre-bootstrap condition was formally closed before implementation began. Any historical sequencing discrepancy must be recorded and resolved transparently; it must not be retroactively treated as an approval.
- **Authorization date:** 2026-12-26.
- **Authorized scope:** repository/workspace bootstrap, application shells, shared packages, foundational security, integration test harnesses, and technical verification only.
- **Excluded scope:** BOT Private, BOT Grup, production WhatsApp rollout, automated monetization, and all other deferred product features.
- **Approved workspace:** ADR-021. **Approved runtime constraints:** ADR-022.
- **Current gate decision:** NOT PASSED. Product-feature development remains on hold until mandatory foundation work is complete and the OWNER explicitly accepts the gate.


## 8. OWNER-approved execution decisions

1. **OWNER identity:** `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` are deployment environment variables. The configured OWNER number is the sole OWNER identity and may authorize OWNER-level recovery; changing a number requires redeployment.
2. **Message processing:** synchronous in-memory processing for current WhatsApp message content. BullMQ is limited to durable metadata-only background jobs.
3. **Metadata retention:** OD-022 and OD-024 approve the operational retention schedule and bounded outbound receipt cleanup. Source cleanup and structured security-event construction/emission are implemented and included in successful reference-HEAD CI. Hostless configuration/access controls and selected failure-path evidence remain open.
4. **WhatsApp test isolation:** dedicated test WhatsApp Business account/number and isolated credentials/auth state.
5. **Backup/recovery:** OD-009 explicitly excludes backup/PITR for the current phase. Fresh-database bootstrap with accepted permanent loss and user re-registration/reconnection is the approved recovery model; backup/PITR is not an unresolved policy blocker.
6. **CI/CD:** GitHub Actions for CI; Hostless for CD. PR previews are conditional on Hostless support.
7. **Repository structure:** exactly the ADR-021 workspaces and package responsibilities. Keep ownership boundaries explicit and do not create miscellaneous/duplicate locations.

Conditional foundation bootstrap authorization does not waive G0 closure or any Foundation Readiness Gate acceptance criteria.


## 9. Foundation engineering design reference

The detailed technical proposal for G0-05 through G0-18 is maintained in [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md). Recommendations do not close blockers until the required OWNER approvals and implementation evidence are recorded.


## Final OWNER inbound availability decision (ADR-025)

The server and bot share one availability boundary: server down means bot down. Only new inbound events received after full runtime readiness may be processed. No message received during downtime or reconnection may be processed after recovery. This applies to Master Bot and all OWN BOTs. READY/freshness source implementation is present and configured CI passed at reference HEAD; live Baileys verification remains a separate gate.

## 10. Current status snapshot — 2026-12-29

The repository now contains the foundation implementation described in the [Project Foundation Status — 2026-12-29](project-foundation-status-2026-12-29.md). The required follow-up work, environment ownership, and closure criteria are tracked in the [Pre-Feature Foundation Completion Report — 2026-12-29](pre-feature-foundation-completion-2026-12-29.md).

These reports are the current status baseline. This plan remains the normative foundation scope and gate definition.

Important distinctions:

- CI green verifies only the configured automated checks.
- The worker application shell is not a completed application queue consumer.
- Baileys connection readiness alone does not close ADR-025 freshness requirements.
- Source code for a database schema, adapter, provider, or security primitive does not prove live integration or operational readiness.
- OWNER decisions, environment setup, implementation, and test evidence are tracked separately.
- No broad product-feature development may begin while the Foundation Readiness Gate is open.
