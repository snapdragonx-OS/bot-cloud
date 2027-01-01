> **STATUS RECONCILIATION — 2027-01-01:** This register is for genuinely unresolved OWNER/product decisions and external verification questions only. Do not repeat questions already answered in approved PD/OD/ADR records, and do not list implemented source work as an open implementation task. For current implementation gaps and separate verification gates, use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md). The approved initial onboarding/menu flow and foundational OWN BOT lifecycle are implemented; only the explicitly documented unspecified flows and evidence gates remain open.

# Open Questions and Planning

**Status:** ACTIVE — foundation decisions recorded; engineering validation and deferred product discovery remain  
**Last updated:** 2026-12-26  
**Detailed question catalogue:** [Question Bank](question-bank.md)  
**Discovery sequence:** [Discovery Roadmap](discovery-roadmap.md)

This file tracks unresolved topics and research dependencies. It does not decide product behavior on behalf of the OWNER. Use the Question Bank for the detailed questions; update this file as topics are resolved.

## Current next discovery item — foundation engineering

The project follows a **foundation-first** sequence. BOT Private, BOT Grup, and other product feature implementation are deferred until the Foundation Readiness Gate passes. Their detailed feature selection is not a blocker for foundation engineering.

See the [Pre-Implementation Blocker Register](pre-implementation-blocker-register.md) for the full audit and gate-by-gate unresolved items, the [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md), and the [Discovery Roadmap](discovery-roadmap.md).

- [x] Architecture decisions ADR-001 through ADR-023 are recorded, including the two-number sender model, Baileys linked-device transport, public static website, AI reasoning/tool-only boundary, npm Workspaces package-manager decision, and initial npm-script orchestration decision. ADR-014 and ADR-017 are historical Meta integration records superseded by ADR-018.
- [x] Hosting is Hostless; Docker is deployment/runtime-only and is not part of local development. See ADR-009.
- [x] Initial AI provider is Alibaba Cloud behind a mandatory provider-neutral adapter. See ADR-010.
- [x] Public website is informational/static only, without backend, dashboard, login, or private data. OWNER and USER operations take place through WhatsApp. See ADR-015.
- [x] No website authentication provider or website backend is required for the public informational site; no separate third-party secrets manager is required initially. Backend runtime secret handling remains mandatory.
- [x] Select npm Workspaces as the official package manager/workspace baseline. See ADR-019.
- [x] Use npm scripts without Turborepo as the initial build/task orchestration approach. See ADR-020.
- [x] Define exact workspace members and package responsibilities in ADR-021. Implement and verify dependency direction, build order, and root/workspace scripts.
- [x] Select NestJS NodeAdapter and Vitest + ESLint/typescript-eslint + Prettier as the initial adapter and quality toolchain (ADR-023). [x] Establish repeatable GitHub Actions CI commands; the 2026-12-28 run passed 121 tests, including six PostgreSQL integration tests. [ ] Validate the NestJS NodeAdapter compatibility spike and complete remaining security/load/recovery test evidence.
- [ ] Define Neon development/test branch strategy and separate access from production.
- [x] OWNER has a dedicated interaction path; new non-OWNER senders are automatically enrolled as USERs on first valid interaction; Baileys JID/LID identity mapping is the selected provider-identity basis. See PD-012, PD-013, and PD-020.
- [x] A sender without a saved locale selects ID or EN before the role-specific OWNER/USER flow; save and reuse the preference. See PD-019.
- [x] OWNER identity source selected: `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` deployment variables; changing a number requires redeployment (ADR-022). [ ] Implement and test OWNER/USER identity mapping, phone alias handling, USER lifecycle, ownership, tenant isolation, and routing contracts.
- [x] Implement encrypted database-backed auth-state persistence for Master Bot and OWN BOT; migrate legacy Master Bot multi-file state and remove plaintext files only after successful verification. Fixture tests cover migration, cleanup, fail-closed handling, and concurrent writes.
- [ ] Complete OWNER-authorized live Baileys integration verification: primary-device ownership, pairing, JID/LID fixtures/identity behavior, multi-process socket contention, reconnect/recovery, group behavior, and Node.js 26/Hostless runtime compatibility. Source transport, pairing, encrypted auth-state, reconnect, READY barriers, and lease paths are already implemented; do not re-implement them.
- [ ] Select and validate exact Alibaba API/product surface, initial model, region, endpoint, SDK, and required capabilities for adapter testing.
- [ ] Define Hostless web/API/worker resource mapping, runtime configuration, deployment build, health checks, and non-production deployment.
- [x] Public website contains no dashboard, login, account data, or private/tenant-specific information; no website access policy or backend is required. See ADR-015.
- [x] Safe error formatting and structured security-event construction/emission are implemented in API/Worker source and pass configured CI. [ ] Verify Hostless configuration, log availability/retention, alerts, secret rotation, and incident procedures in the authorized environment. [x] CI/CD responsibility selected: GitHub Actions CI + Hostless CD (ADR-022). [x] Backup/PITR is explicitly not authorized for the current phase under OD-009; fresh-database bootstrap with accepted permanent loss is the approved recovery model, not an open backup-policy blocker.
- [x] Establish baseline CI verification for clean install, shared-package build, type-check, unit/integration tests, lint, formatting, and application build. [ ] Complete contract/provider-event, negative security, load/recovery, and authorized end-to-end verification for the foundation.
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

