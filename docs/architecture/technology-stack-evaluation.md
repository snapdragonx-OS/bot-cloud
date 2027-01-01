> **STATUS RECONCILIATION — 2027-01-01:** This evaluation predates substantial foundation implementation. Its original statements that implementation remains blocked are superseded by approved ADRs and subsequent implementation commits. Retain this file for evaluation rationale and unresolved provider/operational detail only; do not reopen already approved technology choices. See the [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md) for current implementation status.

# Technology Stack Evaluation

**Document ID:** TECH-EVAL-001  
**Status:** DRAFT — evaluation with individually approved decisions  
**Version:** 1.3  
**Approval authority:** OWNER  
**Created:** 2026-12-25  
**Last updated:** 2026-12-26  
**Implementation status:** HISTORICAL EVALUATION SNAPSHOT — technology choices recorded here have since been approved through ADRs and foundation implementation has proceeded. Do not read this document's original conditional-authorization wording as a current source-code blocker. Current implementation and evidence status is maintained in the [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md).

## 1. Purpose

This document evaluates the proposed technical foundation for Bot Cloud before detailed BOT Private and BOT Grup feature design proceeds.

It is an evaluation document, not a blanket approval of the entire stack. Individual accepted choices are recorded in Architecture Decision Records (ADRs). ADR-001 through ADR-013 record the approved technology baseline, no-message-archive boundary, and two-number sender/OWNER identity model. ADR-014 and ADR-017 are historical Meta Coexistence and webhook decisions superseded by ADR-018. ADR-018 selects Baileys linked-device transport and pins @whiskeysockets/baileys@7.2.4 as the conservative initial stable baseline, OWNER-confirmed; implementation proceeds. Production obligations and technical readiness remain separate operational requirements. ADR-015 records a public static informational website with no website backend. ADR-016 limits AI to reasoning about current input and selecting/operating tools. ADR-019 selects npm Workspaces; ADR-020 selects npm scripts without a dedicated task orchestrator; ADR-021 approves the exact workspace layout and package responsibilities. ADR-022 records the OWNER-approved foundation runtime constraints and CI/CD split. ADR-023 approves NestJS NodeAdapter and the initial Vitest/ESLint/Prettier quality toolchain, subject to compatibility validation. PostgreSQL 18.7 is the observed minor version in the existing Neon production branch; Neon manages minor-version rollouts within the approved 18.x line.

## 2. Product and engineering context

The foundation must support:

- One dedicated Master Bot WhatsApp Business Number on an OWNER-controlled WhatsApp Business primary phone, connected to Bot Cloud as a Baileys linked device, plus a separate OWNER personal WhatsApp identity.
- Separate USER accounts and isolated virtual bot configurations.
- Private bot experiences and a group mode, subject to WhatsApp API capability and eligibility.
- Multiple modular capabilities that can be introduced independently.
- Bounded AI reasoning to interpret current user input and select/operate authorized tools, behind a provider-neutral adapter; no chatbot personality or persistent memory.
- Baileys socket-event-driven message intake and outbound delivery, with a dedicated OWNER path and automatic USER enrollment on first valid interaction.
- Background work such as reminders, scheduled tasks, retries, and longer-running operations.
- Do not persist inbound/outbound WhatsApp message bodies, full provider event payloads, chat transcripts, or persistent conversational memory in Bot Cloud's database. Process message content transiently and retain only justified platform/operational metadata.
- Growth without requiring a microservices architecture from the first release.

## 3. Approved architectural style — ADR-002

The OWNER has approved a **Modular Monolith** as the initial backend architecture. The backend will be one cohesive codebase with clear NestJS domain modules. HTTP API handling, WhatsApp socket runtime, and background workers may run as separate processes while sharing the same codebase and domain modules.

Do not create a microservice for each feature or domain at the beginning. A module may be extracted into a separate service only when measured scaling, reliability, deployment, security, or team-ownership requirements justify the additional operational complexity.

See [ADR-002 — NestJS 12.x and Modular Monolith Backend](decisions/ADR-002-nestjs-modular-monolith.md).

## 4. Approved and proposed primary stack

