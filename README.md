# Bot Cloud

Bot Cloud is a WhatsApp-integrated platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot WhatsApp Business Number. The WhatsApp Business app remains on an OWNER-controlled primary phone, while the Bot Cloud backend connects as a linked device through Baileys. It is **not an AI chatbot product**.

The platform has a two-number model:
- The **Master Bot WhatsApp Business Number** is the single shared sender and WhatsApp entry point for Bot Cloud. Its WhatsApp Business app is the primary device on an OWNER-controlled phone; Bot Cloud connects as a linked device through Baileys.
- The **OWNER WhatsApp Identity** is the OWNER's separate personal WhatsApp number/account used to contact and operate the Master Bot. It is not the platform's outbound sender and is stored as an application identity record rather than hardcoded in source code.

The Master Bot number remains usable through the WhatsApp Business mobile app as the primary device. Bot Cloud pairs as a linked device using the OWNER-selected Baileys transport. This is not Meta Cloud API or Coexistence. Baileys is an unofficial third-party implementation of the WhatsApp Web protocol. Baileys selection is final and implementation proceeds; applicable platform terms, legal obligations, security controls, and technical readiness must still be respected before production. These production considerations do not reopen transport selection or block foundation engineering. See ADR-018.

## Project status

**Stage:** Conditional foundation bootstrap authorization recorded; G0 evidence/acceptance required before source bootstrap  
**Implementation status:** Foundation source bootstrap has not started; it may begin after documentation reconciliation and G0 blockers are closed with evidence or explicitly accepted by the OWNER  
**Current commercial scope:** No automated paid plans, payment, billing, or monetization features. The OWNER handles commercial arrangements manually/off-platform; this does not establish a free tier (PD-018).  
**Documentation language:** English

## Repository structure

ADR-021 is the authoritative workspace layout. Do not introduce alternative top-level workspace members or move responsibilities without a new OWNER-approved ADR.

```text
bot-cloud/
├── apps/
│   ├── api/                 # NestJS API and Baileys socket runtime
│   ├── worker/              # BullMQ worker process
│   └── website/             # Next.js static informational website
├── packages/
│   ├── server-core/         # Shared server-side domain/application capabilities
│   ├── contracts/           # Shared runtime/type contracts and schemas
│   ├── database/            # Drizzle schema, migrations, and database access
│   └── config/              # Shared typed configuration and tooling config
├── docs/
│   ├── product/             # Product scope, flows, decisions, glossary
│   ├── requirements/        # Atomic testable requirements
│   ├── architecture/        # Architecture overview, ADRs, technical specifications
│   ├── planning/            # Roadmaps, gates, registers, traceability
│   ├── security/            # Threat model and security requirements/design
│   └── operations/          # Deployment and operational runbooks
├── scripts/                 # Repository-level maintenance and verification scripts
├── .github/
│   └── workflows/           # GitHub Actions CI workflows
├── package.json             # Root npm Workspaces and orchestration scripts
├── package-lock.json        # Single authoritative lockfile
└── README.md
```

### Workspace ownership and dependency rules

| Workspace | Responsibility | Must not own |
|---|---|---|
| `apps/api` | HTTP/API bootstrap, Baileys socket lifecycle, inbound/outbound transport composition | Shared domain rules, database schema ownership, website code |
| `apps/worker` | BullMQ worker bootstrap and metadata-only background job execution | WhatsApp message-body storage or API socket ownership |
| `apps/website` | Public static product/information website | Backend, database, login, dashboard, private account data |
| `packages/server-core` | Server-side domain/application services, authorization and orchestration contracts | Framework-specific app bootstrap or provider SDK coupling |
| `packages/contracts` | Shared schemas, DTOs, event and provider-neutral contracts | Runtime side effects or database connections |
| `packages/database` | Drizzle schema, migrations, repositories/database access | Product UI or WhatsApp transport SDK |
| `packages/config` | Typed configuration definitions and shared validation helpers | Secret values or environment-specific credentials |