**Status:** The two-number identity model remains approved (ADR-013). The selected transport is Baileys linked-device connection with the Master Bot WhatsApp Business app on the OWNER-controlled primary phone (PD-020 / ADR-018). Baileys is the OWNER-selected transport; continue implementation and technical validation without reopening provider selection. BOT Grup remains deferred pending group capability tests.

- [x] Use one dedicated Master Bot WhatsApp Business Number as the shared sender and a separate OWNER personal WhatsApp identity to contact and operate it. See PD-011 / ADR-013.
- [x] Use the WhatsApp Business app as the Master Bot primary device and Baileys as the Bot Cloud linked-device transport. See PD-020 / ADR-018.
- [x] Use Baileys JID/LID identity forms and validated identity aliases; a phone number is not the sole identity key. See PD-020 / ADR-018. Earlier Meta BSUID direction is superseded.
- [x] Route recognized OWNER senders to the dedicated OWNER path and automatically enroll new non-OWNER senders as USERs. See PD-012 / PD-013.
- [x] The prior Coexistence/Groups API restriction is no longer the selected integration basis. BOT Grup still requires direct validation of group receive/send behavior and required Baileys events before approval.
- [x] Baileys transport is recorded in ADR-018; ready-only inbound acceptance and stale-event rejection are finally decided in ADR-025. [ ] Implement and verify the readiness/freshness gate, history-sync rejection, reconnect behavior, and no-replay guarantee.
- [x] OWNER and Master Bot deployment-number configuration and OWNER-only recovery authorization are settled in ADR-022. [ ] Implement and test identity mapping, phone alias updates, and relevant revocation procedures.
- [ ] Complete the technical mapping of validated Baileys JID/LID identities to OWNER/USER accounts, virtual bot configuration, ownership scope, and tenant-isolation rules.
- [ ] Validate QR/pairing, encrypted auth-state persistence, restart/reconnect/revocation, single active socket ownership, JID/LID mapping, and interactive UI behavior using the dedicated test WhatsApp Business account/number approved by OWNER (ADR-022).
- [ ] Define how proactive notifications and reminders respect WhatsApp Business App terms, user expectations/consent, and applicable anti-spam restrictions. Do not assume Cloud API message templates apply to the Baileys transport.

## Data, privacy, and security

- [x] Do not persist inbound/outbound WhatsApp message bodies, complete provider event objects, chat transcripts, or persistent conversational memory in Bot Cloud. See PD-008, PD-010, and ADR-012.
- [x] Core platform/operational metadata inventory is recorded in [Data Inventory and Retention Proposal](data-inventory-and-retention-proposal.md), and canonical identity/session/receipt persistence is implemented. [ ] Reconcile any newly introduced metadata only when a source change is proposed; inbound message IDs/receipts remain excluded by ADR-025.
- [x] Ready-only inbound acceptance and freshness barriers are implemented in source and pass configured CI (ADR-025). Messages received during downtime/disconnection are invalid and are never queued, stored as receipts, replayed, or answered later. [ ] Complete OWNER-authorized live Baileys reconnect/history-sync verification.
- [x] OWNER-approved operational retention durations are recorded in OD-022 and outbound receipt behavior in OD-024; source cleanup and receipt minimization are implemented and CI-verified. [ ] Complete any remaining category-specific access/retention reconciliation and Hostless operational evidence.
- [ ] Define OWNER and USER access boundaries.
- [x] Core ownership and tenant-scoped OWN BOT paths and strict tool schemas are implemented. [ ] Complete the broader repository-wide tenant-isolation matrix and remaining abuse/security verification tracked in DE-02/DE-03 and WP-05; do not treat this as an instruction to repeat existing scoped implementation.

