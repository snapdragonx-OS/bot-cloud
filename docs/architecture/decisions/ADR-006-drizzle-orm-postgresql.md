# ADR-006 — Drizzle ORM and Drizzle Kit for PostgreSQL Access

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related decisions:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md), [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md), [ADR-003 — Node.js 26 LTS](ADR-003-nodejs-26-lts.md), [ADR-005 — Neon PostgreSQL Provider](ADR-005-neon-postgresql-provider.md), [ADR-007 — PostgreSQL 18 Baseline](ADR-007-postgresql-18-baseline.md)

## Context

Bot Cloud uses TypeScript and NestJS 12.x on Node.js 26 LTS. The OWNER selected Neon as the managed PostgreSQL provider (ADR-005). The existing Neon `bot-cloud` / `production` / `neondb` environment was verified to run PostgreSQL 18.7.

The backend needs a typed database access layer and a controlled schema/migration workflow. The main alternatives evaluated were Prisma ORM 8 and Drizzle ORM.

The OWNER approved the Drizzle recommendation in project discussion on 2026-12-25.

## Decision

1. **ORM / query builder:** Use **Drizzle ORM 0.45.x** for typed PostgreSQL access in Bot Cloud.
2. **Migration tooling:** Use **Drizzle Kit 0.31.x** to generate and manage database migration files.
3. **PostgreSQL driver:** Use **node-postgres (`pg`)** as the Node.js PostgreSQL driver for the NestJS API and worker processes.
4. **Drizzle adapter:** Use Drizzle's node-postgres integration (`drizzle-orm/node-postgres`) for the long-running Node.js backend processes.
5. **Schema and migration ownership:** Keep the Drizzle TypeScript schema and SQL migration files in the shared database package (proposed repository location: `packages/database`) so the API and workers use the same database definitions.
6. **Runtime connection:** Use Neon's pooled connection string for normal API/worker database traffic. Configure the node-postgres pool with appropriate limits and lifecycle handling.
7. **Migration connection:** Use Neon's direct connection string for Drizzle Kit migration operations where a direct connection is required. Do not run schema migrations through the normal application runtime pool.
8. **Version policy:** Use stable releases in the approved 0.45.x and 0.31.x lines. Select and pin compatible exact patch versions for `drizzle-orm`, `drizzle-kit`, and `pg` in the package lockfile during project bootstrap. Do not use Drizzle 1.0 release candidates or other prerelease packages for production.
9. **Provider separation:** Drizzle is an application-side ORM/query builder, not a database provider. Neon remains the managed PostgreSQL provider; PostgreSQL remains the database engine.
10. **Alternative not selected:** Prisma ORM 8 is not selected for the initial Bot Cloud baseline. Reconsider it only through a new evaluation and explicit OWNER approval.
11. Target PostgreSQL 18.x as approved by [ADR-007](ADR-007-postgresql-18-baseline.md). The existing Neon PostgreSQL 18.7 environment is the observed validation target; its minor version may advance under Neon's managed update policy.

## Rationale

- Drizzle is TypeScript-first and provides typed queries while keeping the query model close to PostgreSQL and SQL.
- It supports explicit SQL composition, joins, transactions, and parameterized raw SQL when required.
- Drizzle Kit generates SQL migration files that can be inspected and edited before application.
- Neon's official Drizzle integration guide documents a Node.js server integration using the node-postgres (`pg`) driver.
- The approved package lines avoid adopting the Drizzle 1.0 release-candidate line for the initial production foundation.
- A shared database package allows the NestJS API and background worker processes to reuse the same schema, database client conventions, and migration history.

## Consequences and trade-offs

- Developers must understand PostgreSQL and SQL concepts; Drizzle intentionally exposes more SQL-level detail than a higher-level ORM.
- Query behavior remains more visible, but developers are responsible for writing and reviewing joins, constraints, indexes, and transaction boundaries carefully.
- Database schema changes must be represented by reviewed SQL migration files and applied in a controlled order.
- Runtime and migration connection strings must be kept separate in configuration. Secrets must never be committed to source control.
- Database pool size, connection lifecycle, transaction handling, and graceful shutdown must be configured and tested for API and worker processes.
- Tenant isolation must be enforced with explicit query predicates and appropriate database constraints; TypeScript types alone do not provide access isolation.
- No Prisma account or hosted Prisma service is required for this decision. Drizzle packages are installed as project dependencies when implementation begins.

## Validation plan

Before production implementation:
1. Bootstrap the approved Drizzle and node-postgres package lines in the shared database package using the approved Node.js 26 environment.
2. Verify the selected exact stable package patch versions and lock them in the package lockfile.
3. Connect to the existing Neon PostgreSQL 18.7 environment using the pooled URL from a long-running NestJS process.
4. Run Drizzle Kit schema migrations using the direct Neon URL and verify the migration history and resulting schema.
5. Test common queries, joins, inserts, updates, deletes, transactions, constraints, and indexes using representative Bot Cloud entities.
6. Verify pool limits, idle connection handling, connection errors, retry behavior, and graceful shutdown.
7. Verify that two USER tenants cannot access or alter each other's records through application queries.
8. Add schema validation and migration checks to CI before production deployment.

## Official references

- Drizzle PostgreSQL guide: https://orm.drizzle.team/docs/get-started-postgresql
- Drizzle Neon integration: https://orm.drizzle.team/docs/connect-neon
- Neon Drizzle guide for Node.js: https://neon.com/docs/guides/drizzle
- Drizzle migrations: https://orm.drizzle.team/docs/migrations
- node-postgres documentation: https://node-postgres.com/
- Neon connection methods: https://neon.com/docs/connect/choose-connection
- Neon connection pooling: https://neon.com/docs/connect/connection-pooling

## Approval

- **OWNER approval:** Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`) approved in project discussion on 2026-12-25.
- **Implementation status:** NOT STARTED.
