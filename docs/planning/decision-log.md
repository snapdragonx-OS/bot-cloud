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
- **Decision:** For the ID locale, the first-time USER onboarding response is the exact UI string: "Hi, mau di mulai dimana ?"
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
- **Decision:** Bot Cloud is not an AI chatbot product. Do not persist inbound/outbound WhatsApp message bodies, complete provider event objects, full chat transcripts, or persistent conversational memory in the internal database. Use WhatsApp as the user's messaging surface and handle message content transiently only when required; keep only justified platform and operational metadata.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER clarified that message input/output already belongs to the WhatsApp messaging mechanism and does not need to be copied into Bot Cloud's database.
- **Technical consequence:** The socket-event-to-runtime path must keep message content transient and exclude it from PostgreSQL/BullMQ payloads, logs, traces, and error reports. The later OWNER decision in ADR-022 selects synchronous in-process processing and explicitly prohibits a separate durable or ephemeral message-content handoff. See ADR-012 and ADR-022.

### PD-011 — Separate Master Bot sender and OWNER WhatsApp identity
- **Decision:** Use two separate WhatsApp numbers: a dedicated Master Bot WhatsApp Business number as the shared platform sender, and the OWNER's separate personal WhatsApp number/account as the OWNER identity used to contact and operate the Master Bot. The current transport connection is defined by PD-020 / ADR-018.
- **Status:** Approved
- **Approver:** OWNER
- **Context:** The OWNER confirmed the two-number arrangement on 2026-12-25 after clarification of how the platform sender and human OWNER identity differ.
- **Consequences:** The Master Bot number is the only shared outbound sender. The OWNER's personal identity is stored as an application identity and is not hardcoded or used as the shared sender. The earlier PD-002 and PD-004 sender assumptions are superseded. The later transport selection is recorded in PD-020 / ADR-018.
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

### PD-014 — Earlier Meta webhook identity mapping
- **Decision:** The earlier identity rule used official Meta webhook fields, including BSUID where available, and treated phone numbers as optional aliases.
- **Status:** Superseded by PD-020
- **Approver:** OWNER
- **Context:** This was the identity model for the earlier Meta Cloud API integration direction.
- **Consequence:** Baileys JID/LID identity mapping is now the active provider-identity model. See PD-020 / ADR-018.

### PD-015 — Earlier Meta Business App + Cloud API Coexistence direction
- **Decision:** The earlier direction was to keep the Master Bot number usable in the WhatsApp Business mobile app while connected to Cloud API through Meta's official Coexistence onboarding.
- **Status:** Superseded by PD-020
- **Approver:** OWNER
- **Context:** This was the previous approach for keeping the Master Bot available in the mobile app and on a server.
- **Consequence:** The active model is now the WhatsApp Business app as primary device plus a Baileys-linked companion device, as recorded in PD-020 / ADR-018.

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

### PD-020 — Baileys linked-device transport and pinned version
- **Decision:** Use Baileys as the primary WhatsApp connection transport. Keep the Master Bot WhatsApp Business app on an OWNER-controlled primary phone and connect the Bot Cloud runtime as a linked/companion device. Pin the initial implementation baseline to the exact package version @whiskeysockets/baileys@7.2.4.
- **Status:** Approved — OWNER-confirmed transport; implementation proceeds
- **Approver:** OWNER
- **Context:** On 2026-12-25, the OWNER selected Baileys and requested the most stable available version. The v7.2.4 release had a longer usage window and higher observed seven-day registry downloads than the newly published v7.3.0 at the evaluation date; v7.2.4 is above the maintainers' published 7.2.2 security floor.
- **Consequences:** Replace the active Meta Cloud API, Coexistence, and webhook transport assumptions with the Baileys linked-device model. Use Baileys JID/LID identities rather than Meta BSUID webhook fields. Keep the two-number product identity model and no-message-archive rule. Baileys is the OWNER-selected transport. Engineering proceeds with package pinning, pairing, auth-state security, reconnect, identity, and Node.js 26/Hostless validation; inbound acceptance, freshness, and no-replay behavior are governed exclusively by ADR-025. Idempotency for unrelated durable jobs and tool side effects remains separate; provider selection is closed.
- **Technical record:** See [ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline](../architecture/decisions/ADR-018-baileys-linked-device-transport.md).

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


## 2026-12-26 — Foundation authorization and technical baseline

The OWNER explicitly authorized foundation bootstrap after documentation reconciliation. The authorization is limited to repository/workspace bootstrap, application shells, shared packages, foundational security, and technical verification. It does not authorize BOT Private, BOT Grup, production WhatsApp rollout, or deferred product features.

