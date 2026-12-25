# Decision Log

This is the chronological history of product decisions. IDs are shared with the Product Decisions register; do not create a second ID for the same decision.

Append new entries in chronological order. Do not silently rewrite historical decisions; record superseding decisions with a reference to the earlier PD ID.

## 2026-12-25

### PD-001 — WhatsApp is the product channel
- **Decision:** The product is focused on WhatsApp.
- **Status:** Approved
- **Approver:** OWNER

### PD-002 — Earlier shared owner-controlled sender model
- **Decision:** The earlier model used the OWNER's WhatsApp number as the shared sender identity.
- **Status:** Superseded by PD-011
- **Approver:** OWNER

### PD-003 — Virtual bots are platform configurations, not separate WhatsApp accounts
- **Decision:** USERS operate virtual bot experiences/configurations within Bot Cloud; they do not receive separate WhatsApp sender numbers or independent WhatsApp accounts.
- **Status:** Approved
- **Approver:** OWNER

### PD-004 — Earlier sender identity model
- **Decision:** The earlier model used the OWNER's normal WhatsApp sender identity as the platform sender.
- **Status:** Superseded by PD-011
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

### PD-011 — Separate Master Bot sender and OWNER WhatsApp identity
- **Decision:** Use two separate WhatsApp numbers: a dedicated Master Bot WhatsApp Business number connected through Meta Cloud API as the shared platform sender, and the OWNER's separate personal WhatsApp number/account as the OWNER identity used to contact and operate the Master Bot.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER confirmed the two-number arrangement on 2026-12-25 after clarification of how the platform sender and human OWNER identity differ.
- **Consequences:** The Master Bot number is the only shared outbound sender. The OWNER's personal number is stored as a validated application identity and is not hardcoded or used as the Cloud API sender. The earlier PD-002 and PD-004 sender assumptions are superseded.
- **Technical record:** See [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](../architecture/decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md).

### PD-012 — Dedicated OWNER interaction path
- **Decision:** When the sender identity is recognized as the OWNER, route that interaction into a dedicated OWNER path, separate from the ordinary USER onboarding and USER interaction path.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER explicitly requested that the system recognize the OWNER number and provide a special path.
- **Scope note:** The OWNER path's commands, menu, permissions, and detailed interaction flow remain to be specified.

### PD-013 — Automatic USER enrollment through WhatsApp interaction
- **Decision:** A person becomes a USER simply by interacting with the Master Bot through WhatsApp. A separate website signup or manual registration step is not required for initial enrollment.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER stated that simply interacting with the bot, like a normal chat, is sufficient.
- **Technical consequence:** On the first valid inbound interaction from an unrecognized non-OWNER sender, the platform automatically provisions the minimum USER account and links the official WhatsApp identity. The normal first-contact onboarding prompt remains applicable. Account recovery, suspension, and deletion rules remain open.

### PD-014 — Official Meta WhatsApp identity for sender mapping
- **Decision:** Use the official WhatsApp sender identity fields supplied by Meta webhooks, including Business-Scoped User ID (BSUID) where available. Do not rely solely on phone-number fields.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER instructed that the official WhatsApp mechanism and official identity must be used.
- **Technical consequence:** Implement canonical identity mapping using the Meta-provided business-scoped identity (for example, contacts[].user_id / messages[].from_user_id), scoped to the relevant Meta business context. Phone numbers remain optional aliases where provided. See ADR-017.

### PD-015 — Master Bot WhatsApp Business App and Cloud API Coexistence
- **Decision:** The dedicated Master Bot number should remain usable in the WhatsApp Business mobile app while being connected to Cloud API through Meta's official Coexistence onboarding.
- **Status:** Approved direction; Meta eligibility and limitations must be validated
- **Approver:** OWNER
- **Context:** The OWNER confirmed use of WhatsApp Business on a mobile phone.
- **Technical consequences:** Use Meta's official Embedded Signup / Business App onboarding. Coexistence has a documented 20 mps throughput limit; Groups API is unavailable for WhatsApp Business app phone numbers and group chats are not synchronized. BOT Grup feasibility on this number is therefore unresolved. See ADR-014.

### PD-016 — AI reasoning and tool execution only
- **Decision:** AI is used to reason about current user input and select/operate authorized platform tools. It is not a free-form chatbot and does not maintain persistent conversation memory.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER clarified that AI is only used for reasoning, understanding user input, and operating tools.
- **Technical consequence:** Use structured tool selection, backend schema validation, OWNER/USER authorization, tenant checks, and idempotency. Do not implement a chatbot persona or transcript store. See ADR-016.

### PD-017 — Public informational website only; no website backend
- **Decision:** Build a normal public product/information website. It is not a dashboard and does not need its own backend, database, login, or user-account functionality.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER specified that the web presence should be a normal website with information and explanations about the Bot Cloud product.
- **Technical consequence:** Use the approved Next.js frontend as a static site and deploy the static output to Hostless Sites, subject to build validation. The NestJS backend remains necessary for WhatsApp platform operations, not for the website. See ADR-015.

### PD-018 — Automated commercial features excluded from current implementation scope
- **Decision:** Paid plans, subscription management, payment gateway, automated billing, quota/usage charging, and in-platform monetization are excluded from current implementation scope. The OWNER will handle commercial discussions, agreements, and payment manually/off-platform, including face-to-face with users.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER instructed that paid-plan/product monetization scope should be removed for now and that commercial arrangements can be handled manually with users face-to-face.
- **Consequences:** Do not implement paid plans, subscriptions, payment integrations, billing automation, usage charging, refunds/invoices, or self-service monetization in the current baseline. This does not declare Bot Cloud free or establish a free tier, price, or commercial terms. Manual commercial arrangements remain outside the product codebase. Revisit only through an explicit OWNER-approved scope change.

### PD-019 — Locale selection before role-specific onboarding
- **Decision:** A sender without a saved Bot Cloud locale must choose Bahasa Indonesia (ID) or English (EN) before entering the role-specific OWNER or USER interaction flow. Save the selected locale as the sender's preference and use it for subsequent Bot Cloud interactions.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER specified that the first step must be language selection, followed by onboarding, so users do not have to guess what to type or do.
- **Consequences:** Show a bilingual language selector with clickable choices. After selection, route a recognized OWNER to the dedicated OWNER path or continue a USER through the selected-language onboarding. The USER's initial choices remain BOT Private and BOT Grup. The ID greeting remains exactly "Hi, mau di mulai dimana ?"; the English equivalent and the ability to change locale later remain open for final definition.
- **Related specification:** [Onboarding Specification](../product/onboarding.md) (FLOW-001).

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
