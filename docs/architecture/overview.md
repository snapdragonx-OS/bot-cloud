# Architecture Overview

**Status:** DRAFT — high-level architecture with approved product boundaries  
**Version:** 0.2  
**Implementation status:** NOT STARTED  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Architectural objective

Support multiple USER-owned virtual bot configurations through one dedicated Master Bot WhatsApp Business Number connected to Meta's official WhatsApp Business Platform Cloud API. The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot, while USERs interact through their own WhatsApp accounts.

The Master Bot number is intended to remain usable in the WhatsApp Business mobile app through Meta's official Coexistence onboarding, subject to eligibility and documented limitations (ADR-014).

## 2. Approved application foundation

The OWNER has approved:

- **Next.js 16 App Router + React 19.x + TypeScript** as the frontend foundation, used for a public static informational website only (ADR-015).
- **NestJS 12.x** as the backend framework.
- **Modular Monolith** as the initial backend architecture style.
- **Node.js 26 LTS** as the runtime line for development, CI, and production.
- **Neon** as the managed PostgreSQL provider.
- **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`)** as the approved database access and migration stack.
- **BullMQ 6.x + `@nestjs/bullmq` 12.x with the Neon PostgreSQL backend** as the approved background job and queue foundation. Persisted jobs must never contain full message bodies.
- **Hostless** as the approved application hosting and deployment platform; Docker is deployment/runtime-only and is not used for local development.
- **Alibaba Cloud** as the initial AI model provider, behind a mandatory provider-neutral adapter. AI is limited to reasoning about current input and selecting/operating tools (ADR-016).
- **Meta WhatsApp Business Platform Cloud API** as the official WhatsApp integration, with a dedicated Master Bot sender and separate OWNER personal WhatsApp identity (ADR-013).
- **Meta Business App + Cloud API Coexistence** as the approved direction for using the Master Bot number through the WhatsApp Business mobile app, subject to feasibility validation (ADR-014).
- **WhatsApp as the sole product operations channel** for OWNER and USER. The public website has no backend, dashboard, login, or user-specific data (ADR-011 / ADR-015).

See [ADR-001](decisions/ADR-001-typescript-javascript.md) through [ADR-017](decisions/ADR-017-whatsapp-webhook-processing-and-idempotency.md) for individual decisions and their status.

Use one cohesive NestJS backend codebase with explicit domain modules. The WhatsApp webhook/API application and background workers may run as separate processes while sharing domain modules. The public static website is a separate static artifact and does not need a Node.js request-time server. Do not create microservices for each feature at the beginning. Extract a module only when measured operational or scaling requirements justify it.

## 3. Conceptual responsibilities

The following are responsibility areas for investigation, not a finalized service decomposition:

- **Public website:** Static public information about Bot Cloud, approved product explanations, and a click-to-chat entry link. No backend, database, login, or dashboard.
- **WhatsApp integration:** Receives Meta Cloud API webhook events and sends outbound messages from the dedicated Master Bot WhatsApp Business Number.
- **Webhook ingress:** Verifies Meta signatures, validates and normalizes events, handles delivery retries and duplicates, and protects raw message content from persistence.
- **Identity and ownership:** Resolves official Meta sender identifiers and maps them to OWNER or USER account records.
- **Enrollment and routing:** Recognizes the OWNER and routes to a dedicated OWNER path. Automatically enrolls a new non-OWNER sender as a USER on the first valid interaction.
- **AI reasoning:** Interprets the current user input and selects structured platform tools. It does not provide a chatbot persona or persistent conversational memory.
- **Tool registry and execution:** Validates tool schemas, permissions, ownership, idempotency, and side-effect safeguards before executing operations.
- **Configuration storage:** Persists account, identity, ownership, bot configuration, and only justified operational metadata.
- **Background workers:** Process durable metadata-only jobs, scheduled work, retries, and maintenance that does not require a persisted message body.
- **Operational telemetry:** Records delivery outcomes, failures, usage counters, and diagnostic metadata without logging message bodies or secrets.

## 4. Product interaction boundary

The Master Bot number is the shared outbound sender. The OWNER's personal WhatsApp identity is separate and is used to contact and operate the Master Bot.

On each inbound event, the backend resolves Meta's official sender identity. When the sender matches the registered OWNER identity, the event routes to the dedicated OWNER path. Otherwise, a known USER is resolved or an unknown valid sender is automatically enrolled as a USER. The first-contact USER prompt and BOT Private / BOT Grup choices remain the approved entry experience; the exact OWNER menu and subsequent user flows remain open.

The public website is informational only. It must not issue bot commands, modify configuration, display private account data, or rely on an application backend.

## 5. WhatsApp identity and Coexistence boundary

Use official Meta webhook identifiers. Current Meta webhook examples include a Business-Scoped User ID (BSUID) in fields such as `contacts[].user_id` and `messages[].from_user_id`. When a user has adopted a WhatsApp username, phone-number fields such as `wa_id` and `from` may be omitted. The exact Meta-provided identity must be preserved and scoped to the relevant business context; a phone number is an optional alias, not the sole canonical identity.

The approved Master Bot mobile-app direction is Meta's official Business App + Cloud API Coexistence onboarding. Meta documents that one-to-one messaging can be synchronized between the app and Cloud API, but the app/Cloud API combination has a fixed 20 messages-per-second throughput, group chats are not synchronized, and Groups API is unavailable for WhatsApp Business app phone numbers.

Therefore:
- Validate Coexistence eligibility and the required Embedded Signup / Tech Provider path before number provisioning.
- Do not import historical app chat history into Bot Cloud.
- Distinguish app-originated message echoes from inbound USER messages.
- Do not implement BOT Grup on the Coexistence Master Bot number unless Meta's official eligibility rules change or the OWNER approves a separate architecture.

## 6. AI reasoning and tool execution boundary

AI reasons about the current user input, interprets intent, and selects or prepares structured tool calls. Bot Cloud's backend remains authoritative for tool registration, input schema validation, sender permissions, account ownership, tenant isolation, safety checks, idempotency, and tool invocation.

Send only the current input and minimum context required for the operation. Do not send complete chat history or unrelated account data. AI prompts, responses, and tool context must not become a persistent conversation archive. Exact user-facing response wording remains governed by approved product flows.

See [ADR-010](decisions/ADR-010-alibaba-ai-provider.md), [ADR-012](decisions/ADR-012-whatsapp-owned-message-content.md), and [ADR-016](decisions/ADR-016-ai-reasoning-and-tool-execution-only.md).

## 7. Isolation requirements

These are architectural requirements to validate and refine against approved product flows:

- A USER must not read or modify another USER's bot configuration.
- Runtime context must be scoped to the correct OWNER/USER and virtual bot.
- OWNER-only operations must be available only to the registered OWNER identity.
- Routing must not accidentally cross USER boundaries.
- Provider events must be validated and handled idempotently.
- Inbound/outbound message bodies, AI prompts/responses, and complete webhook payloads must not be persisted.
- Logs, traces, metrics labels, and error reports must not capture message content or credentials.
- BullMQ's persisted PostgreSQL job payloads must not contain full WhatsApp message bodies or webhook payloads.

## 8. Database platform

Neon is the approved managed PostgreSQL provider (ADR-005), and **PostgreSQL 18.x is the approved database baseline (ADR-007)**. The existing `bot-cloud` / `production` / `neondb` environment reported PostgreSQL 18.7 in a read-only version query on 2026-12-25. The patch version is not pinned; Neon manages supported minor updates. **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`) are the approved database access and migration tools (ADR-006).** Normal API and worker traffic should use Neon's pooled connection by default; schema migrations should use a direct connection.

