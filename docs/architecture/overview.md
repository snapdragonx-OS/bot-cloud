# Architecture Overview

**Status:** DRAFT — initial architectural framing only  
**Version:** 0.1  
**Implementation status:** NOT STARTED  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Architectural objective

Support multiple USER-owned virtual bot configurations through one dedicated platform-wide Master Bot WhatsApp Business Number connected to Meta Cloud API. The OWNER uses a separate personal WhatsApp identity to contact and operate that Master Bot sender, while USERs interact through their own WhatsApp accounts.

## 2. Approved application foundation

The OWNER has approved:
- **Next.js 16 App Router + React 19.x + TypeScript** as the web frontend foundation.
- **NestJS 12.x** as the backend framework.
- **Modular Monolith** as the initial backend architecture style.
- **Node.js 26 LTS** as the runtime line for development, CI, and production.
- **Neon** as the managed PostgreSQL provider.
- **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`)** as the approved database access and migration stack.
- **BullMQ 6.x + `@nestjs/bullmq` 12.x with the Neon PostgreSQL backend** as the approved background job and queue foundation.
- **Hostless** as the approved application hosting and deployment platform; Docker is deployment/runtime-only and is not used for local development.
- **Alibaba Cloud** as the initial AI model provider, behind a mandatory provider-neutral adapter so the provider can be replaced without rewriting business logic.
- **WhatsApp as the sole operational channel** for OWNER and USER; the approved connection is Meta WhatsApp Business Platform Cloud API with a dedicated Master Bot sender and a separate OWNER personal WhatsApp identity (ADR-013). The initial Next.js web application is a dashboard only, with no separate user-facing web authentication provider.

See [ADR-001](decisions/ADR-001-typescript-javascript.md), [ADR-002](decisions/ADR-002-nestjs-modular-monolith.md), [ADR-003](decisions/ADR-003-nodejs-26-lts.md), [ADR-004](decisions/ADR-004-nextjs-16-react-frontend.md), [ADR-005](decisions/ADR-005-neon-postgresql-provider.md), [ADR-006](decisions/ADR-006-drizzle-orm-postgresql.md), and [ADR-007](decisions/ADR-007-postgresql-18-baseline.md), [ADR-008](decisions/ADR-008-bullmq-postgresql-queue.md), [ADR-009](decisions/ADR-009-hostless-hosting-deployment.md), [ADR-010](decisions/ADR-010-alibaba-ai-provider.md), [ADR-011](decisions/ADR-011-whatsapp-operations-dashboard-only.md), and [ADR-012](decisions/ADR-012-whatsapp-owned-message-content.md), and [ADR-013](decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md).

Use one cohesive backend codebase with explicit NestJS domain modules. The HTTP API/webhook application and background workers may run as separate processes while sharing domain modules. Do not create microservices for each feature at the beginning. Extract a module only when measured operational or scaling requirements justify it.

## 3. Conceptual responsibilities

The following are responsibility areas for investigation, not a finalized service decomposition:

- **WhatsApp integration:** Receives Meta Cloud API webhook events and sends outbound messages from the platform's dedicated Master Bot WhatsApp Business Number.
- **Webhook ingress:** Accepts provider events and validates authenticity.
- **Identity and ownership:** Resolves the validated sender identity to the OWNER or USER account. The OWNER's personal WhatsApp identity is separate from the Master Bot sender identity.
- **Routing:** Determines which virtual bot configuration should handle an inbound interaction.
- **Bot runtime:** Executes the selected bot's configured behavior.
- **Feature modules:** Provide independent personal and group capabilities as their specifications are approved.
- **Configuration storage:** Persists user and bot configuration data.
- **Background workers:** Process scheduled tasks, retries, and work that should not block webhook handling.
- **Operational telemetry:** Records delivery outcomes, failures, usage counters, and diagnostic metadata.

## 4. Technology proposal

See the separate [Technology Stack Evaluation](technology-stack-evaluation.md) for the current researched recommendation and alternatives.

The frontend framework, Neon managed PostgreSQL provider, Drizzle ORM stack, PostgreSQL 18.x baseline, BullMQ PostgreSQL queue foundation, Hostless hosting platform, Alibaba as the initial AI provider, and WhatsApp-only operations with a dashboard-only web surface are approved under ADR-004 through ADR-011. Exact Alibaba API/model, Hostless resource mapping, dashboard data visibility, and HTTP adapter remain open.

## 5. Product interaction boundary

All OWNER and USER product operations are carried out through WhatsApp. The initial web application is a dashboard only and does not issue bot commands, change bot configuration, or perform operational writes. No separate user-facing web authentication provider is selected for the initial release.

Inbound WhatsApp sender identity must be validated and mapped to the correct OWNER or USER account. The dedicated Master Bot number is the shared Cloud API sender; the OWNER's personal WhatsApp number is a separate identity used to contact it and authorize OWNER operations. Backend authorization, account ownership, and tenant isolation remain mandatory. Dashboard viewer access and data-visibility rules must be defined before private or account-specific information is exposed.

Deployed runtime credentials (Neon URLs, WhatsApp credentials, Alibaba API keys, and webhook secrets) are supplied through Hostless environment variables and its built-in Secrets feature. A separate third-party secrets manager is not required initially. Never place secrets in Git, client-side bundles, or application logs.

## 6. Isolation requirements

These are architectural requirements to validate and refine against the approved product flows:

- A USER must not read or modify another USER's bot configuration.
- Runtime context must be scoped to the correct USER and virtual bot.
- Routing must not accidentally cross USER boundaries.
- Provider events must be validated and handled idempotently where applicable.
- Inbound/outbound message bodies and full transcripts must not be persisted; logs, traces, metrics labels, and error reports must not capture message content.
- BullMQ's persisted PostgreSQL job payloads must not contain full WhatsApp message bodies or webhook payloads.

## 7. Database platform

Neon is the approved managed PostgreSQL provider (ADR-005), and **PostgreSQL 18.x is the approved database baseline (ADR-007)**. The existing `bot-cloud` / `production` / `neondb` environment reported PostgreSQL 18.7 in a read-only version query on 2026-12-25. The patch version is not pinned; Neon manages supported minor updates. **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`) are the approved database access and migration tools (ADR-006).** Normal API and worker traffic should use Neon's pooled connection by default; schema migrations should use a direct connection.

