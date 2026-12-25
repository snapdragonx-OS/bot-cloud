# Open Questions and Planning

**Status:** DRAFT — active discovery tracker  
**Last updated:** 2026-12-25  
**Detailed question catalogue:** [Question Bank](question-bank.md)  
**Discovery sequence:** [Discovery Roadmap](discovery-roadmap.md)

This file tracks unresolved topics and research dependencies. It does not decide product behavior on behalf of the OWNER. Use the Question Bank for the detailed questions; update this file as topics are resolved.

## Current next discovery item — foundation engineering

The project follows a **foundation-first** sequence. BOT Private, BOT Grup, and other product feature implementation are deferred until the Foundation Readiness Gate passes. Their detailed feature selection is not a blocker for foundation engineering.

See the [Pre-Implementation Blocker Register](pre-implementation-blocker-register.md) for the full audit and gate-by-gate unresolved items, the [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md), and the [Discovery Roadmap](discovery-roadmap.md).

- [x] Architecture decisions ADR-001 through ADR-016 are recorded, including the two-number Meta sender model, Coexistence direction, public static website, and AI reasoning/tool-only boundary. ADR-017 webhook handling remains a technical proposal requiring a spike.
- [x] Hosting is Hostless; Docker is deployment/runtime-only and is not part of local development. See ADR-009.
- [x] Initial AI provider is Alibaba Cloud behind a mandatory provider-neutral adapter. See ADR-010.
- [x] Public website is informational/static only, without backend, dashboard, login, or private data. OWNER and USER operations take place through WhatsApp. See ADR-015.
- [x] No website authentication provider or website backend is required for the public informational site; no separate third-party secrets manager is required initially. Backend runtime secret handling remains mandatory.
- [ ] Approve package manager and workspace structure.
- [ ] Finalize and test NestJS 12 ESM/module configuration, test runner, and HTTP adapter.
- [ ] Define Neon development/test branch strategy and separate access from production.
- [x] OWNER has a dedicated interaction path; new non-OWNER senders are automatically enrolled as USERs on first valid interaction; Meta official sender identity including BSUID is the canonical identity basis. See PD-012 through PD-014.
- [x] A sender without a saved locale selects ID or EN before the role-specific OWNER/USER flow; save and reuse the preference. See PD-019.
- [ ] Define secure one-time OWNER bootstrap, identity replacement/phone alias update, account recovery, USER state lifecycle, ownership, tenant isolation, and routing contracts.
- [ ] Set up and validate the OWNER-controlled Meta Business Portfolio/WABA and official Coexistence onboarding for the dedicated Master Bot number. Confirm the mandatory Solution Partner/Tech Provider requirement, Business App version 2.24.17+, Embedded Signup v4+ with session logging, webhook readiness, number verification/registration, Cloud API permissions, access-token lifecycle, app echo behavior, test path, and partner access/cost/exit terms.
- [ ] Select and validate exact Alibaba API/product surface, initial model, region, endpoint, SDK, and required capabilities for adapter testing.
- [ ] Define Hostless web/API/worker resource mapping, runtime configuration, deployment build, health checks, and non-production deployment.
- [x] Public website contains no dashboard, login, account data, or private/tenant-specific information; no website access policy or backend is required. See ADR-015.
- [ ] Establish logging, error monitoring, health checks, alerts, backup/restore, secret rotation, and incident procedures. Review the recommended GitHub Actions CI + Hostless CD split and Neon recovery plan (7-day PITR target if plan allows, daily encrypted external backup/30-day retention, monthly restore drill; proposed RPO 24h/RTO 4h) in the Pre-Implementation Blocker Register; OWNER approval remains pending.
- [ ] Establish unit, integration, contract, end-to-end, and CI verification for the foundation.
- [ ] Validate the Foundation Readiness Gate with repeatable evidence and obtain explicit OWNER acceptance before product feature implementation.

## Confirmed so far

- [x] BOT Private is intended for personal use by the USER who configures it. See PD-009.

## Product and user experience

**Status:** Deferred until the Foundation Readiness Gate passes. The open questions below are future product-discovery work, not blockers for foundation engineering.

- [ ] Define the product goal, target USER, success criteria, scope, and exclusions.
- [x] Initial USER enrollment is automatic on first valid non-OWNER interaction with the Master Bot; no separate website signup is needed. See PD-013.
- [x] Language selection (ID/EN) is the first user-facing step before the role-specific OWNER or USER flow when no locale is saved. See PD-019.
- [ ] Define post-enrollment account lifecycle, suspension/blocking, identity replacement, recovery, deletion, and ownership rules.
- [ ] Define remaining returning-user behavior and shared onboarding states beyond reuse of the saved locale.
- [ ] Define whether and how users can change their saved locale; finalize English onboarding copy and localized descriptions.
- [ ] Define the complete BOT Private flow and feature set.
- [ ] Define the complete BOT Grup flow.
- [ ] Define virtual bot configuration and capabilities.
- [ ] Define bot lifecycle, access, limits, and deletion.

