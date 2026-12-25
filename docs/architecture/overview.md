# Architecture Overview

**Status:** DRAFT — initial architectural framing only  
**Version:** 0.1  
**Implementation status:** NOT STARTED  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Architectural objective

Support multiple user-owned virtual bot configurations through one platform-owned WhatsApp sender connection while preserving isolation between users.

## 2. Approved application foundation

The OWNER has approved:
- **Next.js 16 App Router + React 19.x + TypeScript** as the web frontend foundation.
- **NestJS 12.x** as the backend framework.
- **Modular Monolith** as the initial backend architecture style.
- **Node.js 26 LTS** as the runtime line for development, CI, and production.
- **Neon** as the managed PostgreSQL provider.
- **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`)** as the approved database access and migration stack.
- **BullMQ 6.x + `@nestjs/bullmq` 12.x with the Neon PostgreSQL backend** as the approved background job and queue foundation.

See [ADR-001](decisions/ADR-001-typescript-javascript.md), [ADR-002](decisions/ADR-002-nestjs-modular-monolith.md), [ADR-003](decisions/ADR-003-nodejs-26-lts.md), [ADR-004](decisions/ADR-004-nextjs-16-react-frontend.md), [ADR-005](decisions/ADR-005-neon-postgresql-provider.md), [ADR-006](decisions/ADR-006-drizzle-orm-postgresql.md), and [ADR-007](decisions/ADR-007-postgresql-18-baseline.md), and [ADR-008](decisions/ADR-008-bullmq-postgresql-queue.md).

Use one cohesive backend codebase with explicit NestJS domain modules. The HTTP API/webhook application and background workers may run as separate processes while sharing domain modules. Do not create microservices for each feature at the beginning. Extract a module only when measured operational or scaling requirements justify it.

## 3. Conceptual responsibilities

The following are responsibility areas for investigation, not a finalized service decomposition:

- **WhatsApp integration:** Receives provider events and sends outbound messages through the owner's connected sender.
- **Webhook ingress:** Accepts provider events and validates authenticity.
- **Identity and ownership:** Resolves the platform USER associated with a virtual bot configuration.
- **Routing:** Determines which virtual bot configuration should handle an inbound interaction.
- **Bot runtime:** Executes the selected bot's configured behavior.
- **Feature modules:** Provide independent personal and group capabilities as their specifications are approved.
- **Configuration storage:** Persists user and bot configuration data.
- **Background workers:** Process scheduled tasks, retries, and work that should not block webhook handling.
- **Operational telemetry:** Records delivery outcomes, failures, usage counters, and diagnostic metadata.

## 4. Technology proposal

See the separate [Technology Stack Evaluation](technology-stack-evaluation.md) for the current researched recommendation and alternatives.

The frontend framework, Neon managed PostgreSQL provider, Drizzle ORM stack, PostgreSQL 18.x baseline, and BullMQ PostgreSQL queue foundation are approved under ADR-004 through ADR-008. AI model provider, application compute hosting, deployment provider, and HTTP adapter remain open.

## 5. Isolation requirements

These are architectural requirements to validate and refine against the approved product flows:

- A USER must not read or modify another USER's bot configuration.
- Runtime context must be scoped to the correct USER and virtual bot.
- Routing must not accidentally cross USER boundaries.
- Provider events must be validated and handled idempotently where applicable.
- Logs must avoid unnecessary message-content retention.

## 6. Database platform

Neon is the approved managed PostgreSQL provider (ADR-005), and **PostgreSQL 18.x is the approved database baseline (ADR-007)**. The existing `bot-cloud` / `production` / `neondb` environment reported PostgreSQL 18.7 in a read-only version query on 2026-12-25. The patch version is not pinned; Neon manages supported minor updates. **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`) are the approved database access and migration tools (ADR-006).** Normal API and worker traffic should use Neon's pooled connection by default; schema migrations should use a direct connection.

See [ADR-005 — Neon as the Managed PostgreSQL Provider](decisions/ADR-005-neon-postgresql-provider.md), [ADR-006 — Drizzle ORM](decisions/ADR-006-drizzle-orm-postgresql.md), [ADR-007 — PostgreSQL 18 Baseline](decisions/ADR-007-postgresql-18-baseline.md), and the [Technology Stack Evaluation](technology-stack-evaluation.md).

## 7. Background jobs and queue — approved by ADR-008

Bot Cloud uses **BullMQ 6.x + `@nestjs/bullmq` 12.x** with the BullMQ PostgreSQL backend on Neon PostgreSQL 18.x. The backend must use a direct, non-pooled Neon connection because it relies on `LISTEN` / `NOTIFY`; do not use the pooled `-pooler` endpoint for BullMQ. Ordinary Drizzle runtime queries may continue using the pooled endpoint, while Drizzle Kit migrations use a direct connection. Keep BullMQ's internal `bullmq` schema under BullMQ's migration ownership.

Bound PostgreSQL pools and account for dedicated listener connections against the selected Neon compute's connection limit. Job processors must be idempotent. Use a transactional outbox for business operations where database commits and follow-up job scheduling must be reliable. Benchmark throughput, latency, and resource contention before production. Redis/Valkey remains a fallback only if measured workload requirements justify a separate queue datastore; outstanding jobs require an explicit drain or migration plan when changing backends. See [ADR-008](decisions/ADR-008-bullmq-postgresql-queue.md) and the [Technology Stack Evaluation](technology-stack-evaluation.md) for the validation tasks.

## 8. Data minimization

Do not persist full message histories centrally by default.

The future design must distinguish:
- durable platform records (accounts, bot configuration, ownership, routing metadata);
- operational records (delivery status, errors, usage and audit metadata);
- transient processing data (message payloads and short-lived context);
- optional conversation history, if later approved as a product feature.

The exact data model, retention periods, and client-side behavior remain undecided.

## 9. WhatsApp capability validation

The architecture must be based on the selected official WhatsApp API and its documented capabilities.

Meta currently documents the Groups API, but access requires Official Business Account status and the feature has group-size and message-type limitations. See the [Technology Stack Evaluation](technology-stack-evaluation.md) and the official [Groups API documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups).

## 10. Architecture decision status

This document records the approved high-level backend/runtime foundation, not a complete detailed architecture. Component boundaries, API contracts, identity/routing rules, storage, security, scaling, HTTP adapter, and deployment will be documented after requirements are designed and validated.
