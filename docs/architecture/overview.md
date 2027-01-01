# Architecture Overview

**Status:** DRAFT — high-level architecture with approved product boundaries  
**Version:** 0.3  
**Implementation status:** Foundation components are materially implemented; remaining engineering gaps and verification gates are tracked in [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md). This is not a production-readiness claim.  
**Approval authority:** OWNER  
**Last updated:** 2027-01-01

## 1. Architectural objective

Support multiple USER-owned virtual bot configurations through one dedicated Master Bot WhatsApp Business Number. The WhatsApp Business app remains active on an OWNER-controlled primary phone, while the Bot Cloud backend connects as a linked device through Baileys. The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot, while USERs interact through their own WhatsApp accounts.

The Master Bot number remains usable in the WhatsApp Business mobile app as the primary device; the Bot Cloud runtime connects as a companion device through Baileys. This is not Meta Cloud API Coexistence. Baileys is the OWNER-selected transport; implementation proceeds under ADR-018.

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
- **Baileys linked-device transport** behind an internal WhatsApp adapter, with the Master Bot app on the primary phone and a separate OWNER personal WhatsApp identity (ADR-018).
- **WhatsApp Business App primary device + Baileys companion device** as the selected connection model, with implementation and technical safeguards defined in ADR-018.
- **WhatsApp as the sole product operations channel** for OWNER and USER. The public website has no backend, dashboard, login, or user-specific data (ADR-011 / ADR-015).

See [ADR-001](decisions/ADR-001-typescript-javascript.md) through [ADR-026](decisions/ADR-026-outbound-delivery-receipt-retention.md) for individual decisions and their status.

Use one cohesive NestJS backend codebase with explicit domain modules. The WhatsApp socket runtime/API application and background workers may run as separate processes while sharing domain modules. The public static website is a separate static artifact and does not need a Node.js request-time server. Do not create microservices for each feature at the beginning. Extract a module only when measured operational or scaling requirements justify it.

## 3. Conceptual responsibilities

The following are responsibility areas for investigation, not a finalized service decomposition:

- **Public website:** Static public information about Bot Cloud, approved product explanations, and a click-to-chat entry link. No backend, database, login, or dashboard.
- **WhatsApp integration:** Maintains the Baileys linked-device socket and sends/receives messages through the dedicated Master Bot WhatsApp Business Number.
- **Socket event ingress:** Enforces the ADR-025 server/runtime ONLINE-and-READY boundary and active socket-generation freshness before dispatch; filters group chat to `.`-prefixed command candidates; rejects stale/history-sync/offline events; uses only bounded in-memory duplicate suppression while READY; and protects message content from persistence.
- **Identity and ownership:** Resolves Baileys JID/LID identities and maps them to OWNER or USER account records.
- **Enrollment and routing:** Runs only after the inbound event passes ADR-025 readiness/freshness checks. Recognizes the OWNER and routes to a dedicated OWNER path; automatically enrolls a new non-OWNER sender only on an eligible new interaction received while the server and relevant runtime are ONLINE and READY.
- **AI reasoning:** Interprets the current user input and selects structured platform tools. It does not provide a chatbot persona or persistent conversational memory.
- **Tool registry and execution:** Validates tool schemas, permissions, ownership, idempotency, and side-effect safeguards before executing operations.
- **Configuration storage:** Persists account, identity, ownership, bot configuration, and only justified operational metadata.
- **Background workers:** Process durable metadata-only jobs, scheduled work, retries, and maintenance that does not require a persisted message body.
- **Operational telemetry:** Records delivery outcomes, failures, usage counters, and diagnostic metadata without logging message bodies or secrets.

## 4. Product interaction boundary

The Master Bot number is the outbound sender for BOT PRIVATE and BOT GRUP. OWN BOT uses the USER's connected WhatsApp number as its sender. The OWNER's personal WhatsApp identity is separate and is used to contact and operate the Master Bot.

