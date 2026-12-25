# Foundation Engineering and Readiness Plan

**Document ID:** PLAN-FOUNDATION-001  
**Status:** PROPOSED — foundation-first sequence approved; detailed exit criteria require OWNER review  
**Version:** 0.1  
**Decision owner:** OWNER  
**Last updated:** 2026-12-25  
**Related decisions:** ADR-001 through ADR-013  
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
- Minimal Next.js dashboard application shell.
- NestJS backend and webhook application shell.
- Background worker process using the approved BullMQ PostgreSQL backend.
- Shared TypeScript contracts, configuration, and validation conventions.
- Neon development/test environment separation and controlled schema migrations.
- Core platform concepts required for safe operation: OWNER and USER identity, WhatsApp sender identity mapping, ownership boundaries, tenant isolation, and bot-routing interfaces.
- Official Meta WhatsApp Business Platform Cloud API integration using the approved two-number model: a dedicated Master Bot sender and separate OWNER personal WhatsApp identity; include a test-number technical smoke test.
- Alibaba AI provider adapter boundary and a provider contract test; provider-specific code stays isolated and configurable.
- Hostless deployment layout, environment configuration, and Docker/container build at deployment runtime only.
- Logging, health checks, test automation, security controls, and operational documentation.

### Explicitly deferred

- BOT Private product capabilities and feature catalogue implementation.
- BOT Grup product capabilities and group-specific interaction implementation.
- Full product onboarding and detailed user-facing workflows beyond the approved entry-point contract.
- Notes, reminders, media processing, calendar, and other product feature modules (deferred until approved).
- Any internal message archive, chat transcript store, or persistent conversational-memory subsystem; these are outside the approved platform boundary.
- Payment, plans, quotas, and billing, unless later made a foundation dependency by an explicit OWNER decision.
- Object storage implementation until a required foundation or approved feature needs persistent binary assets.
- A second AI provider and nonessential agent-orchestration framework.

A technical smoke test or mock used to validate an integration is not considered a released product feature.

## 3. Foundation workstreams

### F1. Repository and developer workflow

- Choose and approve the package manager and workspace strategy.
- Define the repository structure for the dashboard, API/webhook, worker, and shared packages.
- Establish TypeScript compiler/module settings compatible with Node.js 26 and NestJS 12.
- Establish linting, formatting, type checking, test conventions, build scripts, and dependency/version pinning.
- Establish Git ignore rules, example environment files with placeholders, and secret-handling conventions.
- Verify the project can be installed, checked, tested, and built natively on Windows without Docker.

**Evidence:** A clean checkout can install dependencies and run all local verification commands without Docker.

### F2. Application process boundaries

- Establish the Next.js dashboard shell.
- Establish the NestJS API/webhook application shell.
- Establish the BullMQ worker process using shared domain packages.
- Establish explicit module boundaries and dependency directions.
- Keep business/domain modules independent from Next.js transport code, Meta payload formats, and Alibaba SDK types.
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
- Define records needed for OWNER, USER, WhatsApp identities, shared sender configuration, operational event metadata, and routing references.
- Define tenant-isolation rules and test them at the data-access boundary.
- Do not persist inbound/outbound WhatsApp message bodies, full webhook payloads, chat transcripts, or persistent conversational memory in application tables.
- Define only the minimum durable account/configuration/identity/routing records and justified operational metadata, with a purpose and retention period for each field.
- Ensure transient message content never enters database rows, persisted BullMQ job payloads, logs, traces, metrics labels, or error dumps.
- Do not model BullMQ's internal bullmq schema in Drizzle; BullMQ owns it.

**Evidence:** A clean development database can be migrated from zero, tested, and reset without touching production. Cross-USER data access tests demonstrate isolation.

### F5. WhatsApp integration foundation

- Confirm the OWNER-controlled Meta Business Portfolio/WABA; add, verify, and register the dedicated Master Bot WhatsApp Business Number for Cloud API; define permissions, access-token lifecycle, webhook configuration, and test-number strategy.
- Keep the OWNER's personal WhatsApp number/account separate from the Master Bot sender. Resolve the OWNER identity from validated inbound webhook sender identity and store the identity-to-OWNER mapping in the application database.
- Do not hardcode the OWNER personal number in source code or use a permanent OWNER phone-number environment variable as the normal authorization mechanism. Define a controlled one-time bootstrap and a secure recovery/number-change path.
- Define webhook verification, request authenticity checks, event parsing, normalized internal contracts, duplicate-event handling, and delivery-status processing.
- Keep message bodies and complete webhook payloads transient; persist only the minimum event identifiers and operational metadata required for idempotency/reliability.
- Define how validated sender identities map to OWNER and USER accounts before enabling real product operations. The OWNER personal WhatsApp identity must be distinct from the dedicated Master Bot Cloud API sender identity.
- Establish an outbound message adapter and provider-error normalization.
- Validate applicable opt-in, customer-service window, approved template, and rate-limit handling.
- Use a Meta test number or controlled test environment for the integration smoke test.
- Treat Groups API eligibility as a separate feasibility gate; do not block one-to-one integration tests on BOT Grup feature design.

**Evidence:** A valid test webhook is verified, normalized, and processed once despite duplicate delivery; a controlled test response can be sent from the dedicated Master Bot number and its status metadata recorded. A separate OWNER personal WhatsApp identity is correctly resolved to the OWNER account, while a normal USER cannot obtain OWNER privileges. Tests prove that message bodies and complete webhook payloads are not persisted.

### F6. Queue and asynchronous processing foundation

