# ADR-021 — Repository Workspace Structure and Package Boundaries

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-002 — NestJS Modular Monolith; ADR-004 — Next.js 16 App Router and React 19; ADR-008 — BullMQ PostgreSQL Queue; ADR-015 — Public Informational Website; ADR-018 — Baileys Linked-Device Transport; ADR-019 — npm Workspaces; ADR-020 — npm Scripts Orchestration

## Context

Bot Cloud is a foundation-first monorepo. Its initial runtime responsibilities are:
- a public static informational website;
- a NestJS API / WhatsApp socket-runtime process using the selected Baileys linked-device transport;
- a separate background worker using the approved BullMQ foundation;
- provider-neutral domain/application logic shared by the API and worker;
- shared contracts, database access, and validated runtime configuration.

Historical context (2026-12-25): the repository was documentation-only when this ADR was drafted. The seven approved workspaces and their application/package boundaries have since been created and are present in the repository. This ADR continues to govern their responsibility boundaries; it does not approve unapproved product modules.

## Decision

### 1. Top-level repository layout

Use the following target structure:

```text
bot-cloud/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── bootstrap/
│   │   │   ├── composition/
│   │   │   ├── adapters/
│   │   │   │   ├── whatsapp/
│   │   │   │   │   └── baileys/
│   │   │   │   └── ai/
│   │   │   │       └── alibaba/
│   │   │   ├── health/
│   │   │   └── main.ts
│   │   └── test/
│   │
│   ├── worker/
│   │   ├── src/
│   │   │   ├── bootstrap/
│   │   │   ├── composition/
│   │   │   ├── queues/
│   │   │   ├── processors/
│   │   │   └── main.ts
│   │   └── test/
│   │
│   └── website/
│       ├── src/
│       │   └── app/
│       ├── public/
│       └── test/
│
├── packages/
│   ├── server-core/
│   │   └── src/
│   │       ├── domain/
│   │       ├── application/
│   │       └── ports/
│   ├── contracts/
│   │   └── src/
│   ├── database/
│   │   ├── src/
│   │   │   ├── schema/
│   │   │   └── repositories/
│   │   └── migrations/
│   └── config/
│       └── src/
│
├── docs/
├── scripts/
├── .github/
│   └── workflows/
├── package.json
├── package-lock.json
├── tsconfig.base.json
├── .npmrc
├── .gitignore
└── README.md
```

This is the canonical target tree. Add source files, subfolders, and workspace packages only when their responsibilities are ready to be implemented. Do not create empty placeholders.

### 2. Application responsibilities

- **apps/api:** Owns the NestJS process, runtime composition, health endpoints, Baileys socket connection and lifecycle, inbound socket-event normalization, sender routing, and outbound WhatsApp transport. Alibaba-specific AI integration belongs at this process boundary unless a later approved design demonstrates that another process must own it. This is a platform runtime, not a website backend or user dashboard.
- **apps/worker:** Owns BullMQ worker startup, queue consumers/producers required by background processing, job processors, scheduling, retries, and graceful shutdown. Durable job payloads may contain only approved identifiers and operational metadata; never persist message bodies or complete provider event payloads.
- **apps/website:** Owns only the public informational Next.js website. It is statically exported and must not import server packages, runtime secrets, private account data, or depend on the API being available.

### 3. Shared package responsibilities

- **packages/server-core:** Owns provider-neutral domain rules and application/use-case logic shared by API and Worker. Organize code under domain, application, and ports. It must not depend on NestJS, Next.js, Baileys, Alibaba SDKs, BullMQ, Drizzle, or other transport/vendor implementations. Add domain submodules only when an approved requirement defines their responsibility.
- **packages/contracts:** Owns stable, provider-neutral types and validated contracts shared across process boundaries. Do not place full WhatsApp message bodies or complete provider event payloads into durable job contracts.
- **packages/database:** Owns Drizzle schema, migrations, database repositories, and persistence adapters. It may implement ports defined by server-core; server-core must not import database implementations or Drizzle types.
- **packages/config:** Owns typed configuration schemas and validation for server-side processes. Secrets must remain server-side and must never be bundled into the public website.