An inbound Baileys event is eligible only if it is demonstrably new and received while the server and the relevant bot runtime are fully ONLINE and READY. Events received while OFFLINE, STARTING, STOPPING, disconnected, or reconnecting, and stale/history-sync events redelivered after recovery, are permanently ignored before identity resolution, enrollment, database writes, queue insertion, or tool execution. A syntactically valid command does not override this rule. In group mode, only messages beginning with `.` are command candidates; ordinary group chat without the prefix is discarded as early as practical and is not logged with message content. After the gates pass, the backend resolves the provider JID/LID identity, routes the OWNER to the dedicated OWNER path, or resolves/enrolls a USER. The first-contact USER choices are BOT PRIVATE, BOT GRUP, and OWN BOT. BOT PRIVATE and BOT GRUP remain on the Master Bot sender; OWN BOT starts a separate USER-owned number pairing flow.

The public website is informational only. It must not issue bot commands, modify configuration, display private account data, or rely on an application backend.

## 5. WhatsApp identity and linked-device boundary

Use Baileys provider identities, including JID and LID forms where available. Preserve each exact identifier and its type/scope, and map validated aliases to OWNER/USER records. A phone number is an optional alias, not the sole canonical identity. For OWN BOT, the transport must additionally confirm that the provider identity produced by pairing belongs to the requested E.164 number. Meta BSUID webhook fields are not used by the selected transport.

The selected model keeps the Master Bot WhatsApp Business app on the OWNER-controlled primary phone and pairs the Bot Cloud runtime as a companion device through Baileys. Baileys is an unofficial third-party library. The OWNER has confirmed Baileys as the transport and instructed engineering to proceed; do not reopen transport selection.

Therefore:
- Implement and validate QR/pairing, encrypted auth-state persistence, Node.js 26/Hostless compatibility, reconnect, session revocation, and controlled re-pairing. Database backup/recovery remains separately deferred under G2-02.
- Do not import historical app chat history into Bot Cloud.
- Distinguish app-originated message echoes from inbound USER messages.
- Do not assume BOT Grup is feasible until group receive/send behavior and required group events are validated with the pinned Baileys release and the Master Bot account.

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
- Inbound provider events must pass the server/runtime READY and freshness boundary in ADR-025 before any side effect. Do not persist inbound event IDs/receipts or use cross-restart inbound idempotency; optional duplicate suppression is bounded in-memory and scoped to the active READY process/socket generation.
- Inbound/outbound message bodies, AI prompts/responses, and complete provider event payloads must not be persisted.
- Logs, traces, metrics labels, and error reports must not capture message content or credentials.
- BullMQ's persisted PostgreSQL job payloads must not contain full WhatsApp message bodies or provider event payloads.

## 8. Database platform

