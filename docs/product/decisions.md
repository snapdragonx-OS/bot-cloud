# Product Decisions

**Register role:** Current list of approved product decisions  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25  
**History:** [Decision Log](../planning/decision-log.md)

This document lists product decisions that have been explicitly established so far. Anything not listed as approved must not be treated as a final decision. The PD identifiers here are canonical and must be reused in the Decision Log and related documents.

## Approved decisions

| ID | Decision | Status |
|---|---|---|
| PD-001 | The product targets WhatsApp. | Approved |
| PD-002 | The earlier model used the OWNER's WhatsApp number as the shared sender identity. | Superseded by PD-011 |
| PD-003 | USERS operate virtual bot experiences/configurations within the platform; they do not receive separate WhatsApp sender numbers or independent WhatsApp accounts. | Approved |
| PD-004 | The earlier model kept the OWNER's normal WhatsApp sender identity as the platform sender. | Superseded by PD-011 |
| PD-005 | The product has only two roles: OWNER and USER. | Approved |
| PD-006 | The initial onboarding response for the ID locale is the exact string: "Hi, mau di mulai dimana ?" | Approved |
| PD-007 | The initial onboarding offers BOT Private and BOT Grup. | Approved |
| PD-008 | Do not persist inbound/outbound WhatsApp message bodies or full conversation transcripts in Bot Cloud's internal database; handle message content transiently only as needed. | Approved |
| PD-009 | BOT Private is intended for personal use by the USER who configures it; its feature set and detailed interaction flow will be designed separately. | Approved as initial product definition |
| PD-010 | Bot Cloud is not an AI chatbot product and must not be designed around accumulating chat transcripts or persistent conversational memory. WhatsApp remains the user's messaging surface; Bot Cloud retains only justified platform and operational metadata. | Approved |
| PD-011 | Use two separate WhatsApp numbers: a dedicated Master Bot WhatsApp Business number connected through Meta Cloud API as the shared platform sender, and the OWNER's separate personal WhatsApp number/account as the OWNER identity used to contact and operate the Master Bot. | Approved |
| PD-012 | When the sender is recognized as the OWNER, route the interaction to a dedicated OWNER path instead of the normal USER onboarding path. | Approved |
| PD-013 | A person becomes a USER simply by interacting with the Master Bot through WhatsApp. No separate website registration or manual signup step is required for initial account enrollment. | Approved |
| PD-014 | Identify WhatsApp senders using the official identity fields provided by Meta webhooks, including BSUID where present. Phone-number fields are optional aliases and must not be the sole identity key. | Approved |
| PD-015 | The Master Bot number should remain usable in the WhatsApp Business mobile app alongside Cloud API through Meta's official Coexistence onboarding, subject to Meta eligibility and capability limitations. | Approved direction; feasibility validation required |
| PD-016 | AI is used only to reason about current user input and select/operate authorized platform tools. It is not a free-form chatbot and has no persistent conversation memory. | Approved |
| PD-017 | The website is a normal public informational/product website. It is not a dashboard and does not require its own backend, database, authentication, or user-account functions. | Approved |
| PD-018 | Paid plans, subscriptions, payment gateway, automated billing, quotas/usage charging, and in-platform monetization are excluded from the current implementation scope. The OWNER will handle any commercial discussion, agreements, and payment manually/off-platform, including face-to-face with users. This does not establish that Bot Cloud is free or set any pricing/free tier. | Approved — current scope boundary |
| PD-019 | A sender without a saved locale must choose Bahasa Indonesia (ID) or English (EN) before entering the role-specific OWNER or USER interaction flow. Save the preference and use it for subsequent Bot Cloud interactions. | Approved |

## Constraints and interpretation

- The Master Bot number is a dedicated platform-wide WhatsApp Business sender connected to Meta Cloud API and controlled through the OWNER's Meta Business Portfolio/WABA.
- The OWNER's personal WhatsApp identity is separate from the Master Bot number. It is used by the OWNER to contact and operate the Master Bot; it is not the platform's outbound sender.
- Outbound Bot Cloud messages are sent from the Master Bot number, not the OWNER's personal number.
- A virtual bot is a Bot Cloud concept, not an independent WhatsApp account or sender number.
- When Meta supplies a BSUID in the webhook, use that official business-scoped identifier as the primary WhatsApp identity reference. Preserve its exact value and scope it to the relevant Meta business context. Store a phone number only when Meta provides it and when a documented purpose requires it.
- A validated first interaction creates a USER account/identity automatically. Before entering the role-specific experience, a sender without a saved locale must choose ID or EN; the preference is saved and used in later interactions. After locale selection, a USER receives the approved first-contact prompt and options, while a recognized OWNER is routed to the dedicated OWNER path.
- The OWNER path is separate, but its commands, menu, and detailed behaviors have not yet been specified.
- The Master Bot mobile-app direction uses Meta's official Business App + Cloud API Coexistence flow, not QR pairing. Coexistence has API capability limitations; BOT Grup feasibility on this number remains blocked pending Meta rules and later OWNER decisions.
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
- BOT Private feature catalogue and priorities.
- Detailed BOT Private onboarding and interaction flow after initial entry.
- Detailed BOT Grup flow and an alternative architecture if Groups API is unavailable on the Coexistence number.
- Bot configuration fields, capabilities, activation, pause, deletion, and ownership transfer.
- Minimum operational metadata fields and their retention periods.
- Reliable transient webhook-to-runtime handoff and retry behavior; see proposed ADR-017.
- Exact Meta Coexistence onboarding route, Tech Provider/Solution Partner requirement, app eligibility, region, token lifecycle, and webhook setup.
- AI provider model, API surface, region, SDK, cost, limits, and exact tool capability requirements.
- Website page list, design, copy, supported languages, domain, SEO, legal content, and contact details.
- CI/CD and database recovery policy; see the Pre-Implementation Blocker Register for recommendations awaiting OWNER approval.
- Any future automated commercial/payment functionality, which remains outside the current implementation scope unless separately approved.

## Change control

A change to an approved decision requires explicit OWNER approval, a new Decision Log entry referencing the existing PD ID, and updates to all affected specifications.
