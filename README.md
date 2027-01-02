# BOTZ CLOUD ⚡

<p align="center">
  <img
     src="assets/github/botz-cloud-hero-gh.png"
    alt="Botz Cloud ⚡ By Sanji Dewe 😼"
    width="100%"
  />
</p>

Bot Cloud is a WhatsApp-integrated platform for operating user-configured bot experiences through WhatsApp. It is **not an AI chatbot product**: AI is a bounded reasoning component that interprets the current input and selects authorized tools; it does not provide an open-ended chat persona or persistent conversational memory.

## PROJECT STATUS — IMPLEMENTATION RECONCILED

**Reference branch:** `sanjidewe/continue-01012027`  
**Reference HEAD:** `0f0b3166f75d5f5367e90580cf48f774d206de5f` (owner-provided HEAD; subsequent documentation-only reconciliation commits are tracked in Git history)  
**CI:** GitHub Actions run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338) passed all configured checks for the reference HEAD, including unit/integration tests, lint, formatting, application builds, and BullMQ PostgreSQL verification.  
**Production status:** Not production-ready; separate runtime, external, security, and OWNER acceptance gates remain open.  
**Current implementation status:** Use the [Development Implementation Backlog](docs/planning/development-implementation-backlog-2027-01-01.md) as the authoritative source-status register. Implemented work must not be re-opened as missing merely because a separate verification or approval gate remains open.

The repository has moved beyond an empty bootstrap. It contains the seven-workspace monorepo, NestJS API foundation, Worker application with a registered retention consumer, Next.js informational website, shared TypeScript packages, Drizzle/PostgreSQL database layer, Baileys transport foundation, AI provider adapter boundary, and automated verification scripts.

### Implemented foundations

- npm Workspaces monorepo with the approved seven workspaces.
- NestJS API application with live/readiness health endpoints.
- Worker application with a registered `retention.cleanup` consumer and hourly scheduler. This is a bounded retention capability, not evidence that all planned background jobs are implemented.
- Next.js informational website foundation.
- Shared contracts, typed configuration, server-core domain/application layer, and database package.
- Drizzle schema/repositories for platform identity and related records, including OWN BOT, group configuration, and bot authentication-state records.
- Baileys 7.2.4 linked-device transport foundation and QR/connection callbacks.
- Provider-neutral AI gateway with an initial Alibaba Model Studio adapter.
- OWNER/USER identity and locale-first routing foundations, inbound processing/deduplication foundations, and role-gated tool boundaries.
- CI verification for type-checking, tests, lint, formatting, and production builds.

### Capability and readiness boundaries

Bot Cloud has three product options:

| Option | Sender identity | Current implementation boundary |
|---|---|---|
| **BOT PRIVATE** | Platform Master Bot WhatsApp Business number | Product behavior and feature implementation remain subject to the approved specifications and readiness gates. |
| **BOT GRUP** | Platform Master Bot WhatsApp Business number | Group behavior and live WhatsApp verification remain separate validation items. |
| **OWN BOT** | USER-owned WhatsApp number with an independent linked-device session | Pairing orchestration, encrypted durable auth-state persistence, per-bot repositories/migrations, advisory-lease ownership paths, and lifecycle guards are implemented. Full inbound/outbound execution capability and live/multi-process production verification remain incomplete. |

The shared capability model distinguishes **SHARED GRUP** and **SHARED PRIVATE**. SHARED GRUP is the initial enabled capability; SHARED PRIVATE remains disabled pending separate approval. Code-level progress does not imply that live WhatsApp group behavior or production execution has been verified.

The OWN BOT foundation includes QR/pairing orchestration, per-user database repositories/migrations, encrypted per-bot auth-state persistence, PostgreSQL advisory-lease ownership paths, generation-scoped READY/freshness guards, serialized credential writes, and lifecycle shutdown handling. Master Bot legacy multi-file sessions are migrated into the same encrypted database store; plaintext files are removed only after decrypt-and-byte-for-byte verification. Current-branch source and exact-HEAD CI confirm these implementations and their configured automated checks. Remaining gaps are multi-process/live lease-contention verification, the OWNER-approved SHARED GRUP execution contract, key-rotation verification, and production recovery. Outbound delivery receipt handling and no-retry semantics are implemented; they must not be reopened as absent.