### 4. Dependency and ownership rules

1. Applications may depend on the shared packages they need. Shared packages must not import from `apps/*`.
2. `apps/api` and `apps/worker` may both use `packages/server-core`, `packages/contracts`, `packages/database`, and `packages/config`, but must not import one another's application code.
3. `packages/server-core` is the provider-neutral center of domain/application behavior. External integrations are adapters at the application boundary.
4. `packages/database` implements persistence ports; it does not define business rules.
5. `packages/contracts` contains cross-package contracts, not generic utilities or vendor SDK types.
6. `packages/config` is server-only. The static website has its own public-safe build-time configuration and must not import server secrets or server configuration.
7. Do not create a generic `common`, `shared`, or `utils` dumping-ground package. Place each module where its ownership is clear.
8. Do not create a separate package for every provider or domain at the outset. Keep adapters within the owning app until independently shared usage justifies extraction.
9. API and Worker remain separate processes but part of one NestJS modular-monolith codebase/domain. This is not a microservices decomposition.
10. Tests belong to the application or package whose behavior they verify. Add unit/integration/e2e groupings only when they are used.

### 5. Boundaries that must remain explicit

- Baileys-specific types and socket behavior stay inside the WhatsApp adapter boundary; domain logic uses provider-neutral ports and contracts.
- Alibaba SDK/model-specific behavior stays behind the AI provider adapter and the provider-neutral reasoning contract.
- BullMQ-specific queue mechanics stay in the Worker/API composition adapters; core use cases must not depend on BullMQ types.
- PostgreSQL/Drizzle-specific persistence stays in the database package.
- WhatsApp message content remains transient. Durable database/queue/observability records must not become a message archive.
- The public website is independent of API and Worker runtime availability.

## Rationale

- The structure separates deployable processes from shared domain logic without creating premature microservices.
- Domain/application logic is implemented once and reused by API and Worker.
- Provider SDKs, persistence libraries, and queue frameworks cannot leak into domain rules.
- The website remains a separate static artifact with no private backend dependency.
- The top-level layout groups code by responsibility and avoids generic dumping-ground packages or empty placeholder directories.

## Consequences

- The approved workspace members are `apps/api`, `apps/worker`, `apps/website`, `packages/server-core`, `packages/contracts`, `packages/database`, and `packages/config`.
- The root `package.json` must declare only these actual workspaces as they are created; one root `package-lock.json` remains authoritative under ADR-019.
- Root and workspace scripts use npm only, with explicit task order and no dedicated task orchestrator initially under ADR-020.
- The exact workspace package names, package.json exports, TypeScript project references/build mode, test tooling, and NestJS module composition are implementation details to validate during bootstrap. They must respect the boundaries in this ADR.
- This ADR resolves the target repository layout and package ownership question in G0-04. Runtime compatibility and build verification remain required before the Foundation Readiness Gate.
- This ADR originally recorded the target structure before bootstrap. The approved workspace structure is now implemented; it does not authorize unapproved product feature scope.

## Validation plan

Before the Foundation Readiness Gate:

1. Create only the approved workspace members and required directories; do not add empty feature folders.
2. Verify npm workspace dependency resolution and clean installation with `npm ci`.
3. Verify no shared package imports from an app and no prohibited vendor/runtime dependencies enter server-core.
4. Verify database adapters implement server-core ports without creating a reverse dependency.
5. Verify API and Worker start independently while sharing the same server-core package.
6. Verify the static website can build/export without server packages, secrets, API access, or a request-time backend.
7. Add architecture/lint checks for prohibited dependency directions where practical.
8. Verify root npm scripts execute the required workspace build/test order and propagate failures, without Turborepo.

## Approval

- **OWNER approval:** On 2026-12-25, the OWNER approved the grouped structure with `apps/api`, `apps/worker`, `apps/website`, and `packages/server-core` plus shared contracts, database, and configuration packages. The OWNER requested clear responsibility boundaries and removal of redundant or superseded documentation.
- **Implementation status (2027-01-01):** The approved seven-workspace structure is implemented. Configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)).
