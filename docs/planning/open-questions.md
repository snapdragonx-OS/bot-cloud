# Open Questions and Planning

**Status:** DRAFT — active discovery tracker  
**Last updated:** 2026-12-25  
**Detailed question catalogue:** [Question Bank](question-bank.md)  
**Discovery sequence:** [Discovery Roadmap](discovery-roadmap.md)

This file tracks unresolved topics and research dependencies. It does not decide product behavior on behalf of the OWNER. Use the Question Bank for the detailed questions; update this file as topics are resolved.

## Current next discovery item — technology foundation

- [ ] Review the [Technology Stack Evaluation](../architecture/technology-stack-evaluation.md).
- [x] Primary language decision: TypeScript-first, with JavaScript supported. See ADR-001.
- [ ] Select and approve the server runtime and LTS release (Node.js 26 Active LTS is the current leading candidate).
- [ ] Decide whether NestJS is the backend framework and whether to use the modular-monolith approach.
- [ ] Decide whether Next.js is the dashboard framework and whether the dashboard is in the initial product scope.
- [ ] Decide PostgreSQL major version and ORM.
- [ ] Decide background job and queue technology.
- [ ] Decide AI provider abstraction and initial orchestration approach.
- [ ] Decide the preferred infrastructure operating model: managed cloud services or self-managed containers/VPS.
- [ ] Determine the authentication approach after the account and login experience is defined.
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

- [ ] Decide whether a web dashboard is required.
- [ ] Define USER and OWNER operational views and controls.
- [ ] Define monitoring, diagnostics, alerts, and failure handling.
- [ ] Define usage measurement, limits, plans, pricing, payments, and billing if in scope.
- [ ] Define service safeguards and account enforcement.

## Technical design and implementation readiness

- [ ] Define functional and non-functional requirements.
- [ ] Validate package and framework compatibility for the approved stack.
- [ ] Design integration boundaries, routing, bot runtime, and data model.
- [ ] Design secrets management, observability, backups, and recovery.
- [ ] Define test strategy, acceptance criteria, and release process.
- [ ] Approve the MVP scope and explicit exclusions.

## Priority order

Review and approve the technology foundation first, as requested by the OWNER. Product details and the final architecture must still be validated against actual requirements and external provider constraints before implementation begins.
