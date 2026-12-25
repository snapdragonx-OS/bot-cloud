# Documentation Index

This directory contains the maintained product, planning, requirements, architecture, and specification records for Bot Cloud.

## Start here

1. [Documentation Guide](DOCUMENTATION_GUIDE.md) — rules for writing, reviewing, approving, and maintaining project documentation.
2. [Discovery Roadmap](planning/discovery-roadmap.md) — the order in which product and technical decisions will be designed.
3. [Question Bank](planning/question-bank.md) — the question catalogue used during discovery.
4. [Product Overview](product/overview.md) — current high-level product direction.
5. [Product Decisions](product/decisions.md) — current register of approved decisions.
6. [Product Glossary](product/glossary.md) — canonical terms and definitions.
7. [BOT Private Specification](product/bot-private.md) — initial personal-use definition and unresolved design scope.
8. [BOT Private Feature Catalog](product/bot-private-feature-catalog.md) — proposed features for OWNER review.
9. [Product Onboarding](product/onboarding.md) — current initial entry experience.
10. [Requirements Register](requirements/requirements-register.md) — central index of approved requirements.
11. [Traceability Matrix](planning/traceability-matrix.md) — links decisions, specifications, requirements, and tests.
12. [Decision Log](planning/decision-log.md) — chronological decision history.
13. [Open Questions](planning/open-questions.md) — unresolved items and validation tasks.
14. [Pre-Implementation Blocker Register](planning/pre-implementation-blocker-register.md) — audited unresolved decisions, technical validations, and readiness evidence across bootstrap, integration, and release gates.
15. [Foundation Engineering and Readiness Plan](planning/foundation-readiness-plan.md) — foundation-first workstreams and the proposed readiness gate before product feature development.
16. [Architecture Overview](architecture/overview.md) — current architectural framing.
31. [Technology Stack Evaluation](architecture/technology-stack-evaluation.md) — researched stack recommendation for OWNER review.
17. [ADR-001 — TypeScript and JavaScript](architecture/decisions/ADR-001-typescript-javascript.md) — approved primary language decision.
18. [ADR-002 — NestJS 12.x and Modular Monolith](architecture/decisions/ADR-002-nestjs-modular-monolith.md) — approved backend framework and architecture style.
19. [ADR-003 — Node.js 26 LTS](architecture/decisions/ADR-003-nodejs-26-lts.md) — approved runtime line.
20. [ADR-004 — Next.js 16 App Router and React 19](architecture/decisions/ADR-004-nextjs-16-react-frontend.md) — approved web frontend foundation.
21. [ADR-005 — Neon PostgreSQL Provider](architecture/decisions/ADR-005-neon-postgresql-provider.md) — approved managed database provider.
22. [ADR-006 — Drizzle ORM and Drizzle Kit](architecture/decisions/ADR-006-drizzle-orm-postgresql.md) — approved ORM, migration tooling, and PostgreSQL driver.
23. [ADR-007 — PostgreSQL 18 Baseline](architecture/decisions/ADR-007-postgresql-18-baseline.md) — approved database major-version baseline.
24. [ADR-008 — BullMQ PostgreSQL Queue](architecture/decisions/ADR-008-bullmq-postgresql-queue.md) — approved BullMQ queue backend and Neon PostgreSQL connection requirements.
25. [ADR-009 — Hostless Hosting and Deployment](architecture/decisions/ADR-009-hostless-hosting-deployment.md) — approved application hosting platform and deployment-only Docker boundary.
26. [ADR-010 — Alibaba Cloud Initial AI Provider](architecture/decisions/ADR-010-alibaba-ai-provider.md) — approved initial AI provider and mandatory vendor abstraction.
27. [ADR-011 — WhatsApp Operations and Dashboard-Only Web](architecture/decisions/ADR-011-whatsapp-operations-dashboard-only.md) — approved WhatsApp-only operations and dashboard-only initial web scope.
28. [ADR-012 — WhatsApp-Owned Message Content; No Internal Conversation Archive](architecture/decisions/ADR-012-whatsapp-owned-message-content.md) — approved prohibition on internal message-body and conversation-transcript persistence.
29. [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](architecture/decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md) — approved dedicated Master Bot Cloud API sender and separate OWNER personal WhatsApp identity.
30. [Local Development Environment](architecture/local-development-environment.md) — observed Node.js, npm, and NestJS CLI versions on the OWNER's Windows machine.

## Templates

- [Feature Specification](templates/feature-spec.md)
- [User Flow Specification](templates/user-flow.md)
- [Decision Record](templates/decision-record.md)
- [Architecture Decision Record](templates/architecture-decision-record.md)

## Source-of-truth rules

- Current approved product behavior is defined by the relevant product specification and the approved decision register.
- The Decision Log records the history and rationale of decisions; it is not a second, independently numbered decision register.
- Open Questions records unresolved matters. An item there is not an approved requirement.
- Architecture documents must trace back to approved product requirements and validated external constraints.
- Chat is a working discussion channel. Approved decisions must be reflected in this repository.