| Layer | Recommendation | Purpose | Status |
|---|---|---|---|
| Primary language | TypeScript-first; JavaScript supported | TypeScript is the primary authoring language; JavaScript remains supported for runtime/ecosystem compatibility. | APPROVED — ADR-001 |
| Runtime | Node.js 26 LTS | Primary runtime line for development, CI, and production. | APPROVED — ADR-003 |
| Backend framework | NestJS 12.x | Structured modules, dependency injection, guards, validation, testing, and maintainable domain boundaries. | APPROVED — ADR-002 |
| Backend architecture style | Modular Monolith | One backend codebase with explicit domain modules; API and worker processes may run separately. | APPROVED — ADR-002 |
| HTTP adapter | NestJS NodeAdapter (`@nestjs/platform-node`) | Initial adapter selected; compatibility spike remains required. | APPROVED — ADR-023 |
| Test / quality toolchain | Vitest + `@nestjs/testing` + ESLint/typescript-eslint + Prettier | One test runner, Nest test harness, linting, formatting, and V8 coverage; exact stable versions selected after compatibility validation. | APPROVED — ADR-023 |
| Web application | Next.js 16 App Router + React 19.x | Public informational/product website only; static export hosted as a Hostless Site. No website backend, dashboard, login, or user database. | APPROVED — ADR-004 / ADR-015 |
| Database provider | Neon | Managed PostgreSQL provider selected by the OWNER. | APPROVED — ADR-005 |
| Database engine/version | PostgreSQL 18.x | Authoritative relational store for accounts, ownership, bot configuration, and operational records. Existing Neon production branch reports 18.7; Neon manages supported minor updates. | APPROVED — ADR-007 |
| ORM / migrations | Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (pg) | TypeScript schema, SQL-like typed queries, inspectable SQL migrations, and PostgreSQL connectivity. | APPROVED — ADR-006 |
| Alternative ORM | Prisma ORM 8.x | Technically valid alternative; not selected for the initial baseline. A new adoption requires separate evaluation and OWNER approval. | NOT SELECTED |
| Background jobs | BullMQ 6.x + @nestjs/bullmq 12.x | Queue integration, workers, retries, delayed and scheduled jobs, rate limits, priorities, flows, and events. | APPROVED — ADR-008 |
| Queue datastore | Neon PostgreSQL 18.x (BullMQ PostgreSQL backend) | Reuses the approved database service and node-postgres driver; BullMQ owns a separate bullmq schema. | APPROVED — ADR-008 |
| Optional queue fallback | Redis 6.2+ compatible service or Valkey | Deferred option if benchmarked throughput, latency, or resource isolation requires a separate queue datastore. | Deferred alternative |
| Initial AI model provider | Alibaba Cloud | Initial provider; all vendor-specific details must remain behind an adapter and externalized runtime configuration. | APPROVED — ADR-010 |
| AI provider interface | Internal provider-neutral contract and vendor adapters | Prevents business logic from depending on Alibaba or any other provider's SDK, model identifiers, endpoints, and response formats. | REQUIRED — ADR-010 |
| AI integration library | Vercel AI SDK Core or another compatible library | Candidate library only; selection must preserve the internal provider abstraction and capability checks. | Proposed |
| Agent orchestration | Application-owned deterministic workflows initially; evaluate LangGraph for complex stateful workflows | Avoids unnecessary orchestration complexity before actual workflows require it. | Proposed |
| WhatsApp | Baileys linked-device transport | The Master Bot WhatsApp Business app remains on an OWNER-controlled primary phone; Bot Cloud connects as a companion device. Pin @whiskeysockets/baileys@7.2.4 exactly. This is an unofficial integration, not Meta Cloud API or Coexistence. | APPROVED — OWNER-confirmed; implementation proceeds; production obligations and technical readiness remain |
| Web interaction model | WhatsApp for all OWNER/USER operations; public informational website | All operations remain in WhatsApp. The public website explains the product and links to the Master Bot; it does not operate the platform. | APPROVED — ADR-011 / ADR-015 |
| Web authentication | None for the public informational website | The site has no private user data, user account, or dashboard and therefore no website login/authentication backend. | NOT REQUIRED — ADR-015 |
| Hosting / deployment platform | Hostless | Host the static public website as a Site and the NestJS API/WhatsApp socket runtime and worker as separate platform resources; exact resource mapping and sizing remain to be validated. | APPROVED — ADR-009 / ADR-015 |
| Production packaging | Hostless-managed deployment image/container; Docker is deployment/runtime-only | Container build and execution happen in the deployment environment; Docker and Docker Compose are not used for local development. | APPROVED — ADR-009 |
| Local development | Native Windows / Node.js toolchain | Run the application and development tools directly on the local machine; do not require Docker Desktop, Docker Engine, or Docker Compose. | APPROVED — ADR-009 |
| Object storage | S3-compatible object storage | Binary media and documents; vendor remains undecided. | Proposed |
| Secrets configuration | Hostless environment variables and built-in Secrets / secret groups; no separate third-party secrets manager | Inject runtime credentials into deployed services. Use untracked local environment files for development; never commit secrets. | APPROVED — ADR-009 / ADR-011 |
| Package manager/workspaces | npm Workspaces | Native npm workspace support for the website, backend, worker, and shared packages. npm is already available in the OWNER's Windows environment. | APPROVED — ADR-019 |
| Build/task orchestration | npm scripts; no dedicated orchestrator initially | Use root and workspace package scripts with explicit task order. Reassess only if the real task graph demonstrates a material need and the OWNER approves a new decision. | APPROVED — ADR-020 |
| Observability | OpenTelemetry-compatible instrumentation | Standardized traces, metrics, and logs; backend remains undecided. | Proposed |
| CI/CD | GitHub Actions for CI; Hostless for CD | GitHub Actions runs pull-request verification; Hostless remains the deployment/CD authority. PR preview environments are conditional on Hostless support. Avoid a second deployment pipeline. | APPROVED — ADR-022 |


Versions are major-line recommendations based on official documentation available on 2026-12-25. Before implementation, verify each package's latest stable patch, security advisories, and compatibility matrix; do not install alpha, beta, release-candidate, or canary versions for production without explicit justification.