Neon is the approved managed PostgreSQL provider (ADR-005), and **PostgreSQL 18.x is the approved database baseline (ADR-007)**. The existing `bot-cloud` / `production` / `neondb` environment reported PostgreSQL 18.7 in a read-only version query on 2026-12-25. The patch version is not pinned; Neon manages supported minor updates. **Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`) are the approved database access and migration tools (ADR-006).** Normal API and worker traffic should use Neon's pooled connection by default; schema migrations should use a direct connection.

The application database is for accounts, Baileys identity mapping, ownership, configuration, routing, and justified operational metadata. It is not a message archive.

## 9. Background jobs and socket-event processing

Bot Cloud uses **BullMQ 6.x + `@nestjs/bullmq` 12.x** with the BullMQ PostgreSQL backend on Neon PostgreSQL 18.x. The backend must use a direct, non-pooled Neon connection because it relies on `LISTEN` / `NOTIFY`; do not use the pooled `-pooler` endpoint for BullMQ. Keep BullMQ's internal `bullmq` schema under BullMQ's migration ownership.

BullMQ jobs may carry identifiers and operational metadata, but never full inbound/outbound message bodies or complete provider event payloads.

Baileys inbound events are subject to the online-only readiness/freshness boundary in [ADR-025](decisions/ADR-025-inbound-ready-runtime-only.md). Do not persist inbound event IDs/receipts, enqueue inbound commands, or replay/catch up after reconnect. Optional inbound duplicate suppression is memory-only while READY. Generic idempotency and retries apply only to separately authorized tool side effects and unrelated durable metadata-only jobs, not inbound WhatsApp events. Message content remains transient in API-process memory and must not be placed in durable queues. No durable or ephemeral message-body handoff is authorized under ADR-022. If a longer-running operation cannot complete synchronously, it must be redesigned to operate from independently authorized identifiers and metadata only, or paused for a new OWNER decision. Do not introduce a TTL message-content store.

## 10. Data minimization

Bot Cloud is not an AI chatbot product and must not create an internal archive of WhatsApp conversations. Do not persist inbound or outbound message bodies, complete provider event payloads, full chat transcripts, prompts/responses as conversation history, or persistent conversational memory in the platform database.

The internal database is limited to durable platform records (accounts, bot configuration, ownership, Baileys JID/LID identity mapping and routing references) and minimum justified operational metadata (for example, outbound delivery outcomes, usage counters, and security/diagnostic metadata). Inbound WhatsApp message/event identifiers and receipts are prohibited by ADR-025, even when content-free. Each retained field must have a documented purpose and retention period.

Message content may be handled transiently for the current operation only. It must not leak into PostgreSQL-backed BullMQ job payloads, application logs, traces, metrics labels, or error dumps.

## 11. Public website deployment boundary

The website uses the approved Next.js 16 / React 19 foundation as a static export hosted by Hostless Sites, subject to validation. There is no request-time website server, website API, website database, login, or dashboard. The NestJS backend remains necessary for the Baileys linked-device socket, routing, and tool execution; it is not part of the public website.

## 12. Remaining architecture validation

The architecture foundation and the approved seven-workspace structure are implemented in source. Configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). The following are actual remaining validation or decision items; they must not be treated as missing implementation where source is already present:

- **Workspace and toolchain:** ADR-019 through ADR-023 are implemented; configured CI verifies package/application builds, type-checking, tests, lint, and formatting.
- **Identity and lifecycle:** canonical OWNER/USER and bot identity, ownership constraints, account-scoped OWN BOT lifecycle, and configured identity routing exist in source. Broader repository-wide tenant-isolation evidence and deferred USER lifecycle semantics remain open.
- **WhatsApp transport:** Baileys adapter, pairing, encrypted auth-state persistence, reconnect, READY/freshness barriers, serialized credential writes, and socket-lease lifecycle paths exist in source. Dedicated live WhatsApp and multi-process contention verification remain open and require authorized non-production activity.
- **Inbound boundary:** synchronous READY-only processing and stale-event rejection are implemented and included in configured CI. Live Baileys history-sync/reconnect verification remains separate.
- **AI provider:** Alibaba is the approved initial provider direction. Exact per-capability API/model/region/endpoint and data-processing validation remain engineering selections; this does not reopen provider direction.
- **Hostless operations:** resource mapping, deployment configuration, log availability/retention, connection-capacity sizing, and runtime rollback evidence remain external operational work.
- **Backup/recovery:** OD-009 explicitly does not authorize backup/PITR for the current phase. The accepted recovery model is fresh-database bootstrap with permanent loss of prior database contents and user re-registration/reconnection. Do not list backup/PITR design as an unresolved blocker.
- **Foundation Readiness Gate:** remains NOT PASSED until its exact remaining evidence and OWNER acceptance are satisfied. This does not make the already implemented foundation source absent.

## 13. Approved workspace and runtime boundaries

ADR-021 fixes the only initial workspace members:

- `apps/api`: NestJS API and Baileys socket runtime.
- `apps/worker`: BullMQ worker process.
- `apps/website`: Next.js static informational website.
- `packages/server-core`: shared server-side domain/application capabilities.
- `packages/contracts`: shared schemas and provider-neutral contracts.
- `packages/database`: Drizzle schema, migrations, and database access.
- `packages/config`: typed configuration and shared validation.

Applications may depend on packages; packages must not depend on applications. Avoid circular dependencies and provider SDK types in domain contracts. Do not introduce extra workspace members or a second task orchestrator without OWNER approval.

## 14. Approved foundation execution constraints

ADR-022 records the OWNER's foundation decisions:

- `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` are supplied through deployment environment variables. The configured OWNER number is the sole OWNER identity and only it may authorize OWNER-level recovery. A number change requires updating deployment configuration and redeploying. No separate bootstrap-secret or external recovery-authentication flow is required.
- Current WhatsApp message content is processed synchronously in process memory. BullMQ is limited to durable metadata-only background work. No full message body, transcript, prompt/response, media payload, or complete provider event object may enter durable queue data, database records, logs, traces, or error reports.
- Integration testing uses a dedicated test WhatsApp Business account/number and isolated credentials/auth state. Production session credentials must never be reused in development or test.
- GitHub Actions performs CI on pull requests. Hostless is the deployment/CD authority; PR preview environments are used only if supported. Avoid duplicate deployment pipelines.
- OD-009 explicitly rejects scheduled backup/PITR for the current phase and accepts permanent loss of prior database contents if the database is lost. The recovery path is fresh database bootstrap and user re-registration/reconnection. This is an approved policy, not an undecided G2 blocker.
- OD-022 and OD-024 approve the operational metadata and outbound receipt retention schedule. The source cleanup is implemented and configured CI passed; only specifically listed operational verification remains.

The synchronous processing decision is a design constraint, not proof of reliability. Foundation tests must measure event latency, process-crash behavior, reconnect behavior, duplicate handling, and outbound ambiguity. If synchronous processing cannot meet documented acceptance criteria, stop and present evidence plus a separately reviewed alternative; do not silently introduce durable message-body queues or an ephemeral store.


## 15. Foundation engineering design reference

The detailed TypeScript/module configuration, approved adapter and test-tool choices, process lifecycle, environment configuration, identity/data model, synchronous message reliability constraints, queue taxonomy, and security baseline are recorded in [Foundation Engineering Baseline](foundation-engineering-baseline.md). The approved workspace/toolchain implementation is present and configured CI passed at the reference HEAD; only specific runtime/security/operational evidence in the current backlog remains open.


## 16. OWN BOT multi-session and shared capability architecture

OWN BOT is a separate sender/session model. Each USER may have one OWN BOT number in the initial release. There is no ordinary disconnect state/action: REVOKED is the only terminal lifecycle state, while temporary transport loss preserves the logical session. The requested number is not trusted as proof of ownership. The implemented pairing flow completes WhatsApp linked-device authorization and validates provider identity before the domain lifecycle may transition from PAIRING to CONNECTED.

The runtime must distinguish the Master Bot session from each OWN BOT session. Each session requires an isolated auth-state namespace, one active socket owner, independent connection health/reconnect handling, and ownership-scoped routing. Revoking one OWN BOT must stop and permanently remove only that session and its bot-scoped data; it must not affect the Master Bot or other OWN BOT sessions.

The shared capability catalog contains two capability families: SHARED PRIVATE and SHARED GRUP. Both are modeled in the architecture; only SHARED GRUP is enabled in the initial release. Capability implementations remain platform-managed and are invoked through backend permission checks. SHARED PRIVATE must be denied while disabled. See [OWN BOT Specification](../product/owned-bot.md), [ADR-024](decisions/ADR-024-owned-bot-and-shared-capabilities.md), and [OWN BOT Implementation Plan](../planning/owned-bot-implementation-plan.md).

**Implementation reconciliation at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`:** The earlier statement that server-core only had an interface-backed lifecycle slice and lacked durable persistence/multi-session runtime is obsolete. The repository now contains database-backed canonical identity and OWN BOT lifecycle, encrypted auth-state persistence, Baileys runtime/session integration, pairing/reconnect lifecycle, and shared-capability/group-join paths. The exact source status and remaining scope are recorded in [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md) and [DE-09 / DE-10 Feature Readiness Inventory](../planning/de09-de10-feature-readiness-inventory-2027-01-01.md). This does not claim every product capability, live WhatsApp scenario, or production gate is complete.
