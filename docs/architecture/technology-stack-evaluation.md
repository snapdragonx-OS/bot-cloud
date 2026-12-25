# Technology Stack Evaluation

**Document ID:** TECH-EVAL-001  
**Status:** DRAFT — evaluation with individually approved decisions  
**Version:** 0.5  
**Approval authority:** OWNER  
**Created:** 2026-12-25  
**Last updated:** 2026-12-25  
**Implementation status:** NOT STARTED

## 1. Purpose

This document evaluates the proposed technical foundation for Bot Cloud before detailed BOT Private and BOT Grup feature design proceeds.

It is an evaluation document, not a blanket approval of the entire stack. Individual accepted choices are recorded in Architecture Decision Records (ADRs). The language decision (ADR-001), backend framework / architecture style (ADR-002), runtime line (ADR-003), frontend framework (ADR-004), and database hosting provider (ADR-005) are approved. The exact PostgreSQL major-version policy and ORM, along with other remaining selections, are still open. PostgreSQL 18.7 is the observed version in the existing Neon production branch.

## 2. Product and engineering context

The foundation must support:

- One OWNER-controlled WhatsApp sender identity shared by the platform.
- Separate USER accounts and isolated virtual bot configurations.
- Private bot experiences and a group mode, subject to WhatsApp API capability and eligibility.
- Multiple modular capabilities that can be introduced independently.
- AI model and tool-provider abstraction to avoid unnecessary vendor lock-in.
- Webhook-driven message intake and outbound delivery.
- Background work such as reminders, scheduled tasks, retries, and longer-running operations.
- Data minimization: do not persist complete message histories centrally by default.
- Growth without requiring a microservices architecture from the first release.

## 3. Approved architectural style — ADR-002

The OWNER has approved a **Modular Monolith** as the initial backend architecture. The backend will be one cohesive codebase with clear NestJS domain modules. HTTP/webhook handling and background workers may run as separate processes while sharing the same codebase and domain modules.

Do not create a microservice for each feature or domain at the beginning. A module may be extracted into a separate service only when measured scaling, reliability, deployment, security, or team-ownership requirements justify the additional operational complexity.

See [ADR-002 — NestJS 12.x and Modular Monolith Backend](decisions/ADR-002-nestjs-modular-monolith.md).

## 4. Proposed primary stack

| Layer | Recommendation | Purpose | Status |
|---|---|---|---|
| Primary language | TypeScript-first; JavaScript supported | TypeScript is the primary authoring language; JavaScript remains supported for runtime/ecosystem compatibility. | APPROVED — ADR-001 |
| Runtime | Node.js 26 LTS | Primary runtime line for development, CI, and production. | APPROVED — ADR-003 |
| Backend framework | NestJS 12.x | Structured modules, dependency injection, guards, validation, testing, and maintainable domain boundaries. | APPROVED — ADR-002 |
| Backend architecture style | Modular Monolith | One backend codebase with explicit domain modules; API and worker processes may run separately. | APPROVED — ADR-002 |
| HTTP adapter | NestJS NodeAdapter | Native Node HTTP adapter; NestJS v12.3 documentation recommends it for new applications. | Proposed |
| Web application | Next.js 16 App Router + React 19.x | Approved frontend framework and UI foundation. Dashboard features and first-release scope remain subject to product requirements. | APPROVED — ADR-004 |
| Database provider | Neon | Managed PostgreSQL provider selected by the OWNER. | APPROVED — ADR-005 |
| Database engine/version | PostgreSQL 18.x is the leading baseline candidate; existing Neon production branch reports 18.7 | Authoritative relational store for accounts, ownership, bot configuration, and operational records. Verify extension and ORM/driver requirements before locking the standard major version. | Observed 18.7; standard version decision OPEN |
| ORM / migrations | Drizzle ORM 0.45 + Drizzle Kit 0.31 | Recommended candidate: TypeScript schema, SQL-like typed queries, inspectable SQL migrations, and an official Neon guide for long-running Node.js servers. | Proposed recommendation — OWNER approval pending |
| Alternative ORM | Prisma ORM 8.x | Contract-driven typed data access and migration workflow; PostgreSQL is GA, but v8 is a very recent major release with a redesigned contract, query API, and CLI. | Evaluated alternative — not selected |
| Background jobs | BullMQ 6.x | Queue, worker, retry, delayed job, priority, and scheduled job handling. | Proposed |
| Queue/cache store | Redis-compatible service or Valkey | Queue backend, short-lived cache, and coordination. | Proposed |
| AI integration | Vercel AI SDK Core behind internal provider adapters | Multi-provider model access, structured outputs, tool calls, and streaming. | Proposed |
| Agent orchestration | Application-owned orchestration initially; evaluate LangGraph for complex stateful workflows | Keep simple flows explicit; add a graph runtime when durable multi-step agent behavior is justified. | Proposed |
| WhatsApp | Official WhatsApp Business Platform Cloud API | Official message API and webhook integration. | Proposed |
| File storage | S3-compatible object storage | Audio, documents, images, and other binary files. | Proposed |
| Monorepo/package manager | pnpm Workspaces + Turborepo | Shared packages and consistent scripts across web, API, and workers. | Proposed |
| Local development | Docker Compose | Reproducible local PostgreSQL and queue/cache environment. | Proposed |
| Production packaging | Docker/OCI containers | Portable deployment across hosting providers. | Proposed |
| Observability | OpenTelemetry-compatible instrumentation | Standardized traces, metrics, and logs. | Proposed |
| CI | GitHub Actions | Automated checks, tests, and build verification. | Proposed |

