# Open Questions and Planning

**Status:** DRAFT — active discovery tracker  
**Last updated:** 2026-12-25  
**Detailed question catalogue:** [Question Bank](question-bank.md)  
**Discovery sequence:** [Discovery Roadmap](discovery-roadmap.md)

This file tracks unresolved topics and research dependencies. It does not decide product behavior on behalf of the OWNER. Use the Question Bank for the detailed questions; update this file as topics are resolved.

## Current next discovery item — technology foundation

- [ ] Review the [Technology Stack Evaluation](../architecture/technology-stack-evaluation.md).
- [x] Primary language decision: TypeScript-first, with JavaScript supported. See ADR-001.
- [x] Runtime decision: Node.js 26 LTS for development, CI, and production. See ADR-003.
- [x] Backend framework and architecture style: NestJS 12.x + Modular Monolith. See ADR-002.
- [x] Frontend framework: Next.js 16 App Router + React 19.x. See ADR-004.
- [x] Initial web application scope: dashboard only; all OWNER and USER product operations are performed through WhatsApp. See ADR-011.
- [ ] Define dashboard pages, metrics, and OWNER/USER data visibility; do not expose private account data until access rules are defined.
- [x] Database hosting provider: Neon managed PostgreSQL. See ADR-005.
- [x] PostgreSQL major-version baseline: PostgreSQL 18.x approved. Existing Neon `bot-cloud` / `production` / `neondb` reports 18.7; Neon manages supported minor updates. See ADR-007.
- [x] ORM and migration tooling: Drizzle ORM 0.45.x + Drizzle Kit 0.31.x + node-postgres (`pg`) approved. See ADR-006.
- [ ] Before implementation, verify exact stable package patches, Neon pooled runtime connectivity, direct migration connectivity, transaction behavior, connection-pool lifecycle, and tenant-isolation queries against PostgreSQL 18.7.
- [x] Queue and background jobs decision: BullMQ 6.x + `@nestjs/bullmq` 12.x using the Neon PostgreSQL backend approved. See ADR-008.
- [ ] Before production, validate the BullMQ direct Neon connection, bounded pool and listener counts, connection headroom, throughput/latency, graceful shutdown, idempotent handlers, and transactional-outbox flow.
- [x] Initial AI provider: Alibaba Cloud, with a mandatory provider-neutral adapter and configurable provider/model settings. See ADR-010.
- [ ] Select exact Alibaba API/product, model, endpoint, region, capability set, AI integration library, and orchestration approach.
- [x] Application hosting/deployment: Hostless. Docker is deployment/runtime-only; no Docker or Docker Compose in local development. See ADR-009.
- [x] No separate user-facing web authentication provider for the initial release; product operations take place through WhatsApp. See ADR-011.
- [ ] Define WhatsApp sender-to-account identity mapping, phone-number changes, account recovery, authorization, and dashboard viewer access rules.
- [ ] Confirm the WhatsApp Business Account setup and Official Business Account (OBA) eligibility needed for Groups API.

## Confirmed so far

- [x] BOT Private is intended for personal use by the USER who configures it. See PD-009.

## Product and user experience

- [ ] Define the product goal, target USER, success criteria, scope, and exclusions.
- [ ] Define USER account creation, verification, identity, recovery, and ownership.
- [ ] Define returning-user behavior and the remaining shared onboarding states.
- [ ] Define the complete BOT Private flow and feature set.
- [ ] Define the complete BOT Grup flow.
- [ ] Define virtual bot configuration and capabilities.
- [ ] Define bot lifecycle, access, limits, and deletion.

## WhatsApp integration and feasibility

- [ ] Verify current group messaging support, availability, eligibility, limitations, and requirements using official Meta documentation.
- [ ] Define webhook verification, event handling, retries, and idempotency.
- [ ] Define how an inbound interaction is associated with the correct USER and virtual bot.
- [ ] Verify the intended shared-sender behavior against the selected provider's documented capabilities.
- [ ] Define how proactive notifications and reminders respect WhatsApp template and opt-in requirements.

## Data, privacy, and security

- [ ] List minimum persistent data required for accounts, bot configuration, ownership, routing, and operations.
- [ ] Define transient message and runtime-context handling.
- [ ] Decide whether an optional conversation-history feature is needed.
- [ ] Define retention and deletion rules for each data category.
- [ ] Define OWNER and USER access boundaries.
- [ ] Define tenant-isolation, abuse-prevention, and security requirements.

## Platform operations and commercial model

- [ ] Define USER and OWNER dashboard/operational views and controls, subject to the approved dashboard launch scope.
- [ ] Define monitoring, diagnostics, alerts, and failure handling.
- [ ] Define usage measurement, limits, plans, pricing, payments, and billing if in scope.
- [ ] Define service safeguards and account enforcement.

## Technical design and implementation readiness

- [ ] Define functional and non-functional requirements.
- [ ] Validate package and framework compatibility for the approved stack.
- [ ] Design integration boundaries, routing, bot runtime, and data model.
- [x] No separate third-party secrets manager for the initial release; use Hostless environment variables / built-in Secrets for deployed workloads. See ADR-009 and ADR-011.
- [ ] Define secret rotation, least-privilege access, observability, backups, and recovery.
- [ ] Define test strategy, acceptance criteria, and release process.
- [ ] Approve the MVP scope and explicit exclusions.

## Priority order

Review and approve the technology foundation first, as requested by the OWNER. Product details and the final architecture must still be validated against actual requirements and external provider constraints before implementation begins.
