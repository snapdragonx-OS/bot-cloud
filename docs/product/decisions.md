> **IMPLEMENTATION STATUS NOTE — 2027-01-01:** This register records product policy only. For code status, do not use its older “Not yet decided” implementation-adjacent wording as a work list. OWN BOT identity/lifecycle source implementation and the approved initial onboarding/menu flow are present. Consult the [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md) for implementation gaps. This note does not change any PD decision.

# Product Decisions

**Register role:** Current list of approved product decisions  
**Approval authority:** OWNER  
**Last updated:** 2027-01-01 (implementation-status note)  
**History:** [Decision Log](../planning/decision-log.md)

This document lists product decisions that have been explicitly established so far. Anything not listed as approved must not be treated as a final decision. The PD identifiers here are canonical and must be reused in the Decision Log and related documents.

## Approved decisions

| ID | Decision | Status |
|---|---|---|
| PD-001 | The product targets WhatsApp. | Approved |
| PD-002 | The earlier model used the OWNER's WhatsApp number as the shared sender identity. | Superseded by PD-011 |
| PD-003 | BOT PRIVATE and BOT GRUP are platform-operated bot experiences using the Master Bot sender; OWN BOT is the separately connected USER-owned number model defined by PD-021. | Approved — clarified by PD-021 |
| PD-004 | The earlier model kept the OWNER's normal WhatsApp sender identity as the platform sender. | Superseded by PD-011 |
| PD-005 | The product has only two roles: OWNER and USER. | Approved |
| PD-006 | The initial onboarding response for the ID locale is the exact string: "Hi, mau di mulai dimana ?" | Approved |
| PD-007 | The initial USER onboarding offers BOT PRIVATE, BOT GRUP, and OWN BOT. BOT PRIVATE and BOT GRUP use the platform Master Bot number; OWN BOT uses the USER's connected number. | Approved |
| PD-008 | Do not persist inbound/outbound WhatsApp message bodies or full conversation transcripts in Bot Cloud's internal database; handle message content transiently only as needed. | Approved |
| PD-009 | BOT Private is intended for personal use by the USER who configures it; its feature set and detailed interaction flow will be designed separately. | Approved as initial product definition |
| PD-010 | Bot Cloud is not an AI chatbot product and must not be designed around accumulating chat transcripts or persistent conversational memory. WhatsApp remains the user's messaging surface; Bot Cloud retains only justified platform and operational metadata. | Approved |
| PD-011 | Use two separate WhatsApp numbers: a dedicated Master Bot WhatsApp Business number used as the shared platform sender, and the OWNER's separate personal WhatsApp number/account as the OWNER identity used to contact and operate the Master Bot. The Master Bot app is the primary device; the linked-device transport is defined by PD-020 / ADR-018. | Approved |
| PD-012 | When the sender is recognized as the OWNER, route the interaction to a dedicated OWNER path instead of the normal USER onboarding path. | Approved |
| PD-013 | A person becomes a USER simply by interacting with the Master Bot through WhatsApp. No separate website registration or manual signup step is required for initial account enrollment. | Approved |
| PD-014 | Earlier identity rule based on Meta webhook fields and BSUID. | Superseded by PD-020 |
| PD-015 | Earlier direction to connect the WhatsApp Business mobile app and Meta Cloud API through official Coexistence. | Superseded by PD-020 |
| PD-016 | AI is used only to reason about current user input and select/operate authorized platform tools. It is not a free-form chatbot and has no persistent conversation memory. | Approved |
| PD-017 | The website is a normal public informational/product website. It is not a dashboard and does not require its own backend, database, authentication, or user-account functions. | Approved |
| PD-018 | Paid plans, subscriptions, payment gateway, automated billing, quotas/usage charging, and in-platform monetization are excluded from the current implementation scope. The OWNER will handle any commercial discussion, agreements, and payment manually/off-platform, including face-to-face with users. This does not establish that Bot Cloud is free or set any pricing/free tier. | Approved — current scope boundary |
| PD-019 | A sender without a saved locale must choose Bahasa Indonesia (ID) or English (EN) before entering the role-specific OWNER or USER interaction flow. Save the preference and use it for subsequent Bot Cloud interactions. | Approved |
| PD-020 | Use Baileys as the primary WhatsApp linked-device transport. Keep the Master Bot WhatsApp Business app on an OWNER-controlled primary phone, link the Bot Cloud runtime as a companion device, and pin @whiskeysockets/baileys@7.2.4 as the initial implementation baseline. Baileys is unofficial; implementation proceeds and transport selection is closed. Production use remains subject to applicable platform terms, legal obligations, and security/technical readiness. | Approved — OWNER-confirmed; implementation proceeds |
| PD-021 | Bot Cloud offers BOT PRIVATE, BOT GRUP, and OWN BOT. BOT PRIVATE/GRUP continue to use the platform Master Bot number. OWN BOT uses one WhatsApp number owned by each USER, connected through a separate authorized linked-device session; the logical OWN BOT session persists through temporary transport interruptions and server restarts; REVOKED is the only terminal lifecycle action. Its shared capability architecture supports SHARED PRIVATE and SHARED GRUP, with SHARED GRUP enabled initially and SHARED PRIVATE modeled but disabled until separately approved. | Approved — product direction; lifecycle governed by OD-019 through OD-021 |