Versions are major-line recommendations based on official documentation available on 2026-12-25. Before implementation, verify each package's latest stable patch, security advisories, and compatibility matrix; do not install alpha, beta, release-candidate, or canary versions for production without explicit justification.

## 5. Why these choices

### 5.1 TypeScript, JavaScript, and Node.js

**Approved language:** TypeScript is the primary authoring language. JavaScript remains supported for the Node.js ecosystem, runtime execution, libraries, and tooling where appropriate. See [ADR-001](decisions/ADR-001-typescript-javascript.md).

**Approved runtime:** Node.js 26 LTS is the primary runtime line for development, CI, and production. See [ADR-003](decisions/ADR-003-nodejs-26-lts.md).

The OWNER's local environment has Node.js 26.13.1 and npm 11.20.0. Official Node.js release information lists v26 as LTS; v26.13.1 is available in the official download archive. Use current security-patched releases within the 26.x line and verify exact patch versions during project bootstrap.

Python is not required for the initial backend. A separate Python service can be introduced later if a concrete workload—such as specialized document, audio, image, or machine-learning processing—benefits from its ecosystem.

### 5.2 NestJS backend

**Approved:** NestJS 12.x is the backend framework (ADR-002). Its module system, dependency injection, guards, pipes, interceptors, and testing utilities provide consistent boundaries for Bot Cloud's domains: identity, onboarding, WhatsApp integration, routing, bot runtime, feature modules, memory, scheduling, and operations.

Use a modular structure and enforce boundaries through module interfaces. Do not create a microservice for every module.

NestJS v12.3 introduces the native NodeAdapter and its documentation recommends it for new applications. The NodeAdapter remains a separate proposal; confirm third-party middleware compatibility during the initial technical spike before selecting it.

### 5.3 Next.js frontend — approved by ADR-004

Use **Next.js 16 App Router + React 19.x + TypeScript** for the Bot Cloud web frontend. Select the latest compatible stable patch releases during project bootstrap and pin the exact package versions in the lockfile.

This approval selects the frontend framework; it does not define the dashboard's feature set or decide whether a dashboard is required in the first public release. Account settings, bot configuration, saved information, task management, and OWNER-level platform controls remain examples to evaluate through product discovery, not approved scope.

The WhatsApp webhook, bot runtime, and background workers must not depend on the Next.js frontend being available. Keep the NestJS backend independently deployable.

### 5.4 Neon, PostgreSQL, and ORM selection

**Approved provider:** The OWNER has selected **Neon** as Bot Cloud's managed PostgreSQL provider. See [ADR-005](decisions/ADR-005-neon-postgresql-provider.md). Neon is the hosting/service platform; PostgreSQL remains the database engine.

The OWNER ran a read-only version query against the existing Neon `bot-cloud` project, `production` branch, and `neondb` database on 2026-12-25. The returned version is **PostgreSQL 18.7**. This makes PostgreSQL 18.x the leading baseline candidate for Bot Cloud because it is already the version running in the existing environment; it is not yet a platform-wide version approval.

