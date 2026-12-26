# Decision and Requirement Traceability Matrix

**Status:** Updated for approved product decisions PD-001 through PD-020  
**Last updated:** 2026-12-25

This matrix ensures approved decisions are represented in the canonical specifications and that later requirements connect to tests and implementation.

## Approved product decision coverage

| Decision ID | Decision summary | Canonical record | Related specification / ADR | Remaining traceability work |
|---|---|---|---|---|
| PD-001 | WhatsApp is the product channel. | Product Decisions | Product Overview, Architecture Overview | Validate the selected Baileys linked-device integration and its policy/compliance gate. |
| PD-002 | Earlier model: OWNER's WhatsApp number was the shared sender. | Product Decisions / Decision Log | Historical decision; superseded by PD-011 | Retained for history only. |
| PD-003 | Virtual bots are Bot Cloud configurations, not separate WhatsApp accounts. | Product Decisions | Product Overview, Glossary | Define bot ownership, configuration, routing, and isolation after feature discovery. |
| PD-004 | Earlier model: OWNER's normal WhatsApp sender was the platform sender. | Product Decisions / Decision Log | Historical decision; superseded by PD-011 | Retained for history only. |
| PD-005 | Product roles are OWNER and USER only. | Product Decisions | Product Overview, Glossary | Define and test role permissions and ownership boundaries. |
| PD-006 | Initial USER onboarding prompt is fixed. | Product Decisions | Onboarding | Test exact first-time non-OWNER response. |
| PD-007 | Initial USER choices are BOT Private and BOT Grup. | Product Decisions | Onboarding | Define selection and follow-up behavior after Foundation Readiness Gate; validate BOT Grup feasibility separately. |
| PD-008 | Do not persist WhatsApp message bodies or full conversation transcripts. | Product Decisions | Architecture Overview, ADR-012 | Verify no message content leaks into database, queues, logs, traces, backups, or error reporting. |
| PD-009 | BOT Private is for personal use by the USER who configures it. | Product Decisions | BOT Private Specification, Glossary | Defer feature discovery until after Foundation Readiness Gate. |
| PD-010 | Bot Cloud is not an AI chatbot; no internal conversation archive or persistent conversational memory. | Product Decisions | Product Overview, Architecture Overview, ADR-012 | Test transient message handling and content-free operational records. |
| PD-011 | Dedicated Master Bot sender plus separate OWNER personal WhatsApp identity. | Product Decisions | Product Overview, Glossary, ADR-013 | Validate the Master Bot primary phone, linked-device setup, OWNER bootstrap, and sender-to-account mapping. |
| PD-012 | A recognized OWNER is routed into a dedicated OWNER path. | Product Decisions | Onboarding, ADR-013 / ADR-016 | Test OWNER recognition and isolation from USER onboarding; detailed OWNER commands remain TBD. |
| PD-013 | A non-OWNER becomes a USER through first valid interaction; no manual website signup. | Product Decisions | Onboarding | Test automatic account provisioning, duplicate delivery handling, and minimum USER record creation. |
| PD-014 | Earlier Meta webhook / BSUID identity mapping. | Product Decisions | Historical decision; superseded by PD-020 / ADR-018 | Retained for history only; validate Baileys JID/LID mapping under PD-020. |
| PD-015 | Earlier Meta Business App + Cloud API Coexistence direction. | Product Decisions | Historical decision; superseded by PD-020 / ADR-018 | Retained for history only. |
| PD-016 | AI only reasons about current input and selects/operates authorized tools. | Product Decisions | Product Overview, ADR-016, ADR-010 | Test structured tool selection, schema validation, authorization, idempotency, and no persistent prompt/response storage. |
| PD-017 | Public informational website only; no website backend or dashboard. | Product Decisions | Product Overview, ADR-015 | Test Next.js static export and Hostless static deployment; approve website content before public release. |
| PD-018 | Automated paid plans, subscriptions, payments, billing, usage charging, and in-platform monetization are excluded from the current scope; OWNER handles commercial arrangements manually/off-platform. | Product Decisions | Product Overview, Pre-Implementation Blocker Register | Verify no payment/billing/monetization modules or requirements are introduced without a separate OWNER-approved scope change. Manual arrangements do not imply a free product or free tier. |
| PD-019 | A sender without a saved locale selects ID/EN before role-specific onboarding; save and reuse the preference. | Product Decisions | Onboarding Specification (FLOW-001), Product Overview | Test the bilingual selector for new OWNER/USER identities, saved-locale reuse, role-specific routing after selection, and localized onboarding controls. Finalize EN copy and locale-change behavior separately. |
| PD-020 | Use Baileys linked-device transport with exact initial baseline @whiskeysockets/baileys@7.2.4; Baileys is unofficial and production is gated. | Product Decisions | ADR-018, ADR-013, Product Overview | Complete policy/compliance review and any required written authorization; test pairing, auth-state security, reconnect, JID/LID mapping, group behavior, idempotency, and Node.js 26/Hostless compatibility. |

## Architecture decision and technical validation coverage

| ADR | Topic | Status | Required evidence |
|---|---|---|---|
| ADR-013 | Separate Master Bot sender and OWNER identity | Approved — identity model retained; transport superseded | Secure OWNER bootstrap, JID/LID mapping, linked-device ownership, and session recovery tests. |
| ADR-014 | WhatsApp Business App + Cloud API Coexistence | Superseded by ADR-018 | Historical record only; no active implementation requirements. |
| ADR-015 | Static public informational website | Approved | Static export and Hostless Site deployment without website backend. |
| ADR-016 | AI reasoning and tool execution only | Approved | Structured reasoning/tool-selection contract, backend authorization, and provider substitution tests. |
| ADR-017 | Meta webhook processing and idempotency | Superseded by ADR-018 | Historical record only; retain applicable metadata-only/idempotency principles in Baileys event processing. |
| ADR-018 | Baileys linked-device transport and version baseline | Approved — policy/compliance and technical validation required | Resolve WhatsApp Business App policy gate; verify exact v7.2.4 installation, QR/pairing, encrypted auth state, reconnect, JID/LID mapping, idempotency, group behavior, and runtime compatibility. |
| ADR-019 | npm Workspaces package manager | Approved | Verify clean Windows installation with npm install/npm ci, a single root package-lock.json, workspace dependency resolution, workspace scripts, and deterministic CI installation. Exact workspace layout and dependency/build order remain open. |
| ADR-020 | npm scripts for initial build/task orchestration; no Turborepo initially | Approved | Verify root/workspace scripts expose the required build, test, lint, and type-check workflows; enforce explicit task order and propagate failures; confirm no dedicated orchestrator is required for the initial workspace graph. |

## Requirement-to-test traceability

No approved FR, NFR, DATA, SEC, or INT requirement records have been registered yet. Product decisions are approved, but they still need conversion into atomic, testable foundation and feature requirements.

When requirements are approved, add one row per requirement:

| Requirement ID | Source decision(s) | Canonical specification | Acceptance test ID(s) | Implementation reference | Status |
|---|---|---|---|---|---|
| TBD | TBD | TBD | TBD | TBD | DRAFT |

## Consistency review

Before approving a specification or implementation change, check:

- Does it preserve all related approved PD decisions?
- Does it use glossary terms consistently?
- Does every new requirement have a source and stable ID?
- Are alternate and failure paths covered?
- Are data and security implications documented?
- Are external API claims verified against current primary documentation?
- Are acceptance criteria linked to requirements?
- Are all affected documents updated together?