## 5. Why these choices

### 5.1 TypeScript, JavaScript, and Node.js

**Approved language:** TypeScript is the primary authoring language. JavaScript remains supported for the Node.js ecosystem, runtime execution, libraries, and tooling where appropriate. See [ADR-001](decisions/ADR-001-typescript-javascript.md).

**Approved runtime:** Node.js 26 LTS is the primary runtime line for development, CI, and production. See [ADR-003](decisions/ADR-003-nodejs-26-lts.md).

The OWNER's local environment has Node.js 26.13.1 and npm 11.20.0. Official Node.js release information lists v26 as LTS; v26.13.1 is available in the official download archive. Use current security-patched releases within the 26.x line and verify exact patch versions during project bootstrap.

Python is not required for the initial backend. A separate Python service can be introduced later if a concrete workload—such as specialized document, audio, image, or machine-learning processing—benefits from its ecosystem.

### 5.2 NestJS backend

**Approved:** NestJS 12.x is the backend framework (ADR-002). Its module system, dependency injection, guards, pipes, interceptors, and testing utilities provide consistent boundaries for Bot Cloud's domains: identity, onboarding, WhatsApp integration, routing, bot runtime, feature modules, scheduling, and operations. No conversation-memory subsystem is part of the platform foundation.

Use a modular structure and enforce boundaries through module interfaces. Do not create a microservice for every module.

NestJS v12.3 introduces the native NodeAdapter and its documentation recommends it for new applications. The NodeAdapter remains a separate proposal; confirm third-party middleware compatibility during the initial technical spike before selecting it.

### 5.3 Next.js frontend — approved by ADR-004

Use **Next.js 16 App Router + React 19.x + TypeScript** for the Bot Cloud web frontend. Select the latest compatible stable patch releases during project bootstrap and pin the exact package versions in the lockfile.

The public website scope is approved under [ADR-015](decisions/ADR-015-public-informational-website-static-only.md): it is an informational/product website with no backend, dashboard, account, or login. Use Next.js static export and Hostless Sites, subject to a deployment spike. OWNER/USER operations remain in WhatsApp.

The WhatsApp socket runtime, bot runtime, and background workers must not depend on the Next.js frontend being available. Keep the NestJS backend independently deployable.

### 5.4 Neon, PostgreSQL, and ORM selection

**Approved provider:** The OWNER has selected **Neon** as Bot Cloud's managed PostgreSQL provider. See [ADR-005](decisions/ADR-005-neon-postgresql-provider.md). Neon is the hosting/service platform; PostgreSQL remains the database engine.

The OWNER ran a read-only version query against the existing Neon `bot-cloud` project, `production` branch, and `neondb` database on 2026-12-25. The returned version is **PostgreSQL 18.7**. The OWNER approved PostgreSQL **18.x** as the standard Bot Cloud major-version line through [ADR-007](decisions/ADR-007-postgresql-18-baseline.md). Version 18.7 is an observed minor release, not a permanent patch pin.

A separate read-only query of `pg_extension` returned only **`plpgsql` 1.0** as currently installed. This is an installed-extension inventory, not the complete list of extensions supported by Neon. Do not install optional extensions until a concrete feature, query, or integration requires them.

Neon currently supports PostgreSQL 14 through 19, and PostgreSQL 18 is the default for new Neon projects. PostgreSQL 19 is available too, but Neon documents that the Data API and data anonymization are not yet supported on PostgreSQL 19 and that some extensions are still unavailable. Bot Cloud will standardize on PostgreSQL 18.x; any future major-version move requires a separate compatibility evaluation and explicit OWNER approval.

Use Neon's pooled connection string for normal API and worker application traffic by default. Use the direct connection string for schema migrations and operations requiring a stable PostgreSQL session. Neon pooling uses PgBouncer transaction mode, so session-dependent features such as session-level advisory locks, LISTEN / NOTIFY, and temporary tables must not be assumed to work through the pooled URL.

