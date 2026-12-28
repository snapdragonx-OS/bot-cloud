# Product Overview

**Status:** DRAFT — high-level product model  
**Version:** 0.4  
**Approval authority:** OWNER  
**Last updated:** 2026-12-26

## 1. Product summary

Bot Cloud is a WhatsApp-integrated platform with three bot options: BOT PRIVATE and BOT GRUP use the dedicated platform-wide Master Bot WhatsApp Business Number, while OWN BOT uses a separate WhatsApp number owned and connected by each USER. The WhatsApp Business app remains on an OWNER-controlled primary phone, while the Bot Cloud backend connects as a linked device using Baileys (ADR-018). The OWNER uses a separate personal WhatsApp number/account to identify themselves and operate the Master Bot. Bot Cloud is **not an AI chatbot product** and is not designed around accumulating chat history or persistent conversational memory.

AI is a bounded reasoning component used to understand the current user input and select/operate authorized platform tools. It is not an open-ended chatbot personality.

## 2. Product model

- **OWNER:** Owns and operates the Bot Cloud platform, controls the Master Bot WhatsApp Business app on the primary phone and its linked-device setup, and uses a separate personal WhatsApp identity to contact and operate the Master Bot.
- **USER:** Uses Bot Cloud by interacting with the Master Bot through WhatsApp. Initial USER enrollment happens automatically only after a new inbound interaction is received while the server and relevant bot runtime are fully ONLINE and READY and passes the freshness boundary; no separate website signup is required. Messages/commands sent while unavailable are permanently ignored and never processed after recovery.

### 2.1 Language selection and onboarding

A sender who does not yet have a saved Bot Cloud locale must first choose **Bahasa Indonesia (ID)** or **English (EN)**. This language selection comes before the role-specific interaction flow and applies to both OWNER and USER. Save the selected locale as an account preference and use it for subsequent Bot Cloud menus, prompts, button labels, validation messages, and guided instructions.

After language selection, a recognized OWNER enters the dedicated OWNER path. A USER enters the USER onboarding flow. The approved ID greeting remains "Hi, mau di mulai dimana ?" and the initial clickable choices are **BOT PRIVATE**, **BOT GRUP**, and **OWN BOT**. The English greeting is a draft translation pending final wording approval. See [Onboarding Specification](onboarding.md) and PD-019.

## 3. Master sender and OWNER identity model

The platform uses one dedicated Master Bot WhatsApp Business Number. Its WhatsApp Business app stays signed in on an OWNER-controlled primary phone. Bot Cloud connects to that account as a linked device through Baileys, which supplies the server-side send/receive transport. This number is the shared sender for BOT PRIVATE and BOT GRUP and the WhatsApp entry point used by OWNER and USER. OWN BOT uses a separate USER-owned linked-device session.

The Master Bot number remains usable in the WhatsApp Business mobile app because that app is the primary device; Bot Cloud pairs as a companion device. This is not Meta Cloud API Coexistence. Baileys is an unofficial third-party implementation of the WhatsApp Web protocol, and production use is gated by the policy/compliance review and technical validation in ADR-018.

The OWNER's personal WhatsApp number/account is a separate identity. The OWNER contacts the Master Bot from that personal account to perform OWNER-authorized operations. The personal account is not the shared platform sender and is not the number recipients see on BOT PRIVATE or BOT GRUP outbound messages.

When a newly received inbound event passes the server/runtime ONLINE-and-READY and freshness gates, a recognized OWNER is routed to the dedicated OWNER path. Other unrecognized senders are automatically provisioned as USERs only after that eligible interaction passes the gates. Offline or stale events never enroll users or trigger onboarding.

## 4. Identity model

Use WhatsApp identities emitted by Baileys, including JID and LID forms where available. Preserve the exact provider identifier and its type/scope, and map validated identities and aliases to OWNER/USER records. Do not assume a phone number is always available or use it as the sole canonical identity key. Meta BSUID webhook fields are not the identity source for the selected Baileys transport.

BOT PRIVATE and BOT GRUP are platform-side bot experiences that use the Master Bot WhatsApp number. OWN BOT is a separate option: each USER connects one WhatsApp number they own, and that number becomes the sender for their independent bot session. The USER must complete and authorize the pairing flow; a number typed into chat is not proof of ownership. See [OWN BOT Specification](owned-bot.md) and PD-021.

## 5. AI and tool execution boundary

