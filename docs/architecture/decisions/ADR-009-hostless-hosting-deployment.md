# ADR-009 — Hostless as the Application Hosting and Deployment Platform

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md), [ADR-003 — Node.js 26 LTS](ADR-003-nodejs-26-lts.md), [ADR-005 — Neon PostgreSQL Provider](ADR-005-neon-postgresql-provider.md), [ADR-008 — BullMQ PostgreSQL Queue](ADR-008-bullmq-postgresql-queue.md)  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)

## Context

Bot Cloud requires a hosting platform for its web application, backend API, webhook endpoint, and background workers. The OWNER selected Hostless as the application hosting and deployment platform.

Hostless is a PaaS that builds and runs applications from connected source repositories. Its documented resource types include long-running apps, background workers, cron jobs, managed databases, and static sites. Hostless can build a deployable image using automatic project detection or a repository Dockerfile, then run the resulting application and route healthy app instances over HTTPS.

The OWNER also established a clear development/deployment boundary: Docker is not part of local development. Docker/container image build and execution are reserved for the deployment runtime.

## Constraints

- **Hosting provider:** Hostless is the selected platform for Bot Cloud application hosting and deployment.
- **Local development:** Develop and run the project natively on the OWNER's local Windows/Node.js environment. Do not require Docker Desktop, Docker Engine, or Docker Compose for local development.
- **Deployment runtime:** Container image build and execution belong to the Hostless deployment/runtime environment. Do not make local Docker availability a prerequisite for development or testing.
- **Existing database decision:** Neon PostgreSQL remains the approved database provider (ADR-005 / ADR-007). Hostless-managed database services are not selected by this ADR.
- **Existing queue decision:** BullMQ's PostgreSQL backend continues to use the approved Neon PostgreSQL backend and its direct-connection requirements (ADR-008).
- **Application runtime:** Keep the approved Node.js 26 LTS and NestJS 12.x baseline.
- **Runtime secrets:** No separate third-party secrets-management service is required initially. Use Hostless environment variables and its built-in Secrets feature / secret groups for deployed resources.\n- **Deployment details:** Exact Hostless project layout, resource allocation, app/site split, environment configuration, deployment region, and production sizing require validation.

## Options considered

| Option | Benefits | Costs / risks | Requirement fit |
|---|---|---|---|
| Hostless PaaS | Managed build/deploy lifecycle; supports long-running Node.js apps, workers, cron jobs, and sites; avoids managing a VM fleet directly. | Requires validation of runtime limits, resource sizing, deployment behavior, region/latency, and integration with Neon. | Selected by the OWNER for initial hosting. |
| Self-managed VPS or container platform | Greater infrastructure control and flexibility. | Adds server administration, deployment orchestration, monitoring, patching, and operational responsibility. | Not selected for the initial hosting platform. |
| Another managed PaaS | Could provide similar managed app and worker hosting. | Would add another platform evaluation and migration decision. | Not selected. |

## Decision

1. **Application hosting and deployment platform:** Adopt **Hostless** for the initial Bot Cloud deployment environment.
2. Hostless is the target platform for hosting the Bot Cloud application resources. The exact mapping of Next.js frontend, NestJS API/webhook, and BullMQ workers to Hostless resource types must be validated during deployment design.
3. **No local Docker:** Local development must not depend on Docker Desktop, Docker Engine, or Docker Compose. Use the native local development toolchain.
4. **Docker deployment boundary:** Docker/container image build and execution are reserved for the deployment/runtime environment. Hostless may create a deployable image from its build process or a configured Dockerfile; the local development workflow must not require building or running that image.
5. **Database remains Neon:** Continue using Neon PostgreSQL as the approved database service. Selecting Hostless does not replace or migrate the database to Hostless-managed PostgreSQL.
6. **Queue remains BullMQ PostgreSQL:** Continue using the BullMQ PostgreSQL backend on Neon according to ADR-008.
7. Do not assume that Hostless's availability of databases, object storage, or other services automatically selects those services for Bot Cloud.\n8. **No dedicated secrets manager:** Do not add a separate third-party secrets-management product for the initial release. Use Hostless environment variables and built-in Secrets / secret groups to inject database URLs, WhatsApp credentials, Alibaba provider keys, and other runtime secrets into deployed resources.\n9. Keep secret values out of Git, build output, client-side bundles, and application logs. Use local environment files excluded from source control for local development.

## Rationale

- Hostless provides managed hosting for long-running applications and background workers, which maps to the approved NestJS API and BullMQ worker architecture.
- A managed PaaS keeps application deployment separate from local developer tooling.
- The OWNER's local environment does not need a Docker installation or Docker-based local services.
- Keeping Neon as the database provider preserves the already-approved PostgreSQL, Drizzle, and queue decisions.

## Consequences

- Hostless becomes the initial application hosting and deployment platform.
- Deployment design must account for the distinct runtime roles of web app/site, API/webhook app, and background worker.
- The local developer workflow must use native Windows-compatible commands and local tooling, not Docker Compose.
- Docker-related build configuration, if needed, belongs to deployment assets and must not become a local setup prerequisite.
- Hostless resource limits, region, persistent disk requirements, networking, health checks, environment variables, logs, and deployment rollback behavior must be validated before production.
- Neon remains a separately managed database service and must be connected securely from Hostless.
- No dedicated external secrets manager is selected. Hostless's built-in environment variables and Secrets feature are the initial deployment secret-injection mechanism.\n- This ADR does not approve an object storage vendor, deployment resource sizing, or the exact frontend/API resource split.

## Validation plan

Before production:
1. Create or validate a Hostless test deployment connected to the Bot Cloud repository.
2. Verify the selected Node.js runtime/build process against the approved Node.js 26 and package stack.
3. Validate the frontend deployment shape and the NestJS API/webhook runtime.
4. Validate a separate long-running BullMQ worker process and graceful start/stop behavior.
5. Verify the Hostless runtime's environment-variable and secret injection path for pooled/direct Neon connections and provider credentials.
6. Verify HTTPS, health checks, logs, metrics, restart behavior, rollback, and deployment from the intended Git branch.
7. Measure Hostless-to-Neon connection latency and confirm Neon connection limits with API and worker processes running.
8. Confirm the deployment pipeline builds and runs deployment images without requiring Docker on the local development machine.
9. Verify resource limits, scaling settings, and estimated production cost before launch.

## Official references

- Hostless overview and resource types: https://docs.hostless.cloud/overview
- Hostless app build and runtime lifecycle: https://docs.hostless.cloud/app/overview
- Hostless Dockerfile/image deployment: https://hostless.cloud/solutions/docker\n- Hostless environment variables and secrets: https://docs.hostless.cloud/app/envvars\n- Hostless shared Secrets and references: https://docs.hostless.cloud/app/secrets
- Neon connection methods: https://neon.com/docs/connect/choose-connection
- BullMQ PostgreSQL backend: https://docs.bullmq.io/guide/postgresql

## Approval

- **OWNER approval:** Hostless selected as the application hosting platform; Docker is reserved for deployment/runtime and is not part of local development, as stated by the OWNER on 2026-12-25.
- **Implementation status:** NOT STARTED.