A separate read-only query of `pg_extension` returned only **`plpgsql` 1.0** as currently installed. This is an installed-extension inventory, not the complete list of extensions supported by Neon. Do not install optional extensions until a concrete feature, query, or integration requires them.

Neon currently supports PostgreSQL 14 through 19. PostgreSQL 18 is the default for new Neon projects. PostgreSQL 19 is available too, but Neon documents that the Data API and data anonymization are not yet supported on PostgreSQL 19 and that some extensions are still unavailable. Confirm required extensions and ORM/driver compatibility before locking the standard PostgreSQL major version.

Use Neon's pooled connection string for normal API and worker application traffic by default. Use the direct connection string for schema migrations and operations requiring a stable PostgreSQL session. Neon pooling uses PgBouncer transaction mode, so session-dependent features such as session-level advisory locks, LISTEN / NOTIFY, and temporary tables must not be assumed to work through the pooled URL.

**ORM remains open:** The OWNER has not approved an ORM yet. The current recommendation is **Drizzle ORM 0.45 + Drizzle Kit 0.31**, with Prisma ORM 8 retained as the principal alternative.

#### Prisma ORM 8

Prisma ORM 8 is generally available for PostgreSQL and supports PostgreSQL 15 and later. It provides a contract-driven data model, typed query API, and migration workflow. However, Prisma ORM 8.0.1 was published on 2026-12-22, only three days before this evaluation. It is a major redesign: `schema.prisma` is replaced by a contract file, queries use a new API, and CLI/migration workflows have changed. PostgreSQL is Generally Available, but the new major version has limited real-world production history at the time of this evaluation.

Prisma remains a valid choice if the project values a more declarative data contract and higher-level query abstraction. It should first pass an implementation spike against the existing Neon PostgreSQL 18.7 environment.

#### Drizzle ORM 0.45

Drizzle is a TypeScript-first SQL-like ORM. Its query builder stays close to SQL, supports typed relational queries, transactions, and parameterized raw SQL. The Neon integration guide currently documents stable `drizzle-orm 0.45` and `drizzle-kit 0.31` for a Node.js server using `pg`. Drizzle's 1.0 line is still documented as a release candidate, so do not use the release-candidate packages for the initial production baseline.

Drizzle Kit can generate SQL migration files from the TypeScript schema, and migrations can be reviewed and edited before being applied. This is a good fit for a PostgreSQL-first project where the team wants to see and control the SQL sent to the database.

#### Recommendation — pending OWNER approval

Prefer **Drizzle ORM 0.45 + Drizzle Kit 0.31 + node-postgres (`pg`)** as the initial Bot Cloud ORM baseline. Use Neon's pooled connection for normal API/worker runtime traffic and a direct connection for schema migration operations. Keep the exact package patches pinned in the lockfile after a compatibility spike.

Reasons:
- Neon publishes a direct integration guide for Drizzle and identifies the `pg` path for long-running Node.js servers.
- The stable versions in that guide avoid adopting Drizzle 1.0 release candidates.
- Drizzle's SQL-like approach gives explicit control over PostgreSQL queries, constraints, transactions, and migrations.
- Prisma ORM 8 is technically compatible with the PostgreSQL major version in use, but its 8.0 release is too recent to prefer over the documented stable Drizzle path without first validating it.

This recommendation does not approve the ORM. Before implementation, verify connection pooling, direct migrations, transaction behavior, PostgreSQL 18.7 data types, query performance for representative Bot Cloud entities, and tenant-isolation constraints. Keep important database constraints, transaction boundaries, indexes, and tenant isolation explicit; do not rely on application typing alone for data integrity.

### 5.5 Background work and queues

Use BullMQ with a Redis-compatible service or Valkey for asynchronous work such as:
- delayed reminders and recurring schedules;
- AI tasks that should not block webhook acknowledgement;
- message sending and retry coordination;
- file processing;
- maintenance and cleanup jobs.

BullMQ provides at-least-once job delivery. Workers must therefore be idempotent: receiving the same event or job more than once must not create duplicate user-visible actions.

PostgreSQL remains the durable system of record. Queue state and caches must not become the only copy of important user data or configuration.

For reliability, consider a transactional outbox pattern: commit the important business event in PostgreSQL, then publish a queue job from that durable record.

### 5.6 AI provider abstraction and orchestration