AI is used to reason about the current input, understand intent, and select/operate relevant tools. Bot Cloud remains responsible for tool registration, schema validation, permission checks, account ownership, tenant isolation, side-effect safeguards, and tool invocation. AI must not receive a complete conversation archive or maintain persistent conversational memory.

Exact user-facing response wording and behavior are still governed by the approved product flows; this overview does not turn AI into a free-form chat responder.

## 6. Website

The web presence is a public informational/product website. It explains Bot Cloud and provides a WhatsApp entry link. It does not include a dashboard, user login, private data, application API, database, or a dedicated website backend. The approved Next.js frontend is intended to be built as static output and hosted as a Hostless static site, subject to validation.

The NestJS backend remains part of the Bot Cloud platform for the Baileys linked-device socket, sender identity, routing, reasoning/tool orchestration, and WhatsApp message delivery. It is not a website backend.

## 7. Scope boundaries

- WhatsApp is in scope.
- Telegram is not part of the current product scope.
- BOT PRIVATE and BOT GRUP use the dedicated Master Bot WhatsApp Business Number, not the OWNER's personal WhatsApp number. OWN BOT uses the USER's connected WhatsApp number.
- The platform must preserve Baileys JID/LID identity forms and must not assume every identity includes a usable phone-number alias.
- Do not persist inbound/outbound WhatsApp message bodies, complete provider event objects, chat transcripts, AI prompts/responses as conversation history, or persistent conversational memory in Bot Cloud's internal database.
- Handle message content transiently only as required for the current operation; WhatsApp remains the user's messaging surface and Bot Cloud must not mirror its message history.
- Accept inbound messages/commands only when the server and relevant runtime are fully ONLINE and READY. Events received during downtime, startup, shutdown, disconnection, or reconnect are permanently invalid and must never be queued, replayed, caught up, or answered later (ADR-025).
- In group mode, only `.`-prefixed messages are command candidates; ordinary group chat without the prefix is discarded early without forwarding message content to business processing or logs. The prefix does not override the online-only rule.
- Persist only platform configuration, identity/ownership, routing references, and operational metadata that have a documented need.
- BOT Grup remains subject to validation of Baileys group receive/send behavior and required group capabilities.
- OWN BOT has one USER-owned WhatsApp number per USER in the initial release and may be disconnected by its USER at any time. Its shared capability architecture models SHARED PRIVATE and SHARED GRUP; only SHARED GRUP is initially enabled. The former Meta Groups API / Coexistence restriction is no longer the selected integration basis.

## 8. Current commercial scope

Paid plans, subscription management, payment gateways, automated billing, quota/usage charging, and in-platform monetization are excluded from the current implementation scope. The OWNER may handle commercial discussions, agreements, and payment manually outside Bot Cloud, including face-to-face with users. Bot Cloud will not implement a self-service commercial or payment workflow at this stage.

This is not a decision that Bot Cloud is free, nor does it establish a free tier, price, or commercial terms. Those matters remain undecided and may be revisited through a separate OWNER-approved scope change.

## 9. OWN BOT capability model

Bot Cloud has three product options: BOT PRIVATE and BOT GRUP continue to use the platform Master Bot number, while OWN BOT uses a USER-owned WhatsApp number with a separate linked-device session. The initial limit is one OWN BOT number per USER. The USER may disconnect it at any time.

The shared capability architecture supports SHARED PRIVATE and SHARED GRUP. SHARED GRUP is the only capability enabled in the initial release; SHARED PRIVATE remains modeled but disabled until separately approved. Shared capability implementations remain platform-managed and are invoked through ownership-checked interfaces.

See [OWN BOT Specification](owned-bot.md), [ADR-024](../architecture/decisions/ADR-024-owned-bot-and-shared-capabilities.md), and [OWN BOT Implementation Plan](../planning/owned-bot-implementation-plan.md).

## 10. Status and unresolved areas

The Master Bot / OWNER identity separation, three product options, OWN BOT USER-owned sender model, SHARED GRUP initial rollout, OWNER-specific routing, online-only first-interaction USER enrollment, Baileys JID/LID identity mapping, AI reasoning/tool scope, public static website scope, and exclusion of automated commercial/payment features from the current implementation are recorded. Baileys policy/compliance eligibility, linked-device session lifecycle, OWNER bootstrap/recovery, ADR-025 readiness/freshness and no-replay verification, group prefix-filter verification, Node.js 26/Hostless compatibility, detailed OWNER path, and BOT Grup feasibility still require validation or further specification.