- Integrate BullMQ 6.x and @nestjs/bullmq 12.x with the approved Neon PostgreSQL backend.
- Use Neon's direct, non-pooled connection for the BullMQ backend because of LISTEN / NOTIFY.
- Bound pg.Pool instances and account for dedicated listeners against Neon connection limits.
- Verify worker startup, graceful shutdown, retries, delayed jobs, backoff, deduplication, and job failure visibility.
- Use idempotent processors.
- Establish a transactional-outbox pattern for business transactions that must reliably schedule follow-up work.
- Design and test a reliable transient handoff for webhook message content when asynchronous processing is required; do not put full content into PostgreSQL-backed BullMQ jobs. Determine whether the compliant path should be synchronous or use a separate ephemeral mechanism, without selecting an unapproved datastore.
- Benchmark representative technical jobs; retain Redis/Valkey only as a future fallback if the measured requirement justifies it.

**Evidence:** Queue integration tests pass against a non-production Neon branch; connection budgets and failure/retry behavior are documented. Persisted job payloads contain no full message content, and the transient handoff/retry strategy is documented and tested.

### F7. AI provider foundation

- Define platform-owned AI request, response, streaming, usage, error, and capability contracts.
- Implement the Alibaba adapter behind the internal provider interface.
- Keep provider ID, model ID, endpoint, region, generation settings, and credentials external to business logic.
- Choose and validate the exact Alibaba API surface, model, region, and SDK for the initial integration test.
- Add a mock provider and contract tests to demonstrate that domain logic does not depend on Alibaba.
- Test only the generic provider operations needed to validate the contract; do not implement product-specific AI features.
- Do not add a second provider or LangGraph unless a concrete foundation requirement justifies it.

**Evidence:** The Alibaba adapter passes provider contract tests and can be replaced by a mock adapter without changes to domain/business logic.

### F8. Hostless deployment foundation

- Verify Hostless resource types and define the initial deployment mapping for dashboard, API/webhook, and worker processes.
- Define build and start commands, runtime versions, health checks, ports, environment variables, and deployment configuration.
- Keep Docker/container image build and execution inside the Hostless deployment/runtime process; do not require Docker locally.
- Verify Hostless can reach Neon using the correct pooled and direct connections.
- Verify Hostless Secrets injection, deploy, restart, logs, and rollback behavior.
- Define development/test and production service separation.

**Evidence:** A non-production deployment from the repository runs the dashboard, API/webhook, and worker; each reports health and can reach its required dependencies.

### F9. Security, reliability, and operations

- Verify webhook authenticity and reject invalid requests.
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
  inbound webhook -> verification/normalization -> identity/routing boundary -> transient message-content handoff (design to be validated) -> runtime/worker -> AI adapter or mock -> outbound WhatsApp adapter. Persist only operational metadata; no message body or full webhook payload may enter PostgreSQL/BullMQ job data or observability output.
- Maintain a traceability link from architectural decisions to foundational requirements and tests.
- Document local setup, deployment, environment variables, migrations, recovery, and troubleshooting.

**Evidence:** CI passes on a clean checkout, and the foundation smoke test is repeatable from documented instructions.

## 4. Foundation Readiness Gate

Product feature development may begin only after all mandatory criteria below are satisfied and the OWNER explicitly accepts the gate.

- [ ] All foundational ADRs and implementation choices are internally consistent; remaining proposals are either approved or explicitly excluded from the foundation.
- [ ] Repository bootstrap, package manager, workspace, TypeScript module configuration, lint, type-check, test, and build workflows are stable.
- [ ] Dashboard, API/webhook, and worker process shells start and build independently.
- [ ] Local development works on the native Windows/Node.js environment without Docker.
- [ ] Non-production Neon environment, schema migration workflow, and tenant-isolation tests are verified.
- [ ] BullMQ PostgreSQL backend works with a direct Neon connection; pool/listener budgets, retries, shutdown, and idempotency are verified, and persisted job payloads exclude message content.
- [ ] A reliable transient webhook-to-runtime handoff and retry path is demonstrated without persisting message bodies in PostgreSQL/BullMQ or observability systems.
- [ ] The dedicated Master Bot number is registered with the intended WABA and Cloud API; webhook verification, inbound normalization, duplicate-event handling, controlled outbound delivery from the Master Bot number, and delivery-status processing pass integration tests without persisting message bodies or complete webhook payloads.
- [ ] The OWNER's separate personal WhatsApp identity maps to the OWNER account; USER identities map to their own accounts; unauthorized senders cannot obtain OWNER privileges; ownership and routing contracts are tested with isolated identities.
- [ ] Alibaba adapter passes provider contract tests, uses external configuration, and can be substituted with a mock provider without domain changes.
- [ ] Hostless non-production deployment successfully runs the dashboard, API/webhook, and worker with runtime secrets injected securely.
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
- Minimal OWNER/USER identity and routing contracts, including secure OWNER bootstrap/recovery and sender-to-account mapping.
- Exact Meta Cloud API onboarding, Master Bot number verification/registration, credentials, permissions, token lifecycle, webhook setup, and test-number path.
- Exact Alibaba API/product surface, model, region, endpoint, SDK, and capability set.
- Hostless deployment resource mapping, runtime limits, region, and resource sizing.
- Minimum dashboard viewer access policy and what data may be exposed.
- Logging/metrics/error monitoring baseline and recovery expectations.
- Agreed foundation-level capacity and performance targets.

## 7. Approval and implementation status

- **Sequencing principle:** Foundation-first; defer BOT Private, BOT Grup, and other product feature implementation until the Foundation Readiness Gate passes.
- **Foundation checklist:** Proposed; OWNER review pending.
- **Implementation status:** NOT STARTED.