Use the Vercel AI SDK Core as a provider integration layer candidate for common model operations, structured output, streaming, and tool invocation.

Put an internal provider interface between Bot Cloud business logic and external model vendors. The rest of the application should request capabilities from the platform's provider layer instead of depending directly on a vendor-specific SDK or model name.

Do not select AI model providers, specific models, or an AI gateway vendor in this document.

Start with explicit, deterministic application workflows around model calls. Consider LangGraph only when actual requirements need durable long-running state, branching agent workflows, human approval steps, or resumable execution. Do not introduce an agent framework just because the product uses AI.

### 5.7 WhatsApp integration

Use the official Meta WhatsApp Business Platform Cloud API through its HTTP Graph API and webhooks. Keep it behind an internal WhatsApp adapter so the business logic does not depend on Graph API payloads throughout the codebase.

Do not build the production foundation around unofficial WhatsApp Web automation libraries or browser-session emulation. Meta's Business Platform documentation describes Cloud API and webhooks as the supported programmatic integration route and states that unauthorized third-party tools are prohibited.

The integration layer should separate:
- inbound webhook verification and parsing;
- normalized internal message/event contracts;
- sender and recipient identity mapping;
- message-type handling;
- outbound message composition and delivery;
- provider errors, rate limits, retries, and delivery-status events.

#### Groups API dependency

Meta currently documents an official Groups API. However, eligibility and limits materially affect BOT Grup:
- the business must have Official Business Account (OBA) status;
- Groups API is not available for WhatsApp Business app phone numbers or numbers onboarded to Multi-solution Conversations;
- maximum group participants: 8;
- maximum groups: 10,000 per business number;
- one Cloud API business per group;
- text, media, and text/media templates are supported, while interactive messages are not supported in groups.

Therefore, validate the OWNER's intended WhatsApp account setup and OBA eligibility before treating BOT Grup as technically approved. Do not assume normal one-to-one Cloud API behavior is identical to group behavior.

#### Messaging window dependency

WhatsApp template messages are the documented route for sending messages outside the customer service window. Reminder and proactive notification features must account for template approval, opt-in, pricing, and applicable messaging rules. A scheduler does not bypass WhatsApp policy.

### 5.8 Storage and files

Keep structured user and platform data in PostgreSQL. Store binary documents and media in an S3-compatible object store, with metadata and access references in PostgreSQL.

The object storage vendor remains undecided until pricing, region, lifecycle, access control, and bandwidth requirements are compared.

## 6. Proposed application layout

Illustrative monorepo layout:

```text
bot-cloud/
├── apps/
│   ├── web/                 # Next.js dashboard
│   ├── api/                 # NestJS REST API and WhatsApp webhook
│   └── worker/              # Background job process from shared domain modules
│
├── packages/
│   ├── contracts/           # Shared schemas and API contracts
│   ├── database/            # ORM schema, SQL migrations, database utilities
│   ├── ai/                  # Provider adapters and orchestration interfaces
│   ├── whatsapp/            # Meta Cloud API adapter and normalized events
│   ├── config/              # Typed shared configuration
│   └── observability/       # Logging and telemetry conventions
│
├── infra/
│   └── local/               # Docker Compose and local development services
│
└── docs/
```

This is a proposed layout, not a committed repository restructure.

## 7. Architectural flow (conceptual)

1. Meta sends an event to the NestJS webhook endpoint.
2. The webhook verifies the request, normalizes the payload, and accepts it quickly.
3. The API records the minimum durable event metadata and schedules processing.
4. A worker resolves the USER and the relevant virtual bot context.
5. The bot runtime calls approved features and the selected AI provider adapter.
6. The WhatsApp adapter sends the response through the official Cloud API.
7. Delivery status and operational outcomes are processed asynchronously.

The exact identity resolution, conversation routing, and data persistence rules remain subject to product design and Meta capability validation.

## 8. Alternatives considered

