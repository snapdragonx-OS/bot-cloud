# Foundation Engineering and Readiness Plan

**Document ID:** PLAN-FOUNDATION-001  
**Status:** PROPOSED — foundation-first sequence approved; detailed exit criteria require OWNER review  
**Version:** 0.1  
**Decision owner:** OWNER  
**Last updated:** 2026-12-25  
**Related decisions:** ADR-001 through ADR-018; ADR-014 and ADR-018 are superseded historical records  
**Related roadmap:** [Discovery Roadmap](discovery-roadmap.md)

## 1. Purpose and sequencing rule

Bot Cloud follows a **foundation-first** development sequence.

The platform foundation must be built, integrated, tested, documented, and accepted before product feature development begins. BOT Private capabilities, BOT Grup capabilities, and other user-facing feature modules are intentionally deferred until the Foundation Readiness Gate in this document is passed.

Choosing the first BOT Private feature or finalizing the entire future feature catalogue is **not a prerequisite for foundation engineering**.

This plan does not authorize product feature implementation. It defines the work and evidence required to establish a stable platform base. The detailed checklist below is a proposed readiness standard and remains subject to OWNER review.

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
- Official Baileys WhatsApp Business Platform Baileys integration using the approved two-number model and official WhatsApp Business App + Baileys linked-device onboarding for the Master Bot, subject to eligibility. The OWNER personal WhatsApp identity is separate. Include a linked-device pairing and socket-event smoke test and validate app-originated event classification, JID/LID identity, and group capability limitations.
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

- Choose and approve the package manager and workspace strategy.
- Define the repository structure for the static website, API/socket runtime, worker, and shared packages.
- Establish TypeScript compiler/module settings compatible with Node.js 26 and NestJS 12.
- Establish linting, formatting, type checking, test conventions, build scripts, and dependency/version pinning.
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

- Confirm the OWNER-controlled OWNER-controlled Master Bot WhatsApp Business app account and Baileys linked-device pairing path before provisioning the Master Bot number. Baileys's current documentation requires the onboarding party to already be a Solution Partner or written authorization, a WhatsApp supported WhatsApp Business App version on the OWNER-controlled primary phone, a socket event callback able to accept/digest events, and QR/pairing with encrypted session-state persistence. QR/pairing v2/v3 were deprecated on 2026-10-15; use current v4+ flow. Verify whether Bot Cloud/OWNER qualifies or select an eligible partner and review its cost, permissions, data access, account control, and exit/migration terms. Then register/verify the number, configure Baileys version pin, QR/pairing flow, encrypted auth-state store, and controlled test environment.
- Keep the OWNER's personal WhatsApp identity separate from the Master Bot sender. Resolve it using the official Baileys provider sender identifier (BSUID where present) and route it to the dedicated OWNER path. Store the validated identity-to-OWNER mapping in the application database.
- Do not hardcode the OWNER personal number in source code or use a permanent OWNER phone-number environment variable as the normal authorization mechanism. Define a controlled one-time bootstrap and a secure recovery/number-change path.
- Define socket event verification, request authenticity checks, event parsing, normalized internal contracts, JID/LID identity resolution, duplicate-event handling, history-sync filtering and app-originated event classification, and delivery-status processing.
- Keep message bodies and complete provider event payloads transient; persist only the minimum event identifiers and operational metadata required for idempotency/reliability.
- Implement the agreed identity rule: recognized OWNER -> dedicated OWNER path; unknown valid non-OWNER sender -> automatically provision minimum USER account and enter approved USER onboarding. The OWNER personal WhatsApp identity must remain distinct from the dedicated Master Bot shared Master Bot sender identity.
- Establish an outbound message adapter and provider-error normalization.
- Validate applicable opt-in, messaging policy, approved template, and rate-limit handling.
- Use a controlled WhatsApp Business test account or controlled test environment for the integration smoke test.
- Treat group capabilities eligibility as a separate feasibility gate; do not block one-to-one integration tests on BOT Grup feature design.

**Evidence:** A valid controlled Baileys linked-device test is verified and normalized; JID/LID identity mapping works with phone-number fields present and absent; OWNER traffic routes to the OWNER path; a new non-OWNER sender is automatically enrolled once; app-originated echoes are distinguished; duplicates do not repeat tool side effects; controlled outbound delivery and status updates work. No message body or complete provider event object is persisted.

### F6. Queue and asynchronous processing foundation

- Integrate BullMQ 6.x and @nestjs/bullmq 12.x with the approved Neon PostgreSQL backend.
- Use Neon's direct, non-pooled connection for the BullMQ backend because of LISTEN / NOTIFY.
- Bound pg.Pool instances and account for dedicated listeners against Neon connection limits.
- Verify worker startup, graceful shutdown, retries, delayed jobs, backoff, deduplication, and job failure visibility.
- Use idempotent processors.
- Establish a transactional-outbox pattern for business transactions that must reliably schedule follow-up work.
- Design and test a reliable transient handoff for socket event message content when asynchronous processing is required; do not put full content into PostgreSQL-backed BullMQ jobs. Determine whether the compliant path should be synchronous or use a separate ephemeral mechanism, without selecting an unapproved datastore.
- Benchmark representative technical jobs; retain Redis/Valkey only as a future fallback if the measured requirement justifies it.

