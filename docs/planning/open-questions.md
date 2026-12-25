# Open Questions and Planning

**Status:** DRAFT — active discovery tracker  
**Last updated:** 2026-12-25  
**Detailed question catalogue:** [Question Bank](question-bank.md)  
**Discovery sequence:** [Discovery Roadmap](discovery-roadmap.md)

This file tracks unresolved topics and research dependencies. It does not decide product behavior on behalf of the OWNER. Use the Question Bank for the detailed questions; update this file as topics are resolved.

## Current next discovery item — foundation engineering

The project follows a **foundation-first** sequence. BOT Private, BOT Grup, and other product feature implementation are deferred until the Foundation Readiness Gate passes. Their detailed feature selection is not a blocker for foundation engineering.

See the [Pre-Implementation Blocker Register](pre-implementation-blocker-register.md) for the full audit and gate-by-gate unresolved items, the [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md), and the [Discovery Roadmap](discovery-roadmap.md).

- [x] Core technology decisions ADR-001 through ADR-013 are recorded, including the no-internal-message-archive boundary and the approved two-number Meta Cloud API connection model.
- [x] Hosting is Hostless; Docker is deployment/runtime-only and is not part of local development. See ADR-009.
- [x] Initial AI provider is Alibaba Cloud behind a mandatory provider-neutral adapter. See ADR-010.
- [x] Initial web application is dashboard-only; OWNER and USER operations take place through WhatsApp. See ADR-011.
- [x] No separate user-facing web authentication provider or third-party secrets manager is required for the initial release. Dashboard private-data visibility and secure runtime secret handling remain mandatory.
- [ ] Approve package manager and workspace structure.
- [ ] Finalize and test NestJS 12 ESM/module configuration, test runner, and HTTP adapter.
- [ ] Define Neon development/test branch strategy and separate access from production.
- [ ] Define foundational OWNER/USER identity, separate Master Bot sender and OWNER personal identity mapping, controlled OWNER bootstrap/recovery, ownership, tenant-isolation, and routing contracts.
- [ ] Set up and validate the OWNER-controlled Meta Business Portfolio/WABA, dedicated Master Bot number verification/registration, Cloud API permissions, access-token lifecycle, test-number path, and webhook setup.
- [ ] Select and validate exact Alibaba API/product surface, initial model, region, endpoint, SDK, and required capabilities for adapter testing.
- [ ] Define Hostless web/API/worker resource mapping, runtime configuration, deployment build, health checks, and non-production deployment.
- [ ] Define minimum dashboard viewer access and data-visibility policy before displaying private/account-specific data.
- [ ] Establish logging, error monitoring, health checks, alerts, backup/restore, secret rotation, and incident procedures.
- [ ] Establish unit, integration, contract, end-to-end, and CI verification for the foundation.
- [ ] Validate the Foundation Readiness Gate with repeatable evidence and obtain explicit OWNER acceptance before product feature implementation.

## Confirmed so far

- [x] BOT Private is intended for personal use by the USER who configures it. See PD-009.

## Product and user experience

**Status:** Deferred until the Foundation Readiness Gate passes. The open questions below are future product-discovery work, not blockers for foundation engineering.

- [ ] Define the product goal, target USER, success criteria, scope, and exclusions.
- [ ] Define USER account creation, verification, identity, recovery, and ownership.
- [ ] Define returning-user behavior and the remaining shared onboarding states.
- [ ] Define the complete BOT Private flow and feature set.
- [ ] Define the complete BOT Grup flow.
- [ ] Define virtual bot configuration and capabilities.
- [ ] Define bot lifecycle, access, limits, and deletion.

## WhatsApp integration and feasibility

**Status:** The official Meta WhatsApp Business Platform Cloud API and two-number model are approved under ADR-013. Foundation-level connection setup and one-to-one test webhook validation are current work; BOT Grup feasibility and detailed group behavior remain deferred product work.

- [x] Use one dedicated Master Bot WhatsApp Business Number as the shared Cloud API sender and a separate OWNER personal WhatsApp identity to contact and operate it. See PD-011 / ADR-013.
- [ ] Verify current group messaging support, availability, eligibility, limitations, and requirements using official Meta documentation.
- [ ] Define webhook verification, event handling, retries, and idempotency.
- [ ] Define secure OWNER identity bootstrap, validated sender-to-account mapping, phone-number change, and recovery procedures.
- [ ] Define how an inbound interaction is associated with the correct USER and virtual bot.
- [ ] Validate the approved shared Master Bot sender behavior and separate OWNER identity against Meta's documented Cloud API capabilities.
- [ ] Define how proactive notifications and reminders respect WhatsApp template and opt-in requirements.

## Data, privacy, and security

- [x] Do not persist inbound/outbound WhatsApp message bodies, complete webhook payloads, chat transcripts, or persistent conversational memory in Bot Cloud. See PD-008, PD-010, and ADR-012.
- [ ] List the minimum platform and operational metadata required for accounts, bot configuration, ownership, routing, event idempotency, and delivery status.
- [ ] Define transient message-content processing and a reliable webhook-to-runtime/retry handoff without persistent message-body storage.
- [ ] Define purpose, access boundaries, and retention/deletion rules for each retained metadata category.
- [ ] Define OWNER and USER access boundaries.
- [ ] Define tenant-isolation, abuse-prevention, and security requirements.

## Platform operations and commercial model

- [ ] Define USER and OWNER dashboard/operational views and controls, subject to the approved dashboard launch scope.
- [ ] Define monitoring, diagnostics, alerts, and failure handling.
- [ ] Define usage measurement, limits, plans, pricing, payments, and billing if in scope.
- [ ] Define service safeguards and account enforcement.

## Technical design and implementation readiness

**Current focus:** foundation requirements, integration boundaries, infrastructure security, and automated verification. Product feature acceptance criteria and MVP scope are handled after the foundation gate.

- [ ] Define functional and non-functional requirements.
- [ ] Validate package and framework compatibility for the approved stack.
- [ ] Design integration boundaries, routing, bot runtime, and data model.
- [x] No separate third-party secrets manager for the initial release; use Hostless environment variables / built-in Secrets for deployed workloads. See ADR-009 and ADR-011.
- [ ] Define secret rotation, least-privilege access, observability, backups, and recovery.
- [ ] Define test strategy, acceptance criteria, and release process.
- [ ] After the foundation gate, approve product MVP scope and explicit exclusions before feature implementation.

## Priority order

Review and approve the technology foundation first, as requested by the OWNER. Product details and the final architecture must still be validated against actual requirements and external provider constraints before implementation begins.