## WhatsApp integration and feasibility

**Status:** Official Meta Cloud API with the two-number model is approved (ADR-013). The OWNER has also approved Coexistence for using the Master Bot through WhatsApp Business mobile app (ADR-014), subject to Meta eligibility validation. Coexistence conflicts with Groups API eligibility for WhatsApp Business app phone numbers; BOT Grup remains deferred and requires a separately approved alternative if Groups API is needed.

- [x] Use one dedicated Master Bot WhatsApp Business Number as the shared sender and a separate OWNER personal WhatsApp identity to contact and operate it. See PD-011 / ADR-013.
- [x] Use Meta's official Business App + Cloud API Coexistence onboarding direction for the Master Bot number, subject to eligibility and limitations. See PD-015 / ADR-014.
- [x] Use official Meta sender identity fields including BSUID where available; phone fields are optional aliases. See PD-014.
- [x] Route recognized OWNER senders to the dedicated OWNER path and automatically enroll new non-OWNER senders as USERs. See PD-012 / PD-013.
- [x] Meta currently documents Groups API as unavailable for WhatsApp Business app phone numbers. The approved Master Bot Coexistence direction therefore conflicts with Groups API; BOT Grup needs a separately approved alternative if it requires that API.
- [x] Proposed webhook verification, retry, deduplication, and idempotency design is documented in ADR-017. Technical spike and evidence remain required; the synchronous metadata-only approach is not yet accepted as production-ready.
- [ ] Define secure OWNER identity bootstrap, account recovery, identity replacement/phone alias updates, and removal/revocation procedures.
- [ ] Complete the technical mapping of a validated Meta sender identity to its OWNER/USER account, virtual bot configuration, ownership scope, and tenant-isolation rules.
- [ ] Validate the selected Coexistence onboarding, 1:1 app/API synchronization, app-echo webhook events, documented 20 mps throughput, and official BSUID identity fields against actual Meta test assets.
- [ ] Define how proactive notifications and reminders respect WhatsApp template and opt-in requirements.

## Data, privacy, and security

- [x] Do not persist inbound/outbound WhatsApp message bodies, complete webhook payloads, chat transcripts, or persistent conversational memory in Bot Cloud. See PD-008, PD-010, and ADR-012.
- [ ] List the minimum platform and operational metadata required for accounts, bot configuration, ownership, routing, event idempotency, and delivery status.
- [x] A proposed synchronous webhook processing and metadata-only idempotency design is documented in ADR-017; the technical spike must validate it before acceptance. No message-body persistence is permitted.
- [ ] Define purpose, access boundaries, and retention/deletion rules for each retained metadata category.
- [ ] Define OWNER and USER access boundaries.
- [ ] Define tenant-isolation, abuse-prevention, and security requirements.

## Platform operations and commercial scope

- [x] No dashboard or website operations are in scope; the public website is informational only. See ADR-015.
- [ ] Define the exact OWNER WhatsApp commands/menu and product-operational permissions; the detailed OWNER path is not yet specified.
- [ ] Define monitoring, diagnostics, alerts, and failure handling.
- [x] Automated paid plans, subscriptions, payment gateway, billing, usage charging, and in-platform monetization are outside current implementation scope. The OWNER handles commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish that Bot Cloud is free or set pricing/free tier. See PD-018.
- [ ] Define service safeguards and account enforcement.

## Technical design and implementation readiness

**Current focus:** foundation requirements, integration boundaries, infrastructure security, and automated verification. Product feature acceptance criteria and MVP scope are handled after the foundation gate.

- [ ] Define atomic, testable foundation functional and non-functional requirements with acceptance criteria.
- [ ] Validate package and framework compatibility for the approved stack.
- [ ] Complete integration boundaries, OWNER/USER routing, bounded AI reasoning/tool registry, and minimum data model.
- [x] No separate third-party secrets manager for the initial release; use Hostless environment variables / built-in Secrets for deployed workloads. See ADR-009 and ADR-011.
- [ ] Define secret rotation, least-privilege access, observability, backups, and recovery.
- [ ] Define test strategy, acceptance criteria, CI/CD responsibility, release process, and recovery runbooks.
- [ ] After the foundation gate, approve product MVP scope and explicit exclusions before feature implementation.

## Priority order

Review and approve the technology foundation first, as requested by the OWNER. Product details and the final architecture must still be validated against actual requirements and external provider constraints before implementation begins.