The technical decisions are recorded in [ADR-022](../architecture/decisions/ADR-022-foundation-bootstrap-runtime-boundaries.md): deployment-configured OWNER and Master Bot WhatsApp numbers; synchronous in-memory message processing; metadata-only BullMQ jobs; separate WhatsApp test account; GitHub Actions CI and Hostless CD. The OWNER selected a minimization-first metadata-retention recommendation but did not approve retention periods. Backup/recovery was deferred and remains open under G2-02.

This entry records the authorization history; ADR-022 is the canonical technical decision record. No new PD identifier is created because these are foundation architecture decisions, not changes to product behavior.


### 2026-12-26 — ADR-023: HTTP adapter and quality toolchain

The OWNER approved NestJS NodeAdapter (`@nestjs/platform-node`) as the initial NestJS HTTP adapter and approved Vitest + `@nestjs/testing` + ESLint/typescript-eslint + Prettier with V8 coverage as the initial engineering quality toolchain. Exact compatible versions and runtime behavior remain subject to the documented Node.js 26 / NestJS 12 compatibility validation. See [ADR-023](../architecture/decisions/ADR-023-initial-http-adapter-and-quality-toolchain.md). This is a technical foundation decision and does not create a new Product Decision ID.


### 2026-12-26 — OWNER identity and recovery configuration simplification

The OWNER confirmed that the OWNER WhatsApp number and Master Bot WhatsApp number are configured directly through deployment environment variables: `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER`. The configured OWNER number is the sole OWNER identity and the only identity authorized to perform OWNER-level recovery actions. Changing either number requires a deployment configuration update and redeployment. No separate recovery portal, passkey, recovery code, out-of-band proof system, or one-time OWNER bootstrap-secret flow is required. This technical configuration decision is recorded in ADR-022 and does not create a new Product Decision ID.


### 2026-12-26 — PD-021: OWN BOT and shared capability rollout
- **Decision:** Bot Cloud has three options: BOT PRIVATE and BOT GRUP continue to use the platform Master Bot number; OWN BOT uses one WhatsApp number owned by each USER through a separate authorized linked-device session. A USER may disconnect OWN BOT at any time. The shared capability architecture supports SHARED PRIVATE and SHARED GRUP, with SHARED GRUP enabled initially and SHARED PRIVATE modeled but disabled.
- **Status:** Approved — initial product direction
- **Approver:** OWNER
- **Context:** The OWNER specified that users choosing OWN BOT should connect their own WhatsApp number. The Master Bot provides the connection flow and shares bot capabilities, initially SHARED GRUP only.
- **Consequences:** Keep BOT PRIVATE/BOT GRUP sender behavior unchanged. Isolate each OWN BOT session and ownership boundary. Do not mark a number connected until the number owner completes pairing and the provider-confirmed number matches the requested number. A user can have one OWN BOT number initially and disconnect it at any time.
- **Related specification:** [OWN BOT Specification](../product/owned-bot.md).
- **Technical record:** [ADR-024 — OWN BOT and Shared Capability Architecture](../architecture/decisions/ADR-024-owned-bot-and-shared-capabilities.md).


---

## 2027-01-02 — AI Orchestration Owner Decisions

The OWNER confirmed the following AI-orchestration decisions during a one-at-a-time decision session. These clarify the existing AI-DEC entries in the [AI Orchestration Work Plan](ai-orchestration-work-plan-2027-01-01.md); they do not create new PD identifiers.

- **AI-DEC-01 — Private AI and Group AI:** Option B. Private AI and Group AI have the same AI capabilities; differences are interaction context and visibility. Fixed boundary: Master Bot Group AI capabilities must not carry over to OWN BOT. Existing non-AI group functions must continue to work normally in OWN BOT.
- **AI-DEC-02 — Tool approval:** Option B. Engineering may add and activate tools. High-risk tools or tools with side effects require Owner approval.
- **AI-DEC-03 — Second provider:** Option B. A second live provider is not required in the current milestone. Keep the architecture multi-provider-ready; the second provider may be integrated later.
- **AI-DEC-04 — Provider fallback:** Option B. No automatic provider fallback. A failed selected provider must not trigger a silent switch to another provider.
- **AI-DEC-06 — Operational metadata:** Store AI operational metadata in PostgreSQL for seven days, then delete automatically. Do not store prompts, conversation contents, generated responses, or media payloads under this decision.
- **AI-DEC-07/08 — Side-effect confirmation:** Option B. High-risk actions require user confirmation; low-risk actions may execute directly within approved tool permissions.
- **AI-DEC-09 — Concurrency:** Option A. Use conservative concurrency, prioritize server stability, and queue excess requests.
- **AI-DEC-10 — Security review:** Option B. Internal Engineering may conduct security testing without an independent reviewer; report results and retain evidence for the Owner. This is not a security approval or closure of outstanding findings.
