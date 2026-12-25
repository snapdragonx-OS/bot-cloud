# Bot Cloud

Bot Cloud is a WhatsApp-integrated platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot WhatsApp Business Number. The WhatsApp Business app remains on an OWNER-controlled primary phone, while the Bot Cloud backend connects as a linked device through Baileys. It is **not an AI chatbot product**.

The platform has a two-number model:
- The **Master Bot WhatsApp Business Number** is the single shared sender and WhatsApp entry point for Bot Cloud. Its WhatsApp Business app is the primary device on an OWNER-controlled phone; Bot Cloud connects as a linked device through Baileys.
- The **OWNER WhatsApp Identity** is the OWNER's separate personal WhatsApp number/account used to contact and operate the Master Bot. It is not the platform's outbound sender and is stored as an application identity record rather than hardcoded in source code.

The Master Bot number remains usable through the WhatsApp Business mobile app as the primary device. Bot Cloud pairs as a linked device using Baileys. This is not Meta Cloud API or Coexistence. Baileys is an unofficial third-party implementation of the WhatsApp Web protocol; policy/compliance review and technical validation are mandatory before production. See ADR-018.

## Project status

**Stage:** Product discovery and foundation documentation  
**Implementation status:** Not started  
**Current commercial scope:** No automated paid plans, payment, billing, or monetization features. The OWNER handles commercial arrangements manually/off-platform; this does not establish a free tier (PD-018).  
**Documentation language:** English

## Repository structure

The repository uses a monorepo layout. The structure below is the **planned target layout** for foundation and implementation work; directories will be added when their responsibilities are ready to be implemented. It is not a claim that every listed directory already exists.

```text
bot-cloud/
├── apps/
│   ├── api/                              # Main NestJS modular-monolith backend
│   │   ├── src/
│   │   │   ├── bootstrap/                # Application startup
│   │   │   ├── config/                   # Validated application configuration
│   │   │   ├── common/                   # Shared backend utilities
│   │   │   ├── modules/
│   │   │   │   ├── identity/             # OWNER and USER identity records
│   │   │   │   ├── owner/                # OWNER-specific operations and routing
│   │   │   │   ├── users/                # USER enrollment and profile metadata
│   │   │   │   ├── whatsapp/             # WhatsApp transport and connection adapters
│   │   │   │   ├── processing/           # Incoming-request processing flow
│   │   │   │   ├── ai/                  # AI reasoning and orchestration
│   │   │   │   ├── tools/               # Tool registry, authorization, execution
│   │   │   │   ├── jobs/                # Background jobs and queue integration
│   │   │   │   ├── events/              # Event metadata, deduplication, idempotency
│   │   │   │   ├── database/            # Drizzle schema and migrations
│   │   │   │   ├── security/            # Security policies and access controls
│   │   │   │   └── health/              # Health and readiness checks
│   │   │   └── main.ts
│   │     ├── test/
│   │   │   ├── unit/
│   │   │   ├── integration/
│   │   │   └── e2e/
│   │   └── README.md
│   │
│   └── website/                          # Public static informational website
│       ├── src/
│       │   └── app/
│       ├── public/
│       ├── tests/
│       └── README.md
│
├── packages/                             # Shared packages only when genuinely needed
│   ├── contracts/                        # Shared type and interface contracts
│   └── config/                           # Shared tooling configuration
│
├── docs/
│   ├── product/                          # Product overview, decisions, glossary
│   ├── requirements/                     # Product and system requirements
│   ├── architecture/
│   │   ├── decisions/                    # Architecture Decision Records (ADRs)
│   │   ├── diagrams/                     # Architecture and flow diagrams
│   │   └── specifications/                # Detailed architecture specifications
│   ├── planning/                         # Roadmaps, gates, registers, planning
│   ├── security/                         # Security policies and design notes
│   ├── operations/                       # Deployment, recovery, operations
│   └── templates/                        # Reusable documentation templates
│
├── scripts/                              # Development and maintenance scripts
├── .github/
│   ├── workflows/                        # CI/CD workflows
│   ├── ISSUE_TEMPLATE/
│   └── PULL_REQUEST_TEMPLATE.md
│
├── .env.example
├── .gitignore
├── .editorconfig
├── .npmrc
├── package.json                        # Root npm Workspaces definition and scripts
├── package-lock.json                    # Single authoritative workspace lockfile
├── tsconfig.base.json
├── CHANGELOG.md
└── README.md
```

### Structure guidelines

- Use **npm Workspaces** with one root `package-lock.json` and npm scripts for initial task orchestration. Do not add pnpm, Turborepo, or another dedicated task orchestrator to the initial baseline; see ADR-019 and ADR-020.
- Keep the backend as a **modular monolith**. Modules have clear responsibilities without being split into independently deployed microservices by default.
- Keep the public website informational and static. It does not provide an operational dashboard, login, or application backend.
- Keep WhatsApp and AI integrations behind provider adapters. The directory structure must not be treated as approval of an unconfirmed transport/provider choice.
- Do not persist WhatsApp message bodies, complete provider event payloads, transcripts, or conversational memory. Queue and event records must use only the minimum justified operational metadata.
- Do not add billing, subscriptions, payment gateways, automated quota charging, or monetization modules to the current implementation scope.
- Avoid creating empty placeholder directories. Add each module when its implementation is authorized and ready to begin.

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

**Baileys limitation:** Baileys is not an official WhatsApp integration and WhatsApp Business App Terms may restrict third-party applications that interact with the app without prior written consent. Production rollout is blocked until the policy/compliance gate in ADR-018 is resolved. BOT Grup also requires direct capability testing against the selected Baileys version.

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
- [ADR-012 — WhatsApp-Owned Message Content; No Internal Conversation Archive](docs/architecture/decisions/ADR-012-whatsapp-owned-message-content.md)
- [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](docs/architecture/decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md)
- [ADR-014 — WhatsApp Business App + Cloud API Coexistence (Superseded)](docs/architecture/decisions/ADR-014-whatsapp-business-app-cloud-api-coexistence.md)
- [ADR-015 — Public Informational Website; No Website Backend](docs/architecture/decisions/ADR-015-public-informational-website-static-only.md)
- [ADR-016 — AI Reasoning and Tool Execution Only](docs/architecture/decisions/ADR-016-ai-reasoning-and-tool-execution-only.md)
- [ADR-017 — WhatsApp Webhook Processing, Retry, and Idempotency (Superseded)](docs/architecture/decisions/ADR-017-whatsapp-webhook-processing-and-idempotency.md)
- [ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline](docs/architecture/decisions/ADR-018-baileys-linked-device-transport.md) — approved transport and exact initial version baseline; production gates remain.
- [ADR-019 — npm Workspaces Package Manager](docs/architecture/decisions/ADR-019-npm-workspaces.md) — approved package-manager/workspace baseline.
- [ADR-020 — npm Scripts for Initial Build and Task Orchestration](docs/architecture/decisions/ADR-020-npm-scripts-orchestration.md) — approved initial orchestration approach without Turborepo.

## How decisions are managed

1. Record a proposed behavior as a proposal or open question.
2. Discuss and validate it with the project owner.
3. Mark it APPROVED only after explicit owner approval.
4. Update the relevant specification and Product Decisions register together.
5. Record the rationale in the chronological Decision Log using the same PD identifier.
6. Do not silently change approved product behavior.

## Scope discipline

This repository is the durable project record. Chat discussions are inputs to documentation, not the sole source of truth. Approved decisions in this repository take precedence over informal discussion, unless the owner explicitly approves a change.