**Evidence:** Queue integration tests pass against a non-production Neon branch; connection budgets and failure/retry behavior are documented. Persisted job payloads contain no full message content, and the transient handoff/retry strategy is documented and tested.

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
- Define backup, restore, recovery, secret rotation, and incident procedures for the selected services.
- Define expected baseline availability, response latency, volume, and connection capacity before production sizing.

**Evidence:** Security and recovery tests are documented and pass for the foundation scope; operational runbooks exist.

### F10. Automated verification and documentation

- Establish unit, integration, end-to-end, and contract-test layers.
- Run formatting, lint, type checks, tests, and builds in CI.
- Test the complete foundation path with fixtures and test credentials:
  inbound Baileys socket event -> event normalization and identity validation -> JID/LID identity resolution -> OWNER route or automatic USER enrollment -> transient current-input reasoning -> authorized tool registry -> outbound WhatsApp adapter. Proposed initial processing is synchronous with a metadata-only idempotency ledger (ADR-018); any ephemeral handoff requires a separate validated design. Persist no message body, complete provider event object, prompt, or model response as conversation history.
- Maintain a traceability link from architectural decisions to foundational requirements and tests.
- Document local setup, deployment, environment variables, migrations, recovery, and troubleshooting.

**Evidence:** CI passes on a clean checkout, and the foundation smoke test is repeatable from documented instructions.

## 4. Foundation Readiness Gate

Product feature development may begin only after all mandatory criteria below are satisfied and the OWNER explicitly accepts the gate.

- [ ] All foundational ADRs and implementation choices are internally consistent; remaining proposals are either approved or explicitly excluded from the foundation.
- [ ] Repository bootstrap, package manager, workspace, TypeScript module configuration, lint, type-check, test, and build workflows are stable.
- [ ] Static informational website exports and deploys without a website backend; API/socket runtime and worker process shells build and start independently.
- [ ] Local development works on the native Windows/Node.js environment without Docker.
- [ ] Non-production Neon environment, schema migration workflow, and tenant-isolation tests are verified.
- [ ] BullMQ PostgreSQL backend works with a direct Neon connection; pool/listener budgets, retries, shutdown, and idempotency are verified, and persisted job payloads exclude message content.
- [ ] A reliable transient socket event-to-runtime handoff and retry path is demonstrated without persisting message bodies in PostgreSQL/BullMQ or observability systems.
- [ ] The dedicated Master Bot number successfully completes Baileys's Baileys linked-device pairing through an eligible policy/compliance authorization using QR/pairing v4+ with encrypted session-state persistence; the business app is version 2.24.17+; Baileys and WhatsApp Business mobile app coexist as documented; socket event verification, JID/LID normalization, history-sync filtering, duplicate-event handling, controlled outbound delivery, and delivery-status processing pass tests without persisting message bodies or complete provider event payloads.
- [ ] The OWNER's separate personal WhatsApp identity maps to the OWNER account and receives the dedicated OWNER route; new non-OWNER senders are automatically enrolled as USERs on first valid interaction; unauthorized senders cannot obtain OWNER privileges; tenant isolation is tested.
- [ ] The selected live Alibaba model/API supports the approved reasoning/tool-selection capability; its adapter uses external configuration, validates structured output, and passes provider contract tests. A mock provider can replace it without changing authorization or domain rules.
- [ ] Hostless non-production deployment successfully serves the static public website and runs the separate API/socket runtime and worker with runtime secrets injected securely.
- [ ] Security, logging, health checks, error handling, backup/restore, and operational runbooks meet the agreed foundation baseline.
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

- Package manager and workspace tooling.
- Exact NestJS module system / ESM setup, test runner, and HTTP adapter.
- Neon development/test branch strategy and access separation.
- Minimal OWNER/USER identity and routing contracts, including secure OWNER bootstrap/recovery, JID/LID mapping, automatic USER enrollment, and sender-to-account mapping.
- Exact Baileys linked-device transport eligibility and QR/pairing/written authorization path, Master Bot number verification/registration, credentials, permissions, token lifecycle, socket event setup, app-echo behavior, and test-number path.
- Exact Alibaba API/product surface, model, region, endpoint, SDK, and capability set.
- Hostless deployment resource mapping, runtime limits, region, and resource sizing.
- Public website content, design, SEO, domain, supported languages, legal/contact information, and content approval. The website has no backend or private-data functions.
- Logging/metrics/error monitoring baseline and recovery expectations.
- Agreed foundation-level capacity and performance targets.

## 7. Approval and implementation status

- **Sequencing principle:** Foundation-first; defer BOT Private, BOT Grup, and other product feature implementation until the Foundation Readiness Gate passes.
- **Foundation checklist:** Proposed; OWNER review pending.
- **Implementation status:** NOT STARTED.