The application database is for accounts, Meta identity mapping, ownership, configuration, routing, and justified operational metadata. It is not a message archive.

## 9. Background jobs and webhook processing

Bot Cloud uses **BullMQ 6.x + `@nestjs/bullmq` 12.x** with the BullMQ PostgreSQL backend on Neon PostgreSQL 18.x. The backend must use a direct, non-pooled Neon connection because it relies on `LISTEN` / `NOTIFY`; do not use the pooled `-pooler` endpoint for BullMQ. Keep BullMQ's internal `bullmq` schema under BullMQ's migration ownership.

BullMQ jobs may carry identifiers and operational metadata, but never full inbound/outbound message bodies or complete webhook payloads.

Meta webhook retries, duplicates, delayed delivery, and out-of-order status events must be handled using stable provider IDs and metadata-only idempotency records. The proposed initial processing path is direct/synchronous request processing with message content held in process memory, with no durable message-body queue. This is documented as a proposal in [ADR-017](decisions/ADR-017-whatsapp-webhook-processing-and-idempotency.md) and requires a technical spike before acceptance. If a longer-running operation requires a transient handoff, it needs a separately reviewed design with explicit TTL and loss/retry behavior.

## 10. Data minimization

Bot Cloud is not an AI chatbot product and must not create an internal archive of WhatsApp conversations. Do not persist inbound or outbound message bodies, complete webhook payloads, full chat transcripts, prompts/responses as conversation history, or persistent conversational memory in the platform database.

The internal database is limited to durable platform records (accounts, bot configuration, ownership, Meta identity mapping and routing references) and minimum justified operational metadata (for example, provider message/event identifiers needed for idempotency, delivery outcomes, usage counters, and security/diagnostic metadata). Each retained field must have a documented purpose and retention period.

Message content may be handled transiently for the current operation only. It must not leak into PostgreSQL-backed BullMQ job payloads, application logs, traces, metrics labels, or error dumps.

## 11. Public website deployment boundary

The website uses the approved Next.js 16 / React 19 foundation as a static export hosted by Hostless Sites, subject to validation. There is no request-time website server, website API, website database, login, or dashboard. The NestJS backend remains necessary for WhatsApp Cloud API webhooks, routing, and tool execution; it is not part of the public website.

## 12. Remaining architecture validation

This document records the approved high-level architecture, not a complete detailed implementation design. Remaining work includes:
- Repository/package manager and workspace.
- NestJS HTTP adapter, ESM setup, and test tooling.
- OWNER bootstrap/recovery and USER account lifecycle beyond first-contact enrollment.
- Meta Coexistence eligibility, Embedded Signup requirements, app echo behavior, and Group API incompatibility implications.
- Webhook retry/idempotency technical spike.
- Exact Alibaba product/model/region and tool-calling capability.
- Hostless resource mapping for static website, NestJS API/webhook, and worker.
- CI/CD, backup/restore, observability, and recovery policy.