Dependency direction is inward: applications may depend on packages; packages must not depend on applications. `contracts` is the lowest-level shared contract package. `server-core` may depend on `contracts` and `database`; `database` may depend on `contracts` only where required; provider adapters belong behind contracts and must not leak SDK types into domain contracts. Avoid circular dependencies. Root npm scripts define explicit build/test/type-check/lint order; no Turbor​​ep​​o or second task orchestrator.

Do not create empty placeholder directories. Add files and modules only when their responsibility is being implemented. Keep documentation grouped by subject under the existing `docs/` categories; do not place unrelated specifications at repository root or create duplicate copies of canonical decisions.

## Product principles

- WhatsApp is the target platform for all OWNER and USER operations.
- The platform has two product roles: OWNER and USER. There is no Admin role.
- The OWNER's identity is resolved through Baileys JID/LID identity mapping and routed to a dedicated OWNER path after locale selection when no locale preference is saved.
- Senders without a saved locale select Bahasa Indonesia (ID) or English (EN) before the role-specific flow; the preference is saved and reused (PD-019).
- A non-OWNER becomes a USER through their first valid interaction with the Master Bot. No separate website signup or manual registration is required for initial enrollment.
- Preserve Baileys WhatsApp JID/LID identity forms and map validated aliases to OWNER/USER records. Phone-number values are optional aliases and must not be the sole identity key.
- All Bot Cloud outbound messages use the dedicated Master Bot number, not the OWNER's personal WhatsApp number.
- Users configure virtual bot experiences; they do not receive separate WhatsApp sender numbers or independent WhatsApp accounts.
- AI is used only to reason about the current input and select/operate authorized tools. It is not a free-form chatbot and does not maintain persistent conversational memory.
- The public website is a normal informational/product website. It has no backend, dashboard, login, database, or private account functions.
- Do not store inbound/outbound WhatsApp message bodies, complete provider event payloads, chat transcripts, AI prompts/responses as conversation history, or persistent conversational memory in Bot Cloud's internal database. Handle message content transiently only when needed; retain only justified platform and operational metadata.
- Product features must be approved before implementation. Foundation engineering comes first.
- Automated paid plans, subscriptions, payment gateway, billing, usage charging, and in-platform monetization are outside current implementation scope. The OWNER may handle commercial arrangements and payment manually/off-platform, including face-to-face; this does not mean Bot Cloud is free.

## Current onboarding entry point

A sender without a saved Bot Cloud language preference must first select a locale:

- **Bahasa Indonesia (ID)**
- **English (EN)**

This language selector appears before the role-specific interaction path and applies to both OWNER and USER. The selected locale is saved and reused in subsequent interactions; the sender is not asked to choose a language again on every message.

After language selection:

- A recognized OWNER is routed to the dedicated OWNER interaction path.
- A non-OWNER USER continues to the normal USER onboarding.

The initial USER onboarding prompt in Bahasa Indonesia (ID) remains:

> Hi, mau di mulai dimana ?

The English equivalent is currently a draft: "Hi, where would you like to start?"

The initial clickable choices remain:

- BOT Private
- BOT Grup

The OWNER does not receive the normal USER onboarding. The detailed OWNER menu and the steps after a USER selects either choice are not yet specified. See [Onboarding Specification](docs/product/onboarding.md) and PD-019.

## Important platform boundaries

Virtual bot configurations are platform-side setups, not separate WhatsApp accounts. All outbound messages use the dedicated Master Bot WhatsApp Business identity. The OWNER's separate personal WhatsApp identity is used to contact the Master Bot and authorize OWNER operations; it is not the sender shown to USERs.

The public website is static and informational. It explains the product and links to the Master Bot. It does not run Bot Cloud operations and does not require a backend. A separate NestJS platform backend is still required for the Baileys linked-device socket, sender identity, OWNER/USER routing, and authorized tool execution.

AI receives only the current input and the minimum context needed to reason and select tools. The backend validates tool schemas, permissions, ownership, tenant isolation, idempotency, and side effects. Bot Cloud does not create a second archive of WhatsApp message content.

