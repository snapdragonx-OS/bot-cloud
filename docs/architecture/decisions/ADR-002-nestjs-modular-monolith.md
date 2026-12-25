# ADR-002 — NestJS 12.x and Modular Monolith Backend

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related language decision:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md)

## Context

Bot Cloud requires a maintainable backend to support the shared WhatsApp integration, OWNER and USER identities, onboarding, virtual-bot routing, private and group capabilities, AI orchestration, background work, and operational controls.

The backend needs explicit module boundaries and a consistent application structure, but the initial project does not require the operational complexity of a distributed microservices system.

## Decision

1. **Backend framework:** Use **NestJS major version 12.x** as the backend framework for Bot Cloud.
2. **Architecture style:** Use a **Modular Monolith** for the initial backend.
3. Keep business domains in clearly separated NestJS modules with explicit interfaces and dependency direction.
4. Run the HTTP API/webhook application and background workers as separate processes when needed, while reusing the same codebase and domain modules.
5. Do not create a separate microservice for each feature or domain at the beginning.
6. Extract a module into an independent service only when measured scaling, reliability, deployment, security, or team-ownership requirements justify that additional operational complexity.
7. This ADR does not approve the frontend framework, database, ORM, queue provider, hosting vendor, AI provider, or exact HTTP adapter.
8. This ADR approves the NestJS 12.x major line, not a specific patch release. Select and pin the latest compatible stable patch during project bootstrap.

## Rationale

- NestJS provides a consistent modular structure, dependency injection, guards, pipes, interceptors, testing utilities, and clear boundaries for a domain-rich backend.
- A modular monolith keeps related business operations simple and avoids premature network boundaries.
- Separate API and worker processes allow different workloads to scale independently without splitting the domain into microservices.
- Modules can later be extracted when there is evidence that independent deployment or scaling is beneficial.

## Architecture boundaries

The initial codebase is expected to have domain areas such as:
- identity and USER ownership;
- onboarding and session state;
- WhatsApp integration and webhook ingress;
- virtual-bot registry and routing;
- BOT Private capabilities;
- BOT Grup capabilities, subject to provider eligibility;
- AI provider abstraction and orchestration;
- background jobs and scheduling;
- data access and operational telemetry.

This list is an initial domain map, not a final module inventory. Detailed boundaries must follow approved product requirements.

## Compatibility and implementation notes

- The OWNER's local environment has Node.js 26.13.1 and npm 11.20.0.
- The OWNER successfully executed NestJS CLI 12.1.0 via npx. This is the CLI version, not the installed application framework version.
- Official NestJS v12 migration documentation specifies Node.js v20.19+ or v22.12+ for running Nest 12 applications, and Node.js v22.22.3+, v24.15+, or v26 for the CLI schematics. The observed Node.js 26.13.1 satisfies the documented Node 26 requirement.
- NestJS v12 core packages are ESM-only. The project bootstrap must choose and test a consistent module configuration, build setup, and test runner.
- Starting with NestJS v12.3, official documentation recommends the NodeAdapter for new applications. The adapter itself is **not selected by this ADR**; verify required middleware and library compatibility before deciding.
- Verify the latest stable NestJS 12.x patch and all framework package versions at implementation time.

## Consequences

- New backend code must follow the approved NestJS module structure.
- Domain logic must not depend directly on transport-specific WhatsApp payloads.
- Controllers should remain thin; business rules belong in domain services/use cases.
- Shared contracts and validation schemas should be defined at deliberate boundaries.
- API and worker processes must share domain logic without duplicating business behavior.
- Cross-module dependencies must be explicit and reviewed.
- Service extraction requires a new architecture decision record.

## Validation plan

Before production implementation:
1. Generate a minimal NestJS 12.x application using the selected Node.js runtime.
2. Verify build, startup, unit tests, and integration tests.
3. Verify the chosen module format (ESM or CommonJS interop) and test tooling.
4. Verify the selected HTTP adapter and all middleware required for WhatsApp webhooks.
5. Demonstrate that API and worker processes can share domain modules without circular dependencies.
6. Add architecture tests or lint rules where practical to prevent prohibited module dependencies.

## Approval

- **OWNER approval:** Approved in project discussion on 2026-12-25.
- **Implementation status:** NOT STARTED.
