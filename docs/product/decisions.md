# Product Decisions

This document lists product decisions that have been explicitly established so far. Anything not listed as approved must not be treated as a final decision.

## Approved decisions

| ID | Decision | Status |
|---|---|---|
| PD-001 | The product targets WhatsApp. | Approved |
| PD-002 | The platform uses the owner's WhatsApp number as its shared sender identity. | Approved |
| PD-003 | Users operate virtual bot experiences/configurations within the platform; they do not receive separate WhatsApp sender numbers. | Approved |
| PD-004 | The owner's normal WhatsApp sender identity does not need to be modified for individual users. | Approved |
| PD-005 | The product has only two roles: OWNER and USER. | Approved |
| PD-006 | The initial onboarding response is: "Hi, mau di mulai dimana ?" | Approved |
| PD-007 | The initial onboarding offers BOT Private and BOT Grup. | Approved |
| PD-008 | Do not assume that complete conversation histories must be stored permanently in the central database. | Approved as a data-minimization principle |

## Constraints and interpretation

- A virtual bot is a Bot Cloud concept, not an independent WhatsApp account.
- Outbound messages from the shared number retain the platform owner's WhatsApp sender identity.
- Data required for routing, account ownership, configuration, and operational reliability must be evaluated separately from conversation-history retention.
- WhatsApp's own storage on a user's device is controlled by WhatsApp. Bot Cloud cannot directly write to or manage that local WhatsApp database.
- Any temporary message/context handling must be specified when designing the runtime.

## Not yet decided

- Detailed BOT Private flow.
- Detailed BOT Grup flow.
- User sign-up, verification, and account recovery.
- Bot configuration fields and customization options.
- Bot activation, pause, deletion, and ownership transfer.
- Routing and bot-selection mechanism.
- Conversation context strategy and exact retention periods.
- Dashboard and monitoring requirements.
- Pricing, quotas, and payment.
- Technology stack, hosting, database, queue, and deployment model.
- Which WhatsApp API product and capabilities will be used.
- Group API availability and eligibility for this platform.

## Change control

A change to an approved decision requires explicit OWNER approval and an update to this file and the decision log.
