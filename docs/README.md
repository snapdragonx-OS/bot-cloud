# Documentation Index

This directory contains the maintained product, planning, requirements, architecture, and specification records for Bot Cloud.

> **Current implementation and documentation status (2027-01-01):** The [Development Implementation Backlog](planning/development-implementation-backlog-2027-01-01.md) is the authoritative source-status register. Exact reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Historical plans and audits remain for chronology only; their old branch status, pending-CI claims, and implementation gaps are superseded where the backlog says source is implemented. Open runtime, external, security, and OWNER gates must remain distinct from implementation status. **Current implementation work reference (2027-01-01):** Use the [Development Implementation Backlog](planning/development-implementation-backlog-2027-01-01.md) for source-confirmed implementation gaps that can be addressed in Development Engineering. Older status snapshots and work plans are historical unless explicitly reconciled against the baseline commit recorded in that backlog. This documentation update does not authorize real WhatsApp testing, production changes, or deployment.

## Start here

1. [Documentation Guide](DOCUMENTATION_GUIDE.md) — rules for writing, reviewing, approving, and maintaining project documentation.
2. [Product Overview](product/overview.md) — current high-level product direction.
3. [Product Decisions](product/decisions.md) — approved product decision register PD-001 through PD-021.
4. [Product Glossary](product/glossary.md) — canonical terms and definitions.
5. [Product Onboarding](product/onboarding.md) — click-first language selection and OWNER/USER main-menu entry; detailed feature flows remain open.
6. [OWN BOT Specification](product/owned-bot.md) — USER-owned WhatsApp number, independent session, permanent revocation semantics, and shared capability rollout.
7. [Discovery Roadmap](planning/discovery-roadmap.md) — the order of product and technical discovery.
8. [Question Bank](planning/question-bank.md) — unresolved questions; answered items must not be asked again.
9. [Development Implementation Backlog — 2027-01-01](planning/development-implementation-backlog-2027-01-01.md) — authoritative current source-implementation status and remaining verification/OWNER/external gates.
10. [Documentation Reconciliation — 2027-01-01](planning/documentation-reconciliation-2027-01-01.md) — explains current status authority, exact-HEAD CI evidence, and how to interpret older snapshots.
18. [Project Foundation Status — 2026-12-29](planning/project-foundation-status-2026-12-29.md) — archival snapshot; do not use its implementation tables as current status.
11. [Pre-Feature Foundation Completion Report — 2026-12-29](planning/pre-feature-foundation-completion-2026-12-29.md) — mandatory work, correct execution environment, responsible owner, and closure criteria before feature development.
12. [Pre-Implementation Blocker Register](planning/pre-implementation-blocker-register.md) — audited blockers, recommendations, and readiness evidence across bootstrap, integration, and release gates.
13. [Foundation Engineering and Readiness Plan](planning/foundation-readiness-plan.md) — foundation-first workstreams and the mandatory readiness gate before product feature development.
14. [Foundation Audit Work Log and Execution Control — 2026-12-31](planning/foundation-audit-worklog-2026-12-31.md) — current branch-scoped audit findings, evidence labels, consolidated work packages, sequencing, and closure criteria.
15. [Branch Implementation Audit and Documentation Reconciliation — 2027-01-01](planning/branch-implementation-audit-reconciliation-2027-01-01.md) — exact-HEAD source/CI evidence and reconciled WP-01, WP-02, WP-03, and WP-05 implementation statuses.
16. [WP-01 Database Referential Integrity and Data Lifecycle Design — 2026-12-31](planning/wp-01-database-referential-integrity-design-2026-12-31.md) — canonical bot-ID semantic map and migration design; source implementation and CI status are reconciled in the current branch audit, while migration-upgrade/preflight evidence remains open.
17. [Open Questions](planning/open-questions.md) — unresolved items and validation tasks.
18. [Implementation Work Log — 2026-12-26](planning/implementation-log-2026-12-26.md) — foundation implementation, dependency remediation, and verification evidence.
19. [Requirements Register](requirements/requirements-register.md) — central index of approved, testable requirements.
20. [Traceability Matrix](planning/traceability-matrix.md) — links product decisions, ADRs, specifications, requirements, and tests.
21. [Decision Log](planning/decision-log.md) — chronological product decision history.
22. [Project Status Report — 2026-11-27](planning/project-status-2026-11-27.md) — historical snapshot only; superseded as the current status by the 2026-12-29 Project Foundation Status.
23. [Real WhatsApp Trial Runbook](planning/real-whatsapp-trial-runbook.md) — controlled non-production pairing and behavior verification.
24. [Data Inventory and Retention Proposal](planning/data-inventory-and-retention-proposal.md) — field-level data purpose, sensitivity, access, deletion dependencies, and OWNER retention decisions.
25. [Foundation Security Threat Model](security/foundation-threat-model.md) — threat scenarios, trust boundaries, required controls, and verification evidence; draft pending review.