See [ADR-005 — Neon as the Managed PostgreSQL Provider](decisions/ADR-005-neon-postgresql-provider.md), [ADR-006 — Drizzle ORM](decisions/ADR-006-drizzle-orm-postgresql.md), [ADR-007 — PostgreSQL 18 Baseline](decisions/ADR-007-postgresql-18-baseline.md), and the [Technology Stack Evaluation](technology-stack-evaluation.md).

## 8. Background jobs and queue — approved by ADR-008

Bot Cloud uses **BullMQ 6.x + `@nestjs/bullmq` 12.x** with the BullMQ PostgreSQL backend on Neon PostgreSQL 18.x. The backend must use a direct, non-pooled Neon connection because it relies on `LISTEN` / `NOTIFY`; do not use the pooled `-pooler` endpoint for BullMQ. Ordinary Drizzle runtime queries may continue using the pooled endpoint, while Drizzle Kit migrations use a direct connection. Keep BullMQ's internal `bullmq` schema under BullMQ's migration ownership.

Bound PostgreSQL pools and account for dedicated listener connections against the selected Neon compute's connection limit. Job processors must be idempotent. Use a transactional outbox for business operations where database commits and follow-up job scheduling must be reliable. Benchmark throughput, latency, and resource contention before production. Redis/Valkey remains a fallback only if measured workload requirements justify a separate queue datastore; outstanding jobs require an explicit drain or migration plan when changing backends. See [ADR-008](decisions/ADR-008-bullmq-postgresql-queue.md) and the [Technology Stack Evaluation](technology-stack-evaluation.md) for the validation tasks.

## 9. Data minimization

Bot Cloud is not an AI chatbot product and must not create an internal archive of WhatsApp conversations. Do not persist inbound or outbound message bodies, complete webhook payloads, full chat transcripts, or persistent conversational memory in the platform database. WhatsApp remains the user's messaging surface; Bot Cloud does not mirror the user's message history.

The internal database is limited to durable platform records (accounts, bot configuration, ownership, identity and routing references) and minimum justified operational metadata (for example, event identifiers needed for idempotency, delivery outcomes, usage counters, and security/diagnostic metadata). Each retained field must have a documented purpose and retention period.

Message content may be handled transiently for the current operation only. It must not leak into PostgreSQL-backed BullMQ job payloads, application logs, traces, metrics labels, or error dumps. The exact reliable transient handoff between webhook and runtime, including retry behavior, remains a foundation engineering task; it must not be solved by persisting message content.

## 10. WhatsApp capability validation

The architecture must be based on the selected official WhatsApp API and its documented capabilities.

Meta currently documents the Groups API, but access requires Official Business Account status and the feature has group-size and message-type limitations. See the [Technology Stack Evaluation](technology-stack-evaluation.md) and the official [Groups API documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups).

## 11. Architecture decision status

This document records the approved high-level backend/runtime foundation, not a complete detailed architecture. Component boundaries, API contracts, identity/routing rules, storage, security, scaling, HTTP adapter, and deployment will be documented after requirements are designed and validated.
