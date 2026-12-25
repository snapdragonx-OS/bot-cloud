# ADR-007 — PostgreSQL 18.x as the Database Baseline

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related decisions:** [ADR-005 — Neon PostgreSQL Provider](ADR-005-neon-postgresql-provider.md), [ADR-006 — Drizzle ORM](ADR-006-drizzle-orm-postgresql.md)

## Context

Bot Cloud uses Neon as its managed PostgreSQL provider (ADR-005), and Drizzle ORM 0.45.x, Drizzle Kit 0.31.x, and node-postgres as its approved database access stack (ADR-006).

The OWNER inspected the existing Neon project bot-cloud, branch production, database neondb. On 2026-12-25, a read-only SQL query reported PostgreSQL **18.7**. The installed-extension inventory returned only plpgsql 1.0; that output describes installed extensions, not the full Neon-supported extension catalogue.

Neon documents PostgreSQL 18 as the default for new projects and automatically rolls supported minor releases to computes after validation, typically taking effect when a compute restarts. Neon supports the PostgreSQL 18 major line.

## Decision

1. **Database engine baseline:** PostgreSQL **18.x** is the approved standard major-version line for Bot Cloud.
2. Use PostgreSQL 18 for new Bot Cloud Neon projects, environments, and database compatibility testing unless a future ADR supersedes this decision.
3. The existing Neon production branch was observed on PostgreSQL **18.7** on 2026-12-25. This is the recorded observed patch version, not a permanent patch pin.
4. **Minor/patch release policy:** Use the latest supported PostgreSQL 18 minor release made available by Neon. Neon manages PostgreSQL minor updates and applies them to computes after rollout, typically on the next compute restart. Do not attempt to hold a Neon compute on an older minor release or perform unsupported minor downgrades.
5. Review PostgreSQL release notes and Neon rollout announcements for any manual application action required after a minor update.
6. Major-version upgrades (for example, from 18 to 19) require a separate compatibility evaluation, migration plan, test evidence, and explicit OWNER approval. Do not automatically move production to another major version.
7. Keep the approved Drizzle ORM / Drizzle Kit / node-postgres stack compatible with PostgreSQL 18.x. Any new extension or database-specific feature must be checked against Neon's PostgreSQL 18 extension catalogue before use.

## Rationale

- PostgreSQL 18.7 is already running in the OWNER's existing Neon production branch, so this baseline aligns with the actual hosted database environment.
- Neon lists PostgreSQL 18 as the default for new projects.
- PostgreSQL 18 is within the PostgreSQL community support window through November 14, 2030.
- PostgreSQL 18 provides a stable supported major line while keeping newer major-version adoption subject to deliberate validation.
- Neon handles minor version rollouts as part of the managed service, so the project should standardize on the major line rather than freeze a patch number.

## Consequences

- Database schemas, migrations, integration tests, and development compatibility checks must target PostgreSQL 18.x.
- Local development and CI should use PostgreSQL 18-compatible environments. CI should not rely on behavior unique to a different PostgreSQL major version.
- Record the exact Neon-reported minor version when collecting environment diagnostics; do not treat it as a permanent lock.
- Re-test critical queries, migrations, extensions, and application behavior when Neon rolls a new PostgreSQL 18 minor version.
- A PostgreSQL major-version migration requires a separate ADR and an explicit OWNER decision.
- This ADR does not select a Neon plan, compute size, project region, backup policy, or deployment topology.

## Validation plan

Before production implementation:
1. Confirm all Bot Cloud database environments use PostgreSQL 18.x.
2. Verify that all required extensions are available on Neon's PostgreSQL 18 service before enabling them.
3. Run Drizzle Kit migrations and representative database integration tests against PostgreSQL 18.x.
4. Verify pooled runtime and direct migration connections through Neon.
5. Add PostgreSQL 18 integration checks to CI.
6. Review Neon and PostgreSQL minor-release notes during routine maintenance and complete any required application validation.

## Official references

- Neon PostgreSQL version support and minor-version rollout policy: https://neon.com/docs/postgresql/postgres-version-support
- Neon PostgreSQL compatibility: https://neon.com/docs/reference/compatibility
- Neon supported PostgreSQL extensions: https://neon.com/docs/extensions/pg-extensions
- PostgreSQL versioning policy: https://www.postgresql.org/support/versioning/
- PostgreSQL 18 release notes: https://www.postgresql.org/docs/18/release.html

## Approval

- **OWNER approval:** PostgreSQL 18.x approved as the standard Bot Cloud database major-version line in project discussion on 2026-12-25.
- **Environment evidence:** Existing Neon bot-cloud / production / neondb reported PostgreSQL 18.7 on 2026-12-25.
- **Implementation status:** NOT STARTED.
