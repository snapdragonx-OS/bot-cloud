# ADR-005 — Neon as the Managed PostgreSQL Provider

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related decisions:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md), [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md), [ADR-003 — Node.js 26 LTS](ADR-003-nodejs-26-lts.md), [ADR-006 — Drizzle ORM](ADR-006-drizzle-orm-postgresql.md)

## Context

Bot Cloud requires a relational database for durable platform records such as USER accounts, ownership, virtual-bot configuration, permissions, operational records, and scheduled-task metadata.

The OWNER has stated that Bot Cloud uses Neon. Neon is a managed PostgreSQL platform with pooled and direct connection options.

On 2026-12-25, the OWNER ran a read-only version query against the existing Neon project `bot-cloud`, branch `production`, database `neondb`. The returned server version was **PostgreSQL 18.7** (`server_version` value: `18.7 (70668ff2)`). This is recorded as the currently observed environment, not as a version mandate for all Bot Cloud environments.

The OWNER also queried `pg_extension` on the same database. The only installed extension returned was **`plpgsql` 1.0**. This is the current installed-extension inventory only; it does not represent the full set of extensions Neon makes available for PostgreSQL 18.

## Decision

1. **Database hosting provider:** Use **Neon** as the managed PostgreSQL provider for Bot Cloud's hosted database environment.
2. **Database engine:** Use PostgreSQL through Neon. Neon is the selected hosting provider; it is not a different relational database engine.
3. **PostgreSQL major version:** Not yet fixed as a platform-wide requirement by this ADR. The existing `production` branch currently reports PostgreSQL **18.7**. Treat PostgreSQL 18.x as the leading baseline candidate because it is already running in the OWNER's Neon project, then confirm the required extensions and ORM/driver compatibility before locking the project's standard major line. PostgreSQL 18 is Neon's default for new projects; PostgreSQL 19 is also supported but currently has documented feature and extension limitations.
4. **Runtime connection pattern:** Prefer Neon's pooled connection string for normal application traffic, including API and worker database operations, unless a specific operation requires a direct session.
5. **Direct connection usage:** Use Neon's direct connection string for schema migrations and tools or operations that require a stable PostgreSQL session, following the current Neon guidance.
6. **Connection-pool constraints:** Neon's pooled connection uses PgBouncer in transaction mode. Application code must not assume session state survives between transactions and must not use session-dependent PostgreSQL features through the pooled connection unless their compatibility has been explicitly verified.
7. **ORM and database access library:** Drizzle ORM 0.45.x, Drizzle Kit 0.31.x, and node-postgres (`pg`) are selected by [ADR-006](ADR-006-drizzle-orm-postgresql.md). Validate the selected package patches and Neon pooled/direct connection behavior before implementation.
8. This ADR does not select Neon's plan, compute size, region, project/branch layout, backup or restore policy, autosuspend settings, pooling limits, or production deployment topology.

## Rationale

- The OWNER already uses Neon, avoiding an unnecessary change of database provider.
- Neon provides managed PostgreSQL with pooled and direct connection options suited to distinct application and operational workloads.
- The provider choice keeps the database based on PostgreSQL rather than introducing a proprietary data model.
- Recording PostgreSQL 18.7 as the observed production-branch version provides concrete compatibility evidence while keeping the platform-wide major-version decision open until extensions and ORM/driver requirements are checked.
- Recording the ORM choice in a separate ADR keeps the database hosting decision independent from the application-side database access tooling.

## Consequences

- Database architecture and implementation documentation must treat Neon as the hosted PostgreSQL provider.
- Runtime configuration must keep secrets out of source control and distinguish the pooled runtime URL from the direct migration/administration URL.
- Database migrations must use the direct connection path where required by Neon guidance.
- Review use of temporary tables, session variables, LISTEN / NOTIFY, prepared statements, and session-level advisory locks before relying on them through a pooled connection.
- The application must handle connection errors and compute wake-up latency appropriately for the selected Neon plan and autosuspend configuration.
- The chosen PostgreSQL major version and exact package patch versions / connection settings require validation before implementation.

## Validation plan

Before implementation:
1. Confirm the Neon project region, plan, compute configuration, branch strategy, and whether PostgreSQL 18.x should become the standard major line; the existing production branch has been observed on PostgreSQL 18.7.
2. Compare the application's approved requirements with Neon’s PostgreSQL 18 extension catalogue. The current `neondb` installed-extension query returned only `plpgsql` 1.0; install optional extensions only when a defined feature or integration requires them.
3. Test connection establishment, TLS, pooled runtime connections, and direct migration connections from the approved Node.js 26 environment.
4. Test the approved Drizzle / node-postgres stack against both connection modes and the selected PostgreSQL version.
5. Verify migration, transaction, retry, and application-shutdown behavior.
6. Verify that secrets are injected through the chosen secrets-management mechanism and are not committed to Git.
7. Define backups, restore testing, monitoring, and data-retention procedures before production launch.

## Official references

- Neon PostgreSQL version support: https://neon.com/docs/postgresql/postgres-version-support
- Neon PostgreSQL compatibility: https://neon.com/docs/reference/compatibility
- Neon supported PostgreSQL extensions: https://neon.com/docs/extensions/pg-extensions
- Choosing a Neon connection method: https://neon.com/docs/connect/choose-connection
- Neon connection pooling: https://neon.com/docs/connect/connection-pooling
- Neon serverless driver: https://neon.com/docs/serverless/serverless-driver
- Drizzle PostgreSQL guide: https://orm.drizzle.team/docs/get-started-postgresql
- Drizzle Neon integration: https://orm.drizzle.team/docs/connect-neon
- Neon Drizzle guide for Node.js: https://neon.com/docs/guides/drizzle
- Drizzle migrations: https://orm.drizzle.team/docs/migrations
- node-postgres documentation: https://node-postgres.com/

## Approval

- **OWNER approval:** Neon selected by the OWNER in project discussion on 2026-12-25.
- **Environment evidence:** Existing Neon `bot-cloud` / `production` / `neondb` returned PostgreSQL 18.7 and listed only `plpgsql` 1.0 among installed extensions on 2026-12-25. These observations do not independently approve a platform-wide PostgreSQL major-version policy or establish the full Neon extension catalogue.
- **Implementation status:** NOT STARTED.
