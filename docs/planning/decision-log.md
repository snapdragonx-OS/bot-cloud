# Decision Log

Append new decisions in chronological order. Do not silently rewrite historical decisions; record superseding decisions with a reference to the earlier entry.

## 2026-12-25

### DEC-001 — WhatsApp is the product channel
- **Decision:** The product is focused on WhatsApp.
- **Status:** Approved
- **Owner:** OWNER

### DEC-002 — Shared owner-controlled sender
- **Decision:** Users operate virtual bot experiences through the owner's shared WhatsApp sender identity. This does not create separate WhatsApp sender accounts or numbers.
- **Status:** Approved
- **Owner:** OWNER

### DEC-003 — Sender identity remains unchanged
- **Decision:** The platform does not need to modify the owner's normal WhatsApp display identity for each user.
- **Status:** Approved
- **Owner:** OWNER

### DEC-004 — Product roles
- **Decision:** The only product roles are OWNER and USER. There is no Admin role.
- **Status:** Approved
- **Owner:** OWNER

### DEC-005 — Initial onboarding prompt and choices
- **Decision:** On any user's first message, respond with "Hi, mau di mulai dimana ?" and offer BOT Private and BOT Grup.
- **Status:** Approved
- **Owner:** OWNER

### DEC-006 — Conversation-history minimization
- **Decision:** Do not assume that all message contents or full conversation histories must be stored permanently in a central database. Define the minimum operational data and transient context requirements separately.
- **Status:** Approved as a design principle
- **Owner:** OWNER

## How to add an entry

For each new decision, record:
- ID
- Date
- Context/problem
- Options considered (when applicable)
- Final decision
- Rationale
- Consequences/constraints
- Approval status and approving owner