## Platform operations and commercial scope

- [x] No dashboard or website operations are in scope; the public website is informational only. See ADR-015.
- [ ] Define the exact OWNER WhatsApp commands/menu and product-operational permissions; the detailed OWNER path is not yet specified.
- [ ] Define monitoring, diagnostics, alerts, and failure handling.
- [x] Automated paid plans, subscriptions, payment gateway, billing, usage charging, and in-platform monetization are outside current implementation scope. The OWNER handles commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish that Bot Cloud is free or set pricing/free tier. See PD-018.
- [ ] Define service safeguards and account enforcement.

## Technical design and implementation readiness

**Current focus:** foundation requirements, integration boundaries, infrastructure security, and automated verification. Product feature acceptance criteria and MVP scope are handled after the foundation gate.

- [ ] Define atomic, testable foundation functional and non-functional requirements with acceptance criteria.
- [x] Approved workspace/package structure, npm scripts, Node.js 26, NestJS, database, and CI quality toolchain are implemented and pass configured CI at the reference HEAD. [ ] Keep only untested runtime/hosting compatibility evidence open.
- [ ] Complete integration boundaries, OWNER/USER routing, bounded AI reasoning/tool registry, and minimum data model.
- [x] No separate third-party secrets manager for the initial release; use Hostless environment variables / built-in Secrets for deployed workloads. See ADR-009 and ADR-011.
- [ ] Define secret rotation, least-privilege access, observability, backups, and recovery.
- [ ] Define test strategy, acceptance criteria, CI/CD responsibility, release process, and recovery runbooks.
- [ ] After the foundation gate, approve product MVP scope and explicit exclusions before feature implementation.

## Priority order

Review and approve the technology foundation first, as requested by the OWNER. Product details and the final architecture must still be validated against actual requirements and external provider constraints before implementation begins.


## 8. Resolved foundation decisions and remaining gates

Resolved by OWNER on 2026-12-26 and recorded in ADR-022: deployment variables `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` define the OWNER and Master Bot identities; only the configured OWNER number may authorize recovery; synchronous in-memory message processing; metadata-only BullMQ jobs; dedicated WhatsApp test account; GitHub Actions CI and Hostless CD. The final OWNER decision in ADR-025 (2026-12-29) additionally requires ready-only inbound acceptance: downtime messages are invalid permanently, with no inbound receipts, queueing, replay, catch-up, or delayed replies. Retention decisions remain open only for other approved metadata categories; inbound receipt retention is not applicable. Database backup/PITR is explicitly not authorized for the current phase under OD-009. The accepted recovery model is fresh-database bootstrap with permanent loss of previous database contents and user re-registration/reconnection; do not re-open backup/PITR as a blocker.

The repository layout is fixed by ADR-021. Do not ask the OWNER to reselect workspace members or package responsibilities.


## 9. OWNER confirmations required for foundation engineering

The following are technical choices, not product-scope changes. Recommendations and trade-offs are documented in [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md).

**Resolved — G0-10 OWNER identity and recovery:** `OWNER_WHATSAPP_NUMBER` is the authoritative OWNER identity. `MASTER_BOT_WHATSAPP_NUMBER` configures the Master Bot sender. Only the configured OWNER number may authorize recovery; changing the number requires updating deployment variables and redeploying. No separate recovery portal, passkey, recovery code, or out-of-band proof process is required.

**Still open:**
1. **G0-14 — Metadata retention:** OD-022 has approved the operational retention schedule and OD-024 has approved bounded outbound receipt retention. Source implementation and configured CI are recorded in the current backlog. Only remaining category-specific reconciliation and Hostless operational evidence are open.
2. **G0-15 — Synchronous processing risk:** no acceptance is requested until crash/reconnect/outbound-ambiguity tests produce evidence. The OWNER must then review any residual risk, including possible loss of an in-flight message after process crash and ambiguous outbound delivery.

NestJS NodeAdapter and the Vitest/ESLint/Prettier toolchain are approved and implemented under ADR-023; configured CI passes the current type-check/test/lint/format/build workflow. Any remaining adapter/runtime compatibility evidence is a separate verification gate. ESM + NodeNext is implemented in the server workspaces; do not treat the original recommendation as a pending implementation choice. No workspace-layout decision is being reopened.