| Area | Alternative | Why it is not the primary recommendation |
|---|---|---|
| Backend | Fastify or Hono directly | Leaner HTTP frameworks, but more application conventions and domain structure must be assembled manually. Reconsider if NestJS proves too heavy for the actual scope. |
| Backend | Express | Familiar ecosystem, but less compelling than NestJS for the required domain structure. |
| Frontend | Vite + React SPA | Good for a client-only dashboard, but Next.js offers integrated routing and server rendering if the dashboard later needs them. |
| Database | MongoDB | Document flexibility is useful for some data, but core account ownership, entitlements, configuration relations, and billing favor relational integrity. |
| ORM | Prisma ORM 8 | A valid contract-driven alternative; consider if higher-level data-model abstraction is prioritized and its new major release passes the Neon integration spike. |
| Agent runtime | LangGraph from day one | Valuable for complex stateful agent workflows, but adds orchestration concepts before the product's actual workflows are known. |
| Queue | Managed cloud queue | A valid alternative if a cloud provider is selected and managed operations are preferable. Keep a queue interface so the provider can change. |
| WhatsApp | Unofficial WhatsApp Web libraries | Not recommended for a paid platform foundation; use the official supported API and its documented requirements. |

## 9. Decisions deliberately left open

The following are not selected yet:

- Hosting/cloud vendor and deployment region.
- Managed services versus self-hosted infrastructure.
- Redis or Valkey hosting vendor.
- Authentication provider and exact account login method.
- Object storage vendor.
- AI model providers, specific models, routing, failover, and commercial limits.
- Secrets manager.
- Observability backend.
- Payment provider.
- Exact WhatsApp API account onboarding route and OBA status.
- Whether a web dashboard is required for the first public release and which dashboard capabilities belong in the initial product scope. The frontend framework itself is approved by ADR-004.

These decisions depend on product requirements, expected usage, budget, and operating preferences.

## 10. Risks and validation tasks

- Verify compatibility of NestJS 12.x, Node.js 26.x, Neon PostgreSQL 18.7, the selected ORM, PostgreSQL driver, and required plugins before locking exact package versions.
- For the recommended Drizzle path, verify the pinned stable Drizzle ORM / Drizzle Kit versions and the node-postgres driver against Neon's pooled and direct endpoints.
- If Prisma ORM 8 remains under consideration, run a separate spike for the new contract, query API, CLI, migrations, and PostgreSQL 18.7 compatibility.
- Confirm the Neon region, plan, compute configuration, branch strategy, backup/restore needs, and required PostgreSQL extensions.
- Test Neon's pooled runtime URL and direct migration URL from the NestJS API and worker processes; verify application behavior under connection pooling and compute wake-up.
- Build a small technical spike that receives a WhatsApp webhook, validates it, queues a job, and sends a response through a test number.
- Confirm the OWNER's business portfolio, WhatsApp Business Account, phone number registration path, and Groups API eligibility.
- Validate webhook retries, duplicate events, rate limiting, and outbound message windows.
- Test tenant isolation between two USER accounts.
- Confirm worker idempotency for delayed and retried jobs.
- Estimate minimum production cost for database, queue/cache, compute, storage, AI usage, and WhatsApp messaging.

## 11. Proposed approval sequence

Approve the remaining foundation decisions one at a time:

1. **Approved:** Primary authoring language: TypeScript-first, with JavaScript supported (ADR-001).
2. **Approved:** Runtime: Node.js 26 LTS (ADR-003).
3. **Approved:** Backend framework and architecture style: NestJS 12.x + Modular Monolith (ADR-002).
4. **Approved:** Frontend framework: Next.js 16 App Router + React 19.x (ADR-004).
5. **Approved:** Database hosting provider: Neon (ADR-005).
6. Database engine/version and ORM: confirm PostgreSQL 18.x as the standard baseline and decide whether to approve the recommended Drizzle ORM path or choose Prisma ORM 8.
7. Queue and background jobs: BullMQ + Redis/Valkey.
8. AI integration strategy: provider abstraction + AI SDK; define conditions for LangGraph.
9. WhatsApp integration: official Cloud API adapter.
10. Authentication, storage, hosting, and observability providers.

Record each accepted choice as an Architecture Decision Record (ADR) or technology decision. Do not treat this evaluation as approval by itself.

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
- Neon PostgreSQL version support: https://neon.com/docs/postgresql/postgres-version-support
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
- BullMQ introduction: https://docs.bullmq.io/guide/introduction
- BullMQ architecture: https://docs.bullmq.io/guide/architecture
- Vercel AI SDK: https://ai-sdk.dev/docs/introduction
- LangGraph overview: https://docs.langchain.com/oss/javascript/langgraph/overview
- Meta WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta WhatsApp Groups API: https://developers.facebook.com/documentation/business-messaging/whatsapp/groups