## Current branch audit records

- [WP-02 WhatsApp Transport and Runtime Lifecycle Audit — 2026-12-31](planning/wp-02-whatsapp-transport-runtime-lifecycle-audit-2026-12-31.md) — source implementation and exact-HEAD CI reconciliation; multi-process/live runtime evidence remains open.
- [WP-03 Worker, Queue, and Retention Audit — 2026-12-31](planning/wp-03-worker-queue-retention-audit-2026-12-31.md) — bounded retention implementation and exact-HEAD CI reconciliation; selected failure-path and deployment evidence remains open.
- [WP-05 AI Boundary and Security Engineering Review — 2027-01-01](security/wp-05-ai-boundary-security-engineering-review-2027-01-01.md) — implemented controls, exact-HEAD CI, and remaining security approval blockers.
- [DE-09 / DE-10 Feature Readiness Inventory — 2027-01-01](planning/de09-de10-feature-readiness-inventory-2027-01-01.md) — existing SHARED GRUP, BOT PRIVATE, and BOT GRUP source inventory, with OWNER/product contract gaps.

## Product specifications

- [BOT Private Specification](product/bot-private.md) — intended personal-use scope; feature details deferred.
- [BOT Private Feature Catalog](product/bot-private-feature-catalog.md) — proposals only; none are approved for implementation.

## Architecture and technology

1. [Architecture Overview](architecture/overview.md) — current platform architecture, including the public static website / WhatsApp backend boundary.
2. [Technology Stack Evaluation](architecture/technology-stack-evaluation.md) — researched stack recommendation and implementation validations.
3. [Foundation Engineering Baseline](architecture/foundation-engineering-baseline.md) — detailed G0 engineering proposals for module format, HTTP adapter, tests, runtime lifecycle, configuration, data model, queue, and security.
4. [Local Development Environment](architecture/local-development-environment.md) — observed Node.js, npm, and NestJS CLI versions on the OWNER's Windows machine.

## Architecture Decision Records