## Constraints and interpretation

- The Master Bot number is a dedicated platform-wide WhatsApp Business app account on an OWNER-controlled primary phone. Bot Cloud connects to it as a linked device using Baileys under ADR-018; Meta Cloud API and Coexistence are not the selected transport.
- The OWNER's personal WhatsApp identity is separate from the Master Bot number. It is used by the OWNER to contact and operate the Master Bot; it is not the platform's outbound sender.
- BOT PRIVATE and BOT GRUP outbound messages are sent from the Master Bot number, not the OWNER's personal number. OWN BOT outbound messages use the connected USER-owned number (PD-021).
- BOT PRIVATE and BOT GRUP are platform-operated bot experiences that use the dedicated Master Bot sender. OWN BOT is the explicit exception: it uses a USER-owned WhatsApp number connected through its own linked-device session (PD-021).
- Use the provider identities emitted by Baileys, including JID and LID forms where available. Preserve exact values and their type/scope, and link validated aliases to OWNER/USER records. A phone number may be stored as an optional alias but must not be the only canonical identity key. See PD-020 / ADR-018.
- A validated first interaction creates a USER account/identity automatically. Before entering the role-specific experience, a sender without a saved locale must choose ID or EN; the preference is saved and used in later interactions. After locale selection, a USER receives the approved first-contact prompt and options, while a recognized OWNER is routed to the dedicated OWNER path.
- The OWNER path is separate, but its commands, menu, and detailed behaviors have not yet been specified.
- The Master Bot WhatsApp Business app remains on the primary phone and Bot Cloud connects as a linked device using Baileys. This is not Meta Cloud API or Coexistence. Baileys is unofficial. Transport selection is final and implementation proceeds; applicable platform terms, legal obligations, and production security/technical readiness remain operational requirements, not a reason to reopen provider selection.
- AI only receives the current input and minimum relevant context required for reasoning/tool selection. Tool execution remains inside the permission-checked Bot Cloud backend.
- The public website contains only approved public information and links visitors to the Master Bot; it does not expose private data or operate Bot Cloud.
- Current implementation does not include paid plans, subscription management, payment gateway, automated billing, usage charging, or monetization workflows. The OWNER may handle customer/commercial arrangements and payment manually outside Bot Cloud, including face-to-face. This is not a decision that Bot Cloud is free; pricing and commercial terms remain undecided.
- Data required for routing, account ownership, configuration, and operational reliability must be evaluated separately from conversation-history retention.
- Message content may be processed transiently for the current operation, but this does not permit durable message-body storage or persistent conversation memory. See PD-008, PD-010, and ADR-012.

## Not yet decided

- Exact OWNER commands, menu, confirmation rules, help behavior, and localized copy.
- Whether and how a sender can change their saved locale later; final English onboarding wording and localized descriptions for BOT Private/BOT Grup.
- USER account state lifecycle after automatic first-contact enrollment (for example blocked/suspended/deleted states), beyond the approved initial enrollment rule.
- Account recovery, identity replacement, and phone-number change procedures.
- Detailed OWN BOT session lifecycle, canonical identity, ownership, recovery and revocation implementation are governed by OD-019 through OD-021 and ADR-024; the foundational source implementation is present. Remaining verification and feature-contract dependencies are tracked in the current Development Implementation Backlog.
- BOT Private feature catalogue and priorities.
- Detailed BOT Private onboarding and interaction flow after initial entry.
- Detailed BOT Grup flow and validation of Baileys group receive/send behavior and required group capabilities.
- Bot configuration fields, capabilities, activation, pause, deletion, and ownership transfer.
- Minimum operational metadata fields and their retention periods.
- Reliable Baileys socket-event processing and reconnect behavior under ADR-018/ADR-025; group command prefix filtering; and proof that only new events received while the server and relevant runtime are ONLINE and READY can be processed. Offline commands remain permanently invalid even if syntactically correct or redelivered after reconnect. No durable inbound receipts, queueing, replay, catch-up, or delayed replies. Meta webhook handling is no longer selected.
- Baileys QR/pairing flow, encrypted auth-state persistence, session recovery/revocation, single-socket ownership, and Node.js 26/Hostless compatibility validation.
- AI provider model, API surface, region, SDK, cost, limits, and exact tool capability requirements.
- Website page list, design, copy, supported languages, domain, SEO, legal content, and contact details.
- CI/CD and database recovery policy; see the Pre-Implementation Blocker Register for recommendations awaiting OWNER approval.
- Any future automated commercial/payment functionality, which remains outside the current implementation scope unless separately approved.

## Change control

A change to an approved decision requires explicit OWNER approval, a new Decision Log entry referencing the existing PD ID, and updates to all affected specifications.