### Current branch implementation and verification

The current branch implementation and CI status are reconciled in the [Development Implementation Backlog](docs/planning/development-implementation-backlog-2027-01-01.md). WP-01, WP-02, and WP-03 implementation slices are present in source and the configured CI passed for reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`. WP-05 contains implemented controls but is not security-approved. Do not treat older branch audit snapshots as current status.

GitHub Actions passed for the exact audited HEAD:
- [Reference HEAD CI run 53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)

This run passed dependency installation, shared package build, type checks, unit/integration tests, lint, formatting, application builds, and BullMQ PostgreSQL verification for `0f0b3166f75d5f5367e90580cf48f774d206de5f`.

### Remaining production-readiness boundaries

- WP-01 implementation is present; isolated migration-upgrade/preflight fixtures and complete disposable physical-schema verification remain open.
- WP-02 lease, auth-state, READY barrier, and shutdown lifecycle implementations are present; multi-process contention and live WhatsApp verification remain open.
- WP-03 retention cleanup is implemented with a 1,000-row receipt deletion cap and CI integration coverage; partial-failure, cross-instance recovery, Neon connection budget, and Hostless runtime/log verification remain open.
- WP-05 has meaningful AI/tool and SSRF controls, but security review is **not approved**. Actor identity provenance, full tenant-isolation review, strict-schema consistency, redaction, and independent SSRF evidence remain open.
- Full product capability acceptance, live end-to-end WhatsApp behavior, compliance, production monitoring/recovery, and OWNER Foundation Readiness Gate acceptance remain outstanding.

Passing CI confirms the configured repository checks pass for the exact commit; it does not establish production readiness, live WhatsApp behavior, or security approval.

## Product and architecture principles

- **Two distinct identity concepts:** the platform-wide Master Bot WhatsApp Business number is the shared sender for BOT PRIVATE and BOT GRUP; the OWNER uses a separate personal WhatsApp identity to operate the Master Bot.
- **OWN BOT isolation:** OWN BOT uses a WhatsApp number owned by the USER and an independent linked-device session. The initial product limit is one OWN BOT number per USER; the USER may permanently revoke it; temporary transport loss preserves the logical session.
- **Roles:** OWNER and USER only. There is no Admin product role.
- **Identity:** preserve Baileys JID/LID identity forms and validated aliases. A phone number alone must not be the sole canonical identity key.
- **Onboarding:** a sender without a saved locale selects Bahasa Indonesia (ID) or English (EN) before entering the role-specific path. A non-OWNER is enrolled as a USER on their first valid interaction.
- **AI boundary:** reason about the current input and select/operate authorized tools. Validate tool schemas, permissions, ownership, tenant isolation, idempotency, and side effects in the backend.
- **Data minimization:** do not persist WhatsApp message bodies, media, complete provider event payloads, transcripts, or persistent conversational memory. Retain only justified platform and operational metadata.
- **Website boundary:** the public Next.js website is informational/static. It has no user dashboard, login, private account functions, or dedicated website backend.
- **Transport:** Baileys 7.2.4 is the OWNER-selected linked-device transport. It is an unofficial third-party implementation, not an official Meta SDK. Applicable terms, legal obligations, security controls, and technical readiness must be checked before production.
- **Commercial scope:** automated plans, subscriptions, payment gateways, billing, usage charging, and in-platform monetization are outside the current implementation scope. This does not establish that Bot Cloud is free or define a free tier.

## REPOSITORY STRUCTURE

ADR-021 defines the authoritative workspace layout. Do not add workspace members or move responsibilities without an OWNER-approved decision.

```text
bot-cloud/
├── apps/
│   ├── api/                 # NestJS API and Baileys transport/runtime
│   ├── worker/              # BullMQ PostgreSQL worker and registered retention job
│   └── website/             # Next.js informational website
├── packages/
│   ├── server-core/         # Shared server-side domain/application capabilities
│   ├── contracts/           # Shared runtime/type contracts and schemas
│   ├── database/            # Drizzle schema, migrations, and database access
│   └── config/              # Shared typed runtime configuration
├── docs/
│   ├── product/             # Product scope, flows, decisions, glossary
│   ├── requirements/        # Atomic testable requirements
│   ├── architecture/        # Architecture overview, ADRs, technical specifications
│   ├── planning/            # Roadmaps, gates, registers, traceability, work logs
│   ├── security/            # Threat model and security requirements/design
│   └── operations/          # Deployment and operational runbooks
├── scripts/                 # Repository maintenance and verification scripts
├── .github/workflows/       # GitHub Actions workflows
├── package.json             # Root npm Workspaces and orchestration scripts
├── package-lock.json        # Root lockfile
└── README.md
```

Applications may depend on shared packages; packages must not depend on applications. Keep domain contracts provider-neutral and avoid circular dependencies. Root npm scripts define the build, type-check, test, lint, and formatting workflows. npm scripts are the approved task orchestration approach; do not introduce a second task orchestrator without approval.

## TECHNOLOGY BASELINE

| Area | Current baseline |
|---|---|
| Runtime | Node.js 26 |
| Package manager | npm 11+ with npm Workspaces |
| Language | TypeScript / ESM |
| API | NestJS 12 with Node adapter |
| WhatsApp transport | `@whiskeysockets/baileys` 7.2.4 |
| Website | Next.js 16 / React 19 |
| Database | PostgreSQL with Drizzle ORM and `pg` |
| AI integration | Provider-neutral gateway; initial Alibaba Model Studio adapter |
| Tests | Vitest |
| Quality | ESLint / typescript-eslint and Prettier |
| CI | GitHub Actions |

Provider-specific SDK types must not leak into domain contracts. Keep credentials and environment-specific values outside source code.

## LOCAL DEVELOPMENT

Requirements: Node.js 26 and npm 11 or newer.

```bash
npm ci
npm run typecheck
npm test
npm run lint
npm run format:check
npm run build
```

Start an individual application after supplying its required local runtime configuration:

```bash
npm run dev:api
npm run dev:worker
npm run dev:website
```

The API and worker read a local `.env` file when present. Never commit real credentials, WhatsApp auth state, API keys, or production secrets. Use the repository's configuration and operations documentation for the current environment contract.

## VERIFICATION

The root verification scripts are:

| Command | Purpose |
|---|---|
| `npm run typecheck` | Build shared packages and type-check packages/apps |
| `npm test` | Build shared packages and run Vitest |
| `npm run lint` | Run ESLint |
| `npm run format:check` | Check formatting with Prettier |
| `npm run build` | Build packages and applications |

CI results apply to the exact commit and workflow run being checked. A green CI result is necessary repository evidence, not a substitute for live integration tests, security review, or OWNER readiness acceptance.

GitHub Actions supports manual `workflow_dispatch`, pull requests targeting `main`, `dev/**`, `fix/**`, and `sanjidewe/continue-development`, and pushes to `main` and `sanjidewe/audit-worklog-2026-12-31`. Other feature branches are verified through pull requests rather than direct push triggers. Concurrent runs for the same branch share a concurrency group; a newer run cancels the older one.

The CI job builds shared packages once, reuses that output for package/application type-checking and tests, then builds the applications. A disposable PostgreSQL 18 service is provided through `TEST_DATABASE_URL`, so database integration tests run in CI rather than being skipped. CI never pairs or contacts a real WhatsApp account.


## DOCUMENTATION MAP

Start with the [Documentation Index](docs/README.md).

Community participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md). Contributors are expected to read and follow it.

### PRODUCT

- [Product Overview](docs/product/overview.md)
- [Product Decisions](docs/product/decisions.md)
- [Product Glossary](docs/product/glossary.md)
- [Onboarding Specification](docs/product/onboarding.md)
- [OWN BOT Specification](docs/product/owned-bot.md)

### Planning and implementation status

- [Discovery Roadmap](docs/planning/discovery-roadmap.md)
- [Pre-Implementation Blocker Register](docs/planning/pre-implementation-blocker-register.md)
- [Owner Decision Register](docs/planning/owner-decision-register.md)
- [Foundation Engineering and Readiness Plan](docs/planning/foundation-readiness-plan.md)
- [OWN BOT Implementation Plan](docs/planning/owned-bot-implementation-plan.md)
- [Foundation Implementation Work Log](docs/planning/implementation-log-2026-12-26.md)
- [OWN BOT Implementation Work Log](docs/planning/owned-bot-implementation-log-2026-12-26.md)
- [Requirements Register](docs/requirements/requirements-register.md)
- [Traceability Matrix](docs/planning/traceability-matrix.md)

### Architecture

- [Architecture Overview](docs/architecture/overview.md)
- [Technology Stack Evaluation](docs/architecture/technology-stack-evaluation.md)
- [Foundation Engineering Baseline](docs/architecture/foundation-engineering-baseline.md)
- [ADR-018 — Baileys Linked-Device Transport](docs/architecture/decisions/ADR-018-baileys-linked-device-transport.md)
- [ADR-021 — Repository Workspace Structure](docs/architecture/decisions/ADR-021-repository-workspace-structure.md)
- [ADR-022 — OWNER Identity and Runtime Boundaries](docs/architecture/decisions/ADR-022-foundation-bootstrap-runtime-boundaries.md)
- [ADR-023 — HTTP Adapter and Quality Toolchain](docs/architecture/decisions/ADR-023-initial-http-adapter-and-quality-toolchain.md)
- [ADR-024 — OWN BOT and Shared Capability Architecture](docs/architecture/decisions/ADR-024-owned-bot-and-shared-capabilities.md)

## Decision and scope discipline

1. Treat approved product specifications and decisions in this repository as the source of truth.
2. Record proposals and unresolved questions as proposals; do not present them as approved behavior.
3. Obtain explicit OWNER approval before changing approved product behavior, architecture boundaries, or implementation scope.
4. Keep implementation status, test evidence, known limitations, and deferred work accurate. Do not claim a capability is production-ready based only on code presence or CI success.
5. Chat discussions are working inputs. Approved decisions must be reflected in the relevant canonical repository documents.


## OWNER-reported local verification — 2026-12-31 (latest available)

The following results were reported by the OWNER from the local Windows/PowerShell environment. They are **OWNER-REPORTED**; this documentation records the supplied terminal output and does not claim independent execution.

| Check | Latest reported result | Qualification |
|---|---|---|
| `npm run typecheck` | PASS | Latest previously reported result; no newer typecheck run was included with the build rerun. |
| `npm run lint` | PASS | Latest previously reported result; no newer lint run was included with the build rerun. |
| `npm run format:check` | PASS | Latest previously reported result; no newer formatting run was included with the build rerun. |
| `npm run build` | **PASS** | Latest rerun after removing the inherited `NODE_ENV` value. Shared packages, API, Worker, and website `next build` all completed successfully. |
| `npm exec vitest run apps/worker/src/worker.integration.spec.ts` | PASS — 6 passed, 0 skipped | Previous OWNER-reported PostgreSQL integration run. |
| `npm exec vitest run` | PASS — 41 files, 262 tests passed, 0 skipped | Previous OWNER-reported full suite; no newer test run was included with the build rerun. |

### Latest build evidence

The OWNER reran the build after checking and clearing `$env:NODE_ENV` in PowerShell. Both the before and after values were empty. The command `npm run build` completed all stages:

- Contracts, config, database, and server-core TypeScript builds: PASS.
- API TypeScript build: PASS.
- Worker TypeScript build: PASS.
- Website `next build` using Next.js 16.5.3 (Turbopack): PASS — compilation, TypeScript, page-data collection, static-page generation, and final optimization completed.
- Static routes generated: `/` and `/_not-found`.

This supersedes the previous OWNER-reported website build failure, which occurred with `NODE_ENV=development` present. The current local Development Engineering build status is **PASS**. The result is local build evidence only; it is not evidence of real-system testing or production deployment.
