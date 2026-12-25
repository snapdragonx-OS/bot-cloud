# ADR-005 — Neon as the Managed PostgreSQL Provider

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related decisions:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md), [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md), [ADR-003 — Node.js 26 LTS](ADR-003-nodejs-26-lts.md)

## Context

Bot Cloud requires a relational database for durable platform records such as USER accounts, ownership, virtual-bot configuration, permissions, operational records, and scheduled-task metadata.

The OWNER has stated that Bot Cloud uses Neon. Neon is a managed PostgreSQL platform with pooled and direct connection options.

## Decision

1. **Database hosting provider:** Use **Neon** as the managed PostgreSQL provider for Bot Cloud's hosted database environment.
2. **Database engine:** Use PostgreSQL through Neon. Neon is the selected hosting provider; it is not a different relational database engine.
3. **PostgreSQL major version:** Not fixed by this ADR. Select the major version when creating the Bot Cloud Neon project after reviewing required extensions and compatibility. PostgreSQL 18 is Neon's default for new projects; PostgreSQL 19 is also supported but currently has documented feature and extension limitations.
4. **Runtime connection pattern:** Prefer Neon's pooled connection string for normal application traffic, including API and worker database operations, unless a specific operation requires a direct session.
5. **Direct connection usage:** Use Neon's direct connection string for schema migrations and tools or operations that require a stable PostgreSQL session, following the current Neon guidance.
6. **Connection-pool constraints:** Neon's pooled connection uses PgBouncer in transaction mode. Application code must not assume session state survives between transactions and must not use session-dependent PostgreSQL features through the pooled connection unless their compatibility has been explicitly verified.
7. **ORM and database access library:** Not selected by this ADR. Prisma ORM 8 remains a candidate, not an approved project decision. Validate the selected ORM/driver against the chosen Neon connection mode before implementation.
8. This ADR does not select Neon's plan, compute size, region, project/branch layout, backup or restore policy, autosuspend settings, pooling limits, or production deployment topology.

## Rationale

- The OWNER already uses Neon, avoiding an unnecessary change of database provider.
- Neon provides managed PostgreSQL with pooled and direct connection options suited to distinct application and operational workloads.
- The provider choice keeps the database based on PostgreSQL rather than introducing a proprietary data model.
- Leaving the PostgreSQL major version open avoids silently choosing a version before extension and feature requirements are known.
- Keeping ORM selection separate allows a deliberate compatibility and maintainability evaluation.

## Consequences

- Database architecture and implementation documentation must treat Neon as the hosted PostgreSQL provider.
- Runtime configuration must keep secrets out of source control and distinguish the pooled runtime URL from the direct migration/administration URL.
- Database migrations must use the direct connection path where required by Neon guidance.
- Review use of temporary tables, session variables, LISTEN / NOTIFY, prepared statements, and session-level advisory locks before relying on them through a pooled connection.
- The application must handle connection errors and compute wake-up latency appropriately for the selected Neon plan and autosuspend configuration.
- The chosen PostgreSQL major version, exact ORM, driver, and connection settings require separate validation before implementation.

## Validation plan

Before implementation:
1. Confirm the Neon project region, plan, compute configuration, branch strategy, and PostgreSQL major version.
2. Verify required PostgreSQL extensions are available on the chosen Neon major version.
3. Test connection establishment, TLS, pooled runtime connections, and direct migration connections from the approved Node.js 26 environment.
4. Test the selected ORM/driver against both connection modes and the selected PostgreSQL version.
5. Verify migration, transaction, retry, and application-shutdown behavior.
6. Verify that secrets are injected through the chosen secrets-management mechanism and are not committed to Git.
7. Define backups, restore testing, monitoring, and data-retention procedures before production launch.

## Official references

- Neon PostgreSQL version support: https://neon.com/docs/postgresql/postgres-version-support
- Neon PostgreSQL compatibility: https://neon.com/docs/reference/compatibility
- Choosing a Neon connection method: https://neon.com/docs/connect/choose-connection
- Neon connection pooling: https://neon.com/docs/connect/connection-pooling
- Neon serverless driver: https://neon.com/docs/serverless/serverless-driver
- Prisma ORM 8 release status: https://www.prisma.io/docs/orm/release-status
- Prisma ORM 8 supported databases: https://www.prisma.io/docs/orm/supported-databases

## Approval

- **OWNER approval:** Neon selected by the OWNER in project discussion on 2026-12-25.
- **Implementation status:** NOT STARTED.