1. [ADR-001 — TypeScript and JavaScript](architecture/decisions/ADR-001-typescript-javascript.md) — approved primary language decision.
2. [ADR-002 — NestJS 12.x and Modular Monolith](architecture/decisions/ADR-002-nestjs-modular-monolith.md) — approved backend framework and architecture style.
3. [ADR-003 — Node.js 26 LTS](architecture/decisions/ADR-003-nodejs-26-lts.md) — approved runtime line.
4. [ADR-004 — Next.js 16 App Router and React 19](architecture/decisions/ADR-004-nextjs-16-react-frontend.md) — approved frontend foundation.
5. [ADR-005 — Neon PostgreSQL Provider](architecture/decisions/ADR-005-neon-postgresql-provider.md) — approved managed database provider.
6. [ADR-006 — Drizzle ORM and Drizzle Kit](architecture/decisions/ADR-006-drizzle-orm-postgresql.md) — approved ORM, migration tooling, and driver.
7. [ADR-007 — PostgreSQL 18 Baseline](architecture/decisions/ADR-007-postgresql-18-baseline.md) — approved database major-version baseline.
8. [ADR-008 — BullMQ PostgreSQL Queue](architecture/decisions/ADR-008-bullmq-postgresql-queue.md) — approved queue foundation and Neon connection requirements.
9. [ADR-009 — Hostless Hosting and Deployment](architecture/decisions/ADR-009-hostless-hosting-deployment.md) — approved hosting platform and deployment-only Docker boundary.
10. [ADR-010 — Alibaba Cloud Initial AI Provider](architecture/decisions/ADR-010-alibaba-ai-provider.md) — initial AI provider and provider-neutral adapter.
11. [ADR-011 — WhatsApp as the Product Operations Channel](architecture/decisions/ADR-011-whatsapp-operations-dashboard-only.md) — WhatsApp operations, public website boundary, and Hostless secret handling.
12. [ADR-012 — WhatsApp-Owned Message Content; No Internal Conversation Archive](architecture/decisions/ADR-012-whatsapp-owned-message-content.md) — no message-body or conversation-transcript persistence.
13. [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](architecture/decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md) — dedicated Master Bot sender and separate OWNER identity.
14. [ADR-014 — WhatsApp Business App + Cloud API Coexistence](architecture/decisions/ADR-014-whatsapp-business-app-cloud-api-coexistence.md) — historical direction; superseded by ADR-018.
15. [ADR-015 — Public Informational Website; No Website Backend](architecture/decisions/ADR-015-public-informational-website-static-only.md) — static public product website without application backend.
16. [ADR-016 — AI Reasoning and Tool Execution Only](architecture/decisions/ADR-016-ai-reasoning-and-tool-execution-only.md) — bounded input reasoning and authorized tool execution, not chatbot behavior.
17. [ADR-017 — WhatsApp Webhook Processing, Retry, and Idempotency](architecture/decisions/ADR-017-whatsapp-webhook-processing-and-idempotency.md) — historical Meta webhook proposal; superseded by ADR-018.
18. [ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline](architecture/decisions/ADR-018-baileys-linked-device-transport.md) — OWNER-confirmed Baileys transport and exact v7.2.4 baseline; implementation proceeds, with production obligations and technical readiness handled separately.
19. [ADR-019 — npm Workspaces Package Manager](architecture/decisions/ADR-019-npm-workspaces.md) — approved npm package manager and workspace baseline.
20. [ADR-020 — npm Scripts for Initial Build and Task Orchestration](architecture/decisions/ADR-020-npm-scripts-orchestration.md) — approved initial orchestration using npm scripts without Turborepo.
21. [ADR-021 — Repository Workspace Structure](architecture/decisions/ADR-021-repository-workspace-structure.md) — authoritative workspace members and package responsibilities.
22. [ADR-022 — OWNER Identity and Runtime Boundaries](architecture/decisions/ADR-022-foundation-bootstrap-runtime-boundaries.md) — deployment-configured OWNER/Master Bot identities, synchronous message processing, test isolation, and CI/CD split.
23. [ADR-023 — Initial HTTP Adapter and Engineering Quality Toolchain](architecture/decisions/ADR-023-initial-http-adapter-and-engineering-quality-toolchain.md) — OWNER-approved NestJS NodeAdapter, Vitest, ESLint/typescript-eslint, and Prettier baseline.
24. [ADR-024 — OWN BOT and Shared Capability Architecture](architecture/decisions/ADR-024-owned-bot-and-shared-capabilities.md) — independent USER-owned WhatsApp session and SHARED PRIVATE / SHARED GRUP capability model.
25. [ADR-025 — Inbound Message Acceptance Requires a Ready Runtime](architecture/decisions/ADR-025-inbound-ready-runtime-only.md) — final OWNER decision: downtime messages are invalid permanently; no inbound receipt persistence, queueing, replay, catch-up, or delayed replies.

26. [Master Bot Pairing Test](planning/master-bot-pairing-test.md) — local PowerShell procedure for QR Code and phone-number pairing-code verification.
27. [Master Bot Auth-State Migration and Persistence Verification — 2026-12-29](operations/master-bot-auth-state-migration-verification-2026-12-29.md) — test-identity migration, encrypted database persistence, legacy-directory cleanup, restart restoration, local checks, and CI evidence; real-account verification remains pending.

## OWN BOT implementation

- [OWN BOT Implementation Plan](planning/owned-bot-implementation-plan.md) — staged delivery plan from domain foundation through pairing, routing, and production readiness.
- [OWN BOT Implementation Work Log — 2026-12-26](planning/owned-bot-implementation-log-2026-12-26.md) — implemented domain contracts, tests, and remaining integration boundaries.

## Templates

- [Feature Specification](templates/feature-spec.md)
- [User Flow Specification](templates/user-flow.md)
- [Decision Record](templates/decision-record.md)
- [Architecture Decision Record](templates/architecture-decision-record.md)

## Source-of-truth rules

- Current approved product behavior is defined by the relevant product specification and approved decision register.
- Architecture decisions define technical choices and constraints; a proposed ADR is not an approved implementation contract.
- The Decision Log records historical rationale and does not independently redefine approved product decisions.
- Open Questions records unresolved matters. An item there is not an approved requirement.
- Architecture documents must trace back to approved product requirements and validated external constraints.
- The [Development Implementation Backlog](planning/development-implementation-backlog-2027-01-01.md) is the current engineering work reference for source gaps; it does not override approved product requirements or OWNER decisions.
- Historical readiness plans and dated work logs must be reconciled against the exact target branch/commit before their status claims are reused.
- Chat discussions are working inputs. Approved decisions must be reflected in this repository.
