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
| PD-006 | The initial onboarding response is: "Hi, mau di mulai dimana ?" | Approved |
| PD-007 | The initial onboarding offers BOT Private and BOT Grup. | Approved |
| PD-008 | Do not persist inbound/outbound WhatsApp message bodies or full conversation transcripts in Bot Cloud's internal database; handle message content transiently only as needed. | Approved |
| PD-009 | BOT Private is intended for personal use by the USER who configures it; its feature set and detailed interaction flow will be designed separately. | Approved as initial product definition |
| PD-010 | Bot Cloud is not an AI chatbot product and must not be designed around accumulating chat transcripts or persistent conversational memory. WhatsApp remains the user's messaging surface; Bot Cloud retains only justified platform and operational metadata. | Approved |
| PD-011 | Use two separate WhatsApp numbers: a dedicated Master Bot WhatsApp Business number connected through Meta Cloud API as the shared platform sender, and the OWNER's separate personal WhatsApp number/account as the OWNER identity used to contact and operate the Master Bot. | Approved |

## Constraints and interpretation

- The Master Bot number is a dedicated platform-wide WhatsApp Business sender connected to Meta Cloud API and controlled through the OWNER's Meta Business Portfolio/WABA.
- The OWNER's personal WhatsApp identity is separate from the Master Bot number. It is used by the OWNER to contact and operate the Master Bot; it is not the platform's outbound sender.
- Outbound Bot Cloud messages are sent from the Master Bot number, not the OWNER's personal number.
- A virtual bot is a Bot Cloud concept, not an independent WhatsApp account or sender number.
- Data required for routing, account ownership, configuration, and operational reliability must be evaluated separately from conversation-history retention.
- WhatsApp's own storage on a user's device is controlled by WhatsApp. Bot Cloud cannot directly write to or manage that local WhatsApp database.
- Message content may be processed transiently for the current operation, but this does not permit durable message-body storage or persistent conversation memory. See PD-008 and PD-010.
- PD-009 defines the intended personal-use audience only. It does not decide the feature catalogue, access channel, bot setup process, message-routing rules, or data behavior.

## Not yet decided

- Detailed BOT Private feature catalogue and priorities.
- Detailed BOT Private onboarding and interaction flow.
- How BOT Private is accessed and how a USER interacts with it through the shared Master Bot number.
- Detailed BOT Grup flow.
- User sign-up, verification, and account recovery.
- OWNER identity bootstrap, phone-number changes, and account-recovery procedure.
- Bot configuration fields and customization options.
- Bot activation, pause, deletion, and ownership transfer.
- Routing and bot-selection mechanism.
- Minimum operational metadata fields and their retention periods.
- Reliable transient webhook-to-runtime handoff and retry behavior without persisting message content.
- Dashboard and monitoring requirements.
- Pricing, quotas, and payment.
- Technology stack, hosting, database, queue, and deployment model.
- Exact Meta account onboarding, Cloud API permissions, token lifecycle, webhook setup, and Groups API eligibility.

## Change control

A change to an approved decision requires explicit OWNER approval, a new Decision Log entry referencing the existing PD ID, and updates to all affected specifications.