**ORM approved by ADR-006:** Use **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`)** as the Bot Cloud database access and migration stack. Prisma ORM 8 was evaluated but is not selected for the initial baseline.

#### Approved Drizzle path

Drizzle is a TypeScript-first SQL-like ORM. Its query builder stays close to SQL and supports typed queries, joins, transactions, and parameterized raw SQL. Drizzle Kit generates SQL migration files from the TypeScript schema; those files can be reviewed and edited before being applied.

Neon's integration guidance documents the `pg` / node-postgres path for long-running Node.js servers. Use Drizzle's node-postgres adapter (`drizzle-orm/node-postgres`) with a managed `pg` pool for API and worker runtime access.

Use Neon's pooled connection for normal API/worker runtime traffic and the direct connection for schema migration operations. Pin compatible exact stable package patches in the lockfile during project bootstrap. Do not use Drizzle 1.0 release candidates for the initial production baseline.

#### Prisma ORM 8 — evaluated, not selected

Prisma ORM 8 remains a technically valid PostgreSQL ORM, but it is not the selected initial Bot Cloud baseline. Reconsidering it requires a separate technical evaluation and explicit OWNER approval.

#### Implementation validation

The selection is approved, but implementation testing is not complete. Before production, verify connection pooling, direct migrations, transaction behavior, PostgreSQL 18.7 data types, query performance for representative Bot Cloud entities, and tenant-isolation constraints. Keep important database constraints, transaction boundaries, indexes, and tenant isolation explicit; do not rely on application typing alone for data integrity.

### 5.5 Background work and queues

#### Approved queue decision — ADR-008

Use **BullMQ 6.x + `@nestjs/bullmq` 12.x with BullMQ's PostgreSQL backend**, backed by the already-approved Neon PostgreSQL 18.x service. Use the already-approved node-postgres (`pg`) driver; do not add Redis or Valkey solely to support the initial queue. This choice is approved by [ADR-008](decisions/ADR-008-bullmq-postgresql-queue.md).

Compatibility with the approved foundation:
- NestJS documents `@nestjs/bullmq` integration with a configurable `backendFactory`; the PostgreSQL factory is `createPostgresBackend`.
- The `@nestjs/bullmq` 12.x major line aligns with the approved NestJS 12.x line.
- BullMQ's PostgreSQL backend requires PostgreSQL 13 or newer (14+ recommended), so the approved PostgreSQL 18.x baseline satisfies the documented server-version requirement.
- The backend uses the same BullMQ Queue / Worker / QueueEvents / FlowProducer API, while storing jobs in PostgreSQL rather than Redis.
- BullMQ manages its own `bullmq` schema. Keep those internal objects under BullMQ's migration ownership; do not model or migrate its internal tables with the application's Drizzle schema.

#### Neon connection requirements

The BullMQ PostgreSQL backend uses a `pg.Pool` for regular queries plus a dedicated, long-lived `LISTEN` connection for worker wake-ups. Neon's pooled `-pooler` endpoint uses PgBouncer transaction mode and does not support `LISTEN` / `NOTIFY`.

Therefore:
- Use a **direct, non-pooled Neon connection** for BullMQ's PostgreSQL backend.
- Continue using Neon's pooled connection for ordinary Drizzle application queries where appropriate.
- Use Neon's direct connection for Drizzle Kit schema migrations.
- Bound each node-postgres pool, account for the dedicated listener connection(s), and size Neon compute connection capacity for every API/worker process, queue, and event listener.
- Store direct and pooled connection strings as separate secrets; never commit either string to source control.

#### Workload and reliability trade-offs

BullMQ provides delayed and scheduled jobs, retries/backoff, priorities, flows, rate limits, deduplication, metrics, and job events on its PostgreSQL backend. Job handlers must still be idempotent because delivery is at least once.

The PostgreSQL backend has a different performance profile from Redis. BullMQ's documentation reports that job-processing throughput is commonly around 1.5–2 times lower than Redis on comparable setups, depending on workload and network latency. This may be appropriate for the initial Bot Cloud workload and avoids operating a second datastore, but it must be benchmarked with representative reminders, WhatsApp delivery, AI task, and file-processing jobs. Keep API and worker compute close to the Neon region when selecting application hosting.

A BullMQ `Queue.add()` call does not join the application's Drizzle transaction. For a business operation where committing database state and scheduling follow-up work must be atomic, design a transactional outbox and relay its messages to BullMQ with stable message/job identifiers. Do not write directly to BullMQ's internal tables or functions from Drizzle.

If benchmarks later show that queue throughput or resource isolation is insufficient, evaluate switching BullMQ to a dedicated Redis 6.2+ compatible service or Valkey. BullMQ uses the same high-level queue API across backends, but jobs already queued in the old backend are not automatically moved; plan a drain or explicit migration.

#### Job types to validate

- delayed reminders and recurring schedules;
- asynchronous AI tasks that should not block the active event-processing path;
- WhatsApp message delivery, retry, and status processing;
- file and media processing;
- maintenance and cleanup jobs.

PostgreSQL remains the durable system of record for platform configuration and justified operational metadata, not message content. Because the approved BullMQ backend persists job data in PostgreSQL, queue payloads must not contain full inbound/outbound WhatsApp message bodies or complete provider event payloads. The approved path is synchronous in-process memory only. No durable or ephemeral message-body handoff is authorized. The technical spike must measure crash loss, reconnect/redelivery, duplicate side effects, and outbound ambiguity; if acceptance criteria fail, stop and request a new OWNER decision.

### 5.6 AI provider abstraction and orchestration

Alibaba Cloud is approved as Bot Cloud's **initial AI model provider** under [ADR-010](decisions/ADR-010-alibaba-ai-provider.md). This is an initial provider choice, not a permanent platform dependency.

A provider-neutral internal interface and vendor-specific adapter boundary are mandatory. Bot runtime and feature modules must call the internal interface, not Alibaba-specific SDKs, model IDs, endpoint URLs, request types, or response structures. Provider adapters translate vendor protocols, responses, streaming events, usage metadata, and errors into platform-owned contracts.

Provider selection, model ID, endpoint/base URL, generation options, and credentials must be externalized from business-logic source code. For deployed workloads, use Hostless environment variables and built-in Secrets / secret groups for credentials. Do not commit secrets to Git or expose them in client-side bundles or logs. A separate third-party secrets manager is not required for the initial release.

Alibaba Cloud Model Studio documents an OpenAI-compatible API for Qwen and selected third-party model families. This is a candidate integration route only: the exact Alibaba API/product, model, region, endpoint, protocol, and SDK are not selected by ADR-010. Verify the chosen model's actual capabilities, endpoint, limits, and regional requirements before implementation.

Keep Vercel AI SDK Core as a candidate integration library only; it is not yet an approved dependency. Validate that the chosen library preserves the internal provider boundary and exposes the capabilities Bot Cloud requires.

AI is limited to reasoning over the current input and selecting/operating authorized platform tools (ADR-016). Use structured outputs and a platform-owned tool registry. The backend, not the model, validates schemas, sender permissions, ownership, tenant boundaries, idempotency, and side effects. Do not build a conversational chatbot, persistent context store, or free-form agent personality. Start with deterministic tool execution; do not introduce LangGraph unless a later approved use case proves it necessary.

### 5.7 WhatsApp integration

Use Baileys behind an internal WhatsApp transport adapter. The Master Bot WhatsApp Business app remains on an OWNER-controlled primary phone; the Bot Cloud backend connects as a linked/companion device. The OWNER's separate personal WhatsApp identity remains separate and is used to contact and operate the Master Bot. Pin the exact package version @whiskeysockets/baileys@7.2.4 as the initial baseline. This is an unofficial implementation of the WhatsApp Web protocol, not an official Meta API. Validate pairing, encrypted auth-state persistence, reconnect, JID/LID identity mapping, group behavior, and Node.js 26/Hostless compatibility. Production use must respect applicable platform terms and legal obligations and pass security/technical readiness checks; this does not reopen transport selection.

The OWNER has selected Baileys despite its unofficial status. Do not misrepresent it as an official WhatsApp integration. Baileys is unofficial. Applicable platform terms and legal obligations must be respected before production. This is an operational production-readiness requirement, not a transport-selection gate; do not reopen provider evaluation or block foundation engineering.

The integration layer should separate:
- Baileys socket initialization, lifecycle, and event normalization;
- QR/pairing and OWNER-only connection setup;
- normalized internal message/event contracts;
- JID/LID sender identity resolution (phone number optional);
- OWNER-specific routing and automatic first-interaction USER enrollment;
- transient message-content handling for the current operation;
- history-sync filtering and classification of non-live events;
- outbound message composition and delivery;
- encrypted auth-state persistence, revocation, and recovery;
- provider errors, rate limits, reconnects, duplicate events, and delivery metadata where available;

Do not create an internal message archive. Full inbound/outbound message content and complete provider event objects must not be written to the application database, persisted BullMQ job data, logs, traces, or error reports. The transient event-processing, reconnect, and retry design must be validated as part of foundation engineering.

#### Linked-device policy and group capability dependency

The selected Baileys design does not use Meta Cloud API or Coexistence, so the previous Groups API exclusion is not the active technical constraint. However, Baileys group support and the behavior of the Master Bot WhatsApp Business account must be verified against the pinned release. Baileys is unofficial; applicable platform terms and legal obligations must be respected before production. This does not reopen transport selection or block foundation engineering.

BOT Grup remains deferred until the pinned Baileys release is tested for the required group receive/send behavior and events. Do not assume capability from the transport selection alone.

#### Messaging window dependency

Do not assume Meta Cloud API message-template rules, customer-service windows, or delivery-status semantics apply unchanged to Baileys. Reminder and proactive notification behavior must be checked against the current WhatsApp Business App terms, user expectations/consent, anti-spam restrictions, and the capabilities of the linked-device session. A scheduler does not bypass WhatsApp policy.

### 5.8 Storage and files

Keep structured user and platform data in PostgreSQL. Store binary documents and media in an S3-compatible object store, with metadata and access references in PostgreSQL.

The object storage vendor remains undecided until pricing, region, lifecycle, access control, and bandwidth requirements are compared.

## 6. Proposed application layout

Illustrative monorepo layout:

```text
bot-cloud/
├── apps/
│   ├── web/                 # Next.js static public informational website
│   ├── api/                 # NestJS backend and Baileys socket runtime
│   └── worker/              # Background job process from shared domain modules
│
├── packages/
│   ├── contracts/           # Shared schemas and API contracts
│   ├── database/            # ORM schema, SQL migrations, database utilities
│   ├── ai/                  # Provider adapters and orchestration interfaces
│   ├── whatsapp/            # Baileys adapter and normalized socket events
│   ├── config/              # Typed shared configuration
│   └── observability/       # Logging and telemetry conventions
│
├── infra/
│   └── deployment/          # Hostless deployment configuration and runtime assets; no local Docker Compose
│
└── docs/
```

This is a proposed layout, not a committed repository restructure.

## 7. Architectural flow (conceptual)

1. WhatsApp delivers a live event through the Baileys linked-device socket.
2. The WhatsApp adapter normalizes the event and passes only the data needed for the current operation to the processing pipeline.
3. The API records only the minimum justified event metadata; it does not persist the message body or complete provider event object.
4. The adapter resolves the sender using Baileys JID/LID identities, routes the OWNER to the dedicated OWNER path, or automatically provisions an unknown non-OWNER sender as a USER.
5. The current message content is passed through a transient in-process path. Persist only justified provider event/message identifiers and operational metadata for deduplication and idempotency; do not place message bodies into PostgreSQL-backed BullMQ jobs. Validate duplicate events, reconnect, and ambiguous outcomes under ADR-018.
6. The runtime resolves the USER and relevant virtual bot configuration, then invokes the required platform capability/provider adapter.
7. The WhatsApp adapter sends the required outbound message through the Baileys socket without persisting a durable copy of its body.
8. Delivery status and operational outcomes may be recorded as minimal metadata.

The OWNER approved synchronous in-memory processing for current WhatsApp message content. BullMQ is restricted to durable metadata-only jobs. A technical spike must validate this selected path; an alternative requires new evidence and explicit review, not silent introduction.

## 8. Alternatives considered

| Area | Alternative | Why it is not the primary recommendation |
|---|---|---|
| Backend | Fastify or Hono directly | Leaner HTTP frameworks, but more application conventions and domain structure must be assembled manually. Reconsider if NestJS proves too heavy for the actual scope. |
| Backend | Express | Familiar ecosystem, but less compelling than NestJS for the required domain structure. |
| Frontend | Vite + React static site | A valid alternative for a small static information site; Next.js is already approved and will be used for the public website export. |
| Database | MongoDB | Document flexibility is useful for some data, but core account ownership, entitlements, configuration relations, and billing favor relational integrity. |
| ORM | Prisma ORM 8 | A valid contract-driven alternative; consider if higher-level data-model abstraction is prioritized and its new major release passes the Neon integration spike. |
| Agent runtime | LangGraph from day one | Valuable for complex stateful agent workflows, but adds orchestration concepts before the product's actual workflows are known. |
| Queue | Managed cloud queue | A valid alternative if a cloud provider is selected and managed operations are preferable. Keep a queue interface so the provider can change. |
| WhatsApp | Meta Cloud API | Official API integration with webhook delivery and business onboarding, but no longer selected by the OWNER. It may be reconsidered only through a separate approved transport change. |

## 9. Decisions deliberately left open

The following are not selected or fully specified yet:

- Hostless deployment region, resource sizing, and exact web/API/worker resource mapping.
- Whether a dedicated Redis/Valkey service will be needed later for high-throughput queueing or resource isolation.
- Exact Alibaba API/product surface, specific model, region, endpoint, generation parameters, model routing, failover behavior, and commercial limits. Alibaba is approved as the initial provider; these implementation details remain open.
- AI SDK / integration library and whether LangGraph is justified by actual workflow requirements.
- QR/pairing UX and production platform/legal/security readiness checks (without reopening transport selection); encrypted auth-state persistence; recovery/revocation; reconnect and single-socket ownership; JID/LID alias mapping; Node.js 26/Hostless compatibility; and group capability testing.
- Public website pages, design, copy, SEO, domain, supported languages, legal footer, and content governance. The static/no-backend scope is approved under ADR-015.
- OWNER commands/path details; USER lifecycle beyond first-interaction enrollment; Baileys JID/LID alias update and account recovery rules; tool authorization and confirmation policy.
- Object storage vendor.
- Observability backend and alerting provider.
- Automated payment provider and commercial automation are outside current implementation scope under PD-018. The OWNER handles any current commercial arrangements manually/off-platform. Reconsider payment integration only after explicit scope approval.
- Workspace members and package responsibilities are approved by ADR-021. Implementation must verify dependency direction, build order, and root/workspace script conventions.
- CI workflow implementation, branch protection, and required-check configuration.

A separate user-facing web authentication provider and a separate third-party secrets manager are not required for the initial release. WhatsApp is the operational channel, while Hostless environment variables and built-in Secrets handle deployed runtime secret injection. Secret rotation, least-privilege access, and local secret-file hygiene remain required.

## 10. Risks and validation tasks

- Verify compatibility of NestJS 12.x, Node.js 26.x, Neon PostgreSQL 18.7, Drizzle ORM 0.45.x, Drizzle Kit 0.31.x, node-postgres (`pg`), BullMQ 6.x, and `@nestjs/bullmq` 12.x before locking exact package patches.
- Test the approved Drizzle path against Neon's pooled runtime endpoint and direct migration endpoint, including connection lifecycle and transaction behavior.
- Confirm the Neon region, plan, compute configuration, branch strategy, backup/restore needs, and required PostgreSQL extensions.
- Test Drizzle with Neon's pooled runtime URL and direct migration URL.
- Test BullMQ's PostgreSQL backend with Neon's direct (non-pooled) URL; verify `LISTEN` / `NOTIFY`, pool sizing, dedicated listener counts, graceful shutdown, and Neon `max_connections` capacity.
- Benchmark BullMQ PostgreSQL backend throughput and latency using representative Bot Cloud job types; compare with a Redis/Valkey backend only if the workload needs a separate queue datastore.
- Verify a transactional outbox path for business transactions that must reliably schedule follow-up jobs; make consumers idempotent.
- Build a Baileys technical spike that pairs a test Master Bot account, receives a live socket event, and sends a controlled response while proving that message content and session credentials are not persisted or exposed in PostgreSQL/BullMQ payloads or observability data. Validate auth-state protection, reconnect, idempotency, and runtime compatibility before production.
- Confirm the Master Bot WhatsApp Business app is active on the OWNER-controlled primary phone, pair the Bot Cloud runtime as a linked device, validate OWNER identity resolution from the separate personal number, and test required Baileys group capabilities.
- Validate Baileys reconnects, duplicate socket events, rate limiting, and safe outbound retry behavior.
- Test tenant isolation between two USER accounts.
- Confirm worker idempotency for delayed and retried jobs.
- Estimate minimum production cost for database, queue/cache, compute, storage, AI usage, and WhatsApp messaging.

## 11. Decision status and next steps

The following foundation and initial product-interface decisions are approved:

1. **Approved:** Primary authoring language: TypeScript-first, with JavaScript supported (ADR-001).
2. **Approved:** Runtime: Node.js 26 LTS (ADR-003).
3. **Approved:** Backend framework and architecture style: NestJS 12.x + Modular Monolith (ADR-002).
4. **Approved:** Frontend framework: Next.js 16 App Router + React 19.x (ADR-004).
5. **Approved:** Database hosting provider: Neon (ADR-005).
6. **Approved:** Database engine baseline: PostgreSQL 18.x (ADR-007).
7. **Approved:** ORM and migration tooling: Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (pg) (ADR-006).
8. **Approved:** Queue and background jobs: BullMQ 6.x + @nestjs/bullmq 12.x using the Neon PostgreSQL backend (ADR-008). Redis/Valkey remains a deferred fallback if benchmarks justify a separate datastore.
9. **Approved:** Application hosting and deployment platform: Hostless; Docker is deployment/runtime-only and is not used for local development (ADR-009).
10. **Approved:** Initial AI provider is Alibaba Cloud behind a provider-neutral adapter; AI use is limited to reasoning and tool selection/execution, not chatbot conversations (ADR-010 / ADR-016).
11. **Approved:** Public website is informational/static with no website backend, dashboard, user login, or private data (ADR-015).
12. **Approved:** One dedicated Master Bot WhatsApp Business Number is the shared sender; the OWNER uses a separate personal WhatsApp identity to contact and operate it (ADR-013).
13. **Superseded:** Meta Business App + Cloud API Coexistence was replaced by the Baileys linked-device model (ADR-018).
14. **Approved:** OWNER has a dedicated interaction path and non-OWNER senders are automatically enrolled as USERs on first valid interaction (PD-012 / PD-013).
15. **Superseded:** Meta BSUID webhook identity mapping was replaced by Baileys JID/LID identity mapping (PD-020 / ADR-018).
16. **Approved:** No separate third-party secrets manager for the initial release; use Hostless environment variables and built-in Secrets for deployed workloads (ADR-009 / ADR-011).
17. **Approved:** GitHub Actions for CI and Hostless for deployment/CD; PR previews only if supported (ADR-022).

Remaining engineering validation includes exact Alibaba model/API and tool-calling capabilities, Baileys linked-device session handling, socket-event idempotency, BOT Grup capability, website content, Hostless deployment topology, backup/recovery targets, observability, and remaining test/security details. OWNER and Master Bot number configuration, synchronous message processing, test-account isolation, CI/CD responsibility split, and workspace layout are already decided in ADR-021/ADR-022.

Record each accepted technical choice as an Architecture Decision Record (ADR). Do not treat this evaluation as approval by itself.

## 12. Official references

All references below were checked on 2026-12-25.

- Node.js release schedule: https://nodejs.org/en/about/previous-releases
- Node.js 26.13.1 release: https://nodejs.org/en/blog/release/v26.13.1
- Node.js 26.13.1 archive: https://nodejs.org/en/download/archive/v26.13.1
- NestJS HTTP adapters and performance: https://docs.nestjs.com/techniques/performance
- NestJS releases: https://github.com/nestjs/nest/releases
- Next.js support policy: https://nextjs.org/support-policy
- Next.js App Router: https://nextjs.org/docs/app
- Next.js v16 upgrade guide: https://nextjs.org/docs/app/guides/upgrading/version-16
- Next.js React version support: https://nextjs.org/docs/messages/react-version
- Neon PostgreSQL version support and minor-update policy: https://neon.com/docs/postgresql/postgres-version-support
- PostgreSQL versioning policy: https://www.postgresql.org/support/versioning/
- PostgreSQL 18 release notes: https://www.postgresql.org/docs/18/release.html
- Neon PostgreSQL compatibility: https://neon.com/docs/reference/compatibility
- Neon supported PostgreSQL extensions: https://neon.com/docs/extensions/pg-extensions
- Neon connection methods: https://neon.com/docs/connect/choose-connection
- Neon connection pooling: https://neon.com/docs/connect/connection-pooling
- Neon serverless driver: https://neon.com/docs/serverless/serverless-driver
- Prisma ORM 8 release status: https://www.prisma.io/docs/orm/release-status
- Prisma ORM 8 supported databases: https://www.prisma.io/docs/orm/supported-databases
- Prisma ORM 8 core concepts: https://www.prisma.io/docs/orm/core-concepts
- Prisma ORM 8 migrations: https://www.prisma.io/docs/orm/migrations/how-migrations-work
- Drizzle PostgreSQL guide: https://orm.drizzle.team/docs/get-started-postgresql
- Drizzle Neon integration: https://orm.drizzle.team/docs/connect-neon
- Neon Drizzle guide (stable package versions for Node.js): https://neon.com/docs/guides/drizzle
- Drizzle migrations: https://orm.drizzle.team/docs/migrations
- node-postgres documentation: https://node-postgres.com/
- BullMQ introduction: https://docs.bullmq.io/guide/introduction
- BullMQ architecture: https://docs.bullmq.io/guide/architecture
- BullMQ PostgreSQL backend: https://docs.bullmq.io/guide/postgresql
- Hostless overview and resource types: https://docs.hostless.cloud/overview
- Hostless app build and runtime lifecycle: https://docs.hostless.cloud/app/overview
- Hostless environment variables: https://docs.hostless.cloud/app/envvars
- Hostless Secrets and references: https://docs.hostless.cloud/app/secrets
- Alibaba Cloud Model Studio OpenAI-compatible API: https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope
- Alibaba Cloud Model Studio Base URL overview: https://www.alibabacloud.com/help/en/model-studio/base-url
- BullMQ NestJS integration: https://docs.bullmq.io/guide/nestjs
- NestJS queues and PostgreSQL backend configuration: https://docs.nestjs.com/application/queues
- NestJS transactional outbox: https://docs.nestjs.com/reliability/outbox
- Neon connection pooling and transaction-mode limitations: https://neon.com/docs/connect/connection-pooling
- Vercel AI SDK: https://ai-sdk.dev/docs/introduction
- LangGraph overview: https://docs.langchain.com/oss/javascript/langgraph/overview
- Baileys v7.2.4 release: https://github.com/WhiskeySockets/Baileys/releases/tag/v7.2.4
- Baileys security policy: https://github.com/WhiskeySockets/Baileys/security
- WhatsApp Terms for WhatsApp Business App: https://www.whatsapp.com/legal/WhatsApp-Terms-for-WhatsApp-Business-App
- Next.js static export: https://nextjs.org/docs/app/guides/static-exports
- Hostless static sites: https://docs.hostless.cloud/overview
- Hostless deployments and rollbacks: https://docs.hostless.cloud/app/deployments
- GitHub Actions workflow triggers: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- Neon restore history window: https://neon.com/docs/introduction/branching


## 13. OWNER-approved foundation decisions (2026-12-26)

This evaluation must be read together with ADR-021 and ADR-022. The following are no longer proposals:

- Workspace structure and package responsibilities: approved in ADR-021.
- OWNER identity: `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` are configured through deployment environment variables; number changes require redeployment.
- WhatsApp message processing: synchronous in-memory processing; BullMQ is metadata-only.
- WhatsApp integration testing: dedicated test account/number with isolated auth state and credentials.
- CI/CD: GitHub Actions CI and Hostless CD; PR previews only if Hostless supports them.

Metadata retention periods have not been approved. Engineering must prepare a minimization-first field inventory and proposed retention schedule for OWNER review. Backup/recovery is deferred; no RPO, RTO, PITR duration, or backup-retention period is approved. These are not to be inferred from prior recommendations.

Foundation bootstrap authorization is conditional and becomes executable only after documentation reconciliation and closure or explicit OWNER acceptance of all G0 blockers; once executable, it is limited to the scope in the Foundation Readiness Plan. This does not authorize BOT Private, BOT Grup, or production WhatsApp use. Applicable platform terms, legal obligations, and production security/technical readiness remain mandatory; they do not reopen transport selection.


## 14. Foundation engineering recommendations

Detailed recommendations for TypeScript ESM configuration, NestJS NodeAdapter, the Vitest quality toolchain, API/worker lifecycle, typed environment configuration, minimum identity/data model and deployment-configured OWNER identity, metadata-only BullMQ job taxonomy, synchronous processing risks, security baseline, and requirement traceability are maintained in [Foundation Engineering Baseline](foundation-engineering-baseline.md).

The NodeAdapter and Vitest toolchain are OWNER-approved under ADR-023; G0-06 and G0-07 remain open only for compatibility evidence and exact version pinning. The synchronous in-memory processing decision does not authorize an ephemeral message-body store or handoff; see ADR-022 and the Foundation Engineering Baseline.


## 15. Approved HTTP adapter and quality toolchain

The OWNER approved NestJS NodeAdapter and Vitest + `@nestjs/testing` + ESLint/typescript-eslint + Prettier on 2026-12-26. See [ADR-023](decisions/ADR-023-initial-http-adapter-and-quality-toolchain.md). G0-06 and G0-07 are resolved at decision level only; adapter compatibility and repeatable CI evidence remain required.