**Baileys operational note:** Baileys is an unofficial third-party integration, not an official WhatsApp/Meta SDK. The OWNER has finalized Baileys as the transport; do not reopen provider evaluation or hold foundation implementation for another transport review. Before any production rollout, verify applicable platform terms and legal obligations and complete the required security and technical readiness checks. BOT Grup capability must be tested separately before that feature is approved.

## Documentation map

Start with the [Documentation Index](docs/README.md).

- [Product Overview](docs/product/overview.md)
- [Product Decisions](docs/product/decisions.md)
- [Product Glossary](docs/product/glossary.md)
- [Onboarding](docs/product/onboarding.md)
- [Discovery Roadmap](docs/planning/discovery-roadmap.md)
- [Pre-Implementation Blocker Register](docs/planning/pre-implementation-blocker-register.md)
- [Foundation Engineering and Readiness Plan](docs/planning/foundation-readiness-plan.md)
- [Requirements Register](docs/requirements/requirements-register.md)
- [Architecture Overview](docs/architecture/overview.md)
- [Technology Stack Evaluation](docs/architecture/technology-stack-evaluation.md)
- [Foundation Engineering Baseline](docs/architecture/foundation-engineering-baseline.md)
- [ADR-012 — WhatsApp-Owned Message Content; No Internal Conversation Archive](docs/architecture/decisions/ADR-012-whatsapp-owned-message-content.md)
- [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](docs/architecture/decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md)
- [ADR-014 — WhatsApp Business App + Cloud API Coexistence (Superseded)](docs/architecture/decisions/ADR-014-whatsapp-business-app-cloud-api-coexistence.md)
- [ADR-015 — Public Informational Website; No Website Backend](docs/architecture/decisions/ADR-015-public-informational-website-static-only.md)
- [ADR-016 — AI Reasoning and Tool Execution Only](docs/architecture/decisions/ADR-016-ai-reasoning-and-tool-execution-only.md)
- [ADR-017 — WhatsApp Webhook Processing, Retry, and Idempotency (Superseded)](docs/architecture/decisions/ADR-017-whatsapp-webhook-processing-and-idempotency.md)
- [ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline](docs/architecture/decisions/ADR-018-baileys-linked-device-transport.md) — OWNER-confirmed transport and exact initial version baseline; implementation proceeds, with production security and technical readiness checks.
- [ADR-019 — npm Workspaces Package Manager](docs/architecture/decisions/ADR-019-npm-workspaces.md) — approved package-manager/workspace baseline.
- [ADR-020 — npm Scripts for Initial Build and Task Orchestration](docs/architecture/decisions/ADR-020-npm-scripts-orchestration.md) — approved initial orchestration approach without Turborepo.
- ADR-021 — Approved Workspace Structure — authoritative workspace members and package responsibilities.
- [ADR-022 — OWNER Identity and Runtime Boundaries](docs/architecture/decisions/ADR-022-foundation-bootstrap-runtime-boundaries.md) — deployment-configured OWNER/Master Bot identities, synchronous message processing, test isolation, and CI/CD split.
- [ADR-023 — Initial HTTP Adapter and Engineering Quality Toolchain](docs/architecture/decisions/ADR-023-initial-http-adapter-and-quality-toolchain.md) — OWNER-approved NestJS NodeAdapter and Vitest / ESLint / Prettier baseline.

## How decisions are managed

1. Record a proposed behavior as a proposal or open question.
2. Discuss and validate it with the project owner.
3. Mark it APPROVED only after explicit owner approval.
4. Update the relevant specification and Product Decisions register together.
5. Record the rationale in the chronological Decision Log using the same PD identifier.
6. Do not silently change approved product behavior.

## Scope discipline

This repository is the durable project record. Chat discussions are inputs to documentation, not the sole source of truth. Approved decisions in this repository take precedence over informal discussion, unless the owner explicitly approves a change.
