# Decision Log

This is the chronological history of product decisions. IDs are shared with the Product Decisions register; do not create a second ID for the same decision.

Append new entries in chronological order. Do not silently rewrite historical decisions; record superseding decisions with a reference to the earlier PD ID.

## 2026-12-25

### PD-001 — WhatsApp is the product channel
- **Decision:** The product is focused on WhatsApp.
- **Status:** Approved
- **Approver:** OWNER

### PD-002 — Shared owner-controlled sender
- **Decision:** The platform uses the OWNER's WhatsApp number as the shared sender identity.
- **Status:** Approved
- **Approver:** OWNER

### PD-003 — Virtual bots are platform configurations, not separate WhatsApp accounts
- **Decision:** USERS operate virtual bot experiences/configurations within Bot Cloud; they do not receive separate WhatsApp sender numbers or independent WhatsApp accounts.
- **Status:** Approved
- **Approver:** OWNER

### PD-004 — Sender identity remains unchanged
- **Decision:** The OWNER's normal WhatsApp sender identity does not need to be modified for individual USERS.
- **Status:** Approved
- **Approver:** OWNER

### PD-005 — Product roles
- **Decision:** The only product roles are OWNER and USER. There is no Admin role.
- **Status:** Approved
- **Approver:** OWNER

### PD-006 — Initial onboarding prompt
- **Decision:** On a person's first message to the platform's master WhatsApp number, respond with: "Hi, mau di mulai dimana ?"
- **Status:** Approved
- **Approver:** OWNER

### PD-007 — Initial onboarding choices
- **Decision:** Offer BOT Private and BOT Grup as the two initial choices.
- **Status:** Approved
- **Approver:** OWNER

### PD-008 — Conversation-history minimization
- **Decision:** Do not assume that all message contents or full conversation histories must be stored permanently in a central database. Define minimum operational data and transient context requirements separately.
- **Status:** Approved as a data-minimization principle
- **Approver:** OWNER

### PD-009 — BOT Private is for personal use
- **Decision:** BOT Private is intended for personal use by the USER who configures it. The future feature set and detailed interaction flow will be designed separately.
- **Status:** Approved as initial product definition
- **Approver:** OWNER
- **Scope note:** This decision does not yet define how the USER accesses the bot, how messages are routed, or which features are included.

### PD-010 — Bot Cloud is not an AI chatbot; no internal conversation archive
- **Decision:** Bot Cloud is not an AI chatbot product. Do not persist inbound/outbound WhatsApp message bodies, complete webhook payloads, full chat transcripts, or persistent conversational memory in the internal database. Use WhatsApp as the user's messaging surface and handle message content transiently only when required; keep only justified platform and operational metadata.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER clarified that message input/output already belongs to the WhatsApp messaging mechanism and does not need to be copied into Bot Cloud's database.
- **Technical consequence:** The webhook-to-runtime and retry path must be designed so persisted PostgreSQL/BullMQ payloads, logs, traces, and error reports do not contain full message content. See ADR-012.

## How to add an entry

For each new decision, record:
- The existing or newly assigned PD ID.
- Date.
- Context/problem.
- Options considered (when applicable).
- Final decision.
- Rationale.
- Consequences and constraints.
- Approval status and approving owner.

For a changed decision, reference the prior PD ID and explain what it supersedes. Product Decisions remains the current decision register.
