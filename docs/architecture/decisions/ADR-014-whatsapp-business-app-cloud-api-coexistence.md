# ADR-014 — WhatsApp Business App and Cloud API Coexistence for the Master Bot

**Status:** APPROVED — Meta eligibility and onboarding validation required  
**Date:** 2026-12-25  
**Version:** 1.1  
**Decision owner:** OWNER  
**Related decisions:** ADR-013 — Separate Master WhatsApp Sender and OWNER Identity; ADR-012 — No Internal Conversation Archive  
**Related product decisions:** PD-015

## Context

The OWNER wants the dedicated Master Bot number to remain usable in the WhatsApp Business mobile app while also being connected to the official Meta WhatsApp Business Platform Cloud API.

Meta documents an official onboarding path commonly called **Coexistence**. It allows an existing WhatsApp Business app number to be onboarded to Cloud API while retaining supported one-to-one messaging in the mobile app. This is not WhatsApp Web QR pairing, browser automation, or an unofficial session bridge. Meta's current onboarding documentation imposes specific eligibility and partner requirements that are mandatory dependencies for this product direction.

## Decision

1. **Master Bot mobile-app usage:** The intended model is to use the same dedicated Master Bot WhatsApp Business number both in the WhatsApp Business mobile app and through Meta Cloud API, using Meta's official Business App onboarding / Coexistence flow.
2. **Official onboarding only:** Use Meta's supported Embedded Signup / Business App onboarding flow, with the current supported Embedded Signup version (v4 or later as documented at implementation time). Meta states Embedded Signup v2 and v3 were deprecated on October 15, 2026 and sessions requesting them now run as v4. Do not imitate QR pairing or automate WhatsApp Web.
3. **Eligibility is a hard release dependency:** Meta currently requires the business customer to use WhatsApp Business app version 2.24.17 or higher; the onboarding party must already be a Meta Solution Partner or Tech Provider; the webhook callback must successfully accept and digest webhooks; and Embedded Signup must use session logging. The OWNER must verify whether Bot Cloud can satisfy the Solution Partner/Tech Provider requirement or must onboard through an eligible partner. Also validate the OWNER's Meta Business Portfolio/WABA, existing app registration, region, account eligibility, permissions, and current Embedded Signup version. Do not provision or commit the final Master Bot number until the official onboarding path is confirmed.
4. **One-to-one operation:** The mobile app and Cloud API may both be used for supported one-to-one conversations. Meta documents that messages sent and received are mirrored between the app and Cloud API; up to the most recent six months of one-to-one chat history can be synchronized if the business chooses to share it. Bot Cloud must decline/disable history sharing and must not subscribe to or process the history webhook.
5. **No history import:** Bot Cloud must not request or ingest historical WhatsApp Business app chat history. Do not subscribe to, request, or persist history synchronization for the purpose of creating an internal archive. This preserves ADR-012.
6. **App-originated events:** Messages sent from the WhatsApp Business app produce the `smb_message_echoes` webhook field. Its payload can contain the message body and recipient identity. These events must be distinguished from inbound USER messages, must never be reinterpreted as new USER commands or tool requests, and must be handled under ADR-012: discard transient body content after handling and retain only justified metadata. Whether OWNER manually sends business replies from the app and how such echoes affect operational status remains an implementation detail to validate.
7. **Known limitations:** Meta documents a fixed throughput of 20 messages per second (20 mps) for numbers used by both the WhatsApp Business app and Cloud API. Group chats are not synchronized with the app. Groups API is unavailable for WhatsApp Business app phone numbers. The current feature-comparison table also lists changes to other Business App capabilities after onboarding; review it before enrollment and do not assume every mobile-app feature maps to the Cloud API.
8. **BOT Grup impact:** The approved Coexistence direction does not authorize BOT Grup implementation on this same Master Bot number. The currently documented Groups API exclusion is a feasibility conflict. BOT Grup remains deferred; any future alternative (separate API-only platform number, product redesign, or another supported path) requires separate OWNER approval.
9. **Master sender and OWNER identity stay separate:** This ADR does not change ADR-013. The Master Bot number remains the shared outbound sender; the OWNER's separate personal WhatsApp identity remains the identity used to contact and operate the Master Bot.
10. **Data boundary:** No synchronized history, message echo, inbound message, outbound message, or webhook payload may be copied into a durable Bot Cloud conversation archive. Only minimum justified operational metadata may be retained.

## Why this choice

- It preserves the OWNER's requested ability to use the Master Bot number in the WhatsApp Business mobile app.
- It uses an official Meta-supported onboarding mechanism instead of fragile or unsupported WhatsApp Web pairing.
- It retains the shared Cloud API sender model while keeping the human OWNER identity separate.
- The Groups API limitation is made explicit rather than hidden until BOT Grup implementation.

## Consequences

- Coexistence onboarding has a mandatory partner dependency in Meta's current documentation: the onboarding party must already be a Solution Partner or Tech Provider, and Embedded Signup must use session logging. Bot Cloud must determine whether it can meet this requirement or must contract an eligible partner; this affects cost, account sharing, access, and control.
- The Master Bot WhatsApp Business app must be version 2.24.17 or later and the business account/number must satisfy Meta's current eligibility requirements.
- Embedded Signup v2/v3 are deprecated (October 15, 2026); use the current supported version, at least v4 as documented.
- A newly Cloud-API-registered-only number must not be assumed to be convertible to Coexistence by a simple app login. Validate the exact onboarding path before choosing the Master Bot number.
- The `smb_message_echoes` webhook contains a message body and must be classified separately from inbound USER messages, excluded from AI reasoning/tool execution, and never persisted. History synchronization and app contact synchronization must not be requested or ingested.
- The 20 mps limit and Groups API exclusion must be reflected in technical feasibility and capacity tests.
- The number must be onboarded first through the official Coexistence path, then its actual platform/app status verified through Meta-supported account/phone-number fields.
- If BOT Grup later requires Groups API, the OWNER must decide whether to change this number's mode or approve another platform-controlled sender number. No additional sender is approved by this ADR.

## Validation requirements

Before the Foundation Readiness Gate:

1. Confirm whether Bot Cloud / the OWNER can satisfy Meta's mandatory Solution Partner or Tech Provider requirement, or select an eligible partner and review its account access, data access, cost, and control implications.
2. Confirm the Master Bot number is already registered in WhatsApp Business app version 2.24.17 or higher and meets current account/number eligibility requirements.
3. Confirm Embedded Signup v4 or the latest supported version and implement the mandatory session-logging callback correctly.
4. Complete the official onboarding flow in a controlled test environment.
5. Verify through Meta-supported status fields that the same number is active on both the Business app and Cloud API.
6. Verify one-to-one messages sent and received by the app and API behave as documented.
7. Verify `smb_message_echoes` events are distinguished from inbound USER messages, do not trigger AI/tool execution, and do not persist message bodies.
8. Verify history sharing is declined and no `history` or contact-sync content is stored or processed by Bot Cloud.
9. Verify webhook signature validation, retries, duplicate handling, and message-status progression.
10. Record measured throughput and document the 20 mps ceiling.
11. Confirm BOT Grup is not implemented on this number while the Groups API exclusion applies.

## Official references

- Meta — Onboard WhatsApp Business app users (Coexistence): https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users
- Meta — WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta — Groups API eligibility and limitations: https://developers.facebook.com/documentation/business-messaging/whatsapp/groups
- Meta — WhatsApp webhooks: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview

## Approval

- **OWNER approval:** The OWNER confirmed that the dedicated Master Bot number must also be usable through the WhatsApp Business mobile app on 2026-12-25. The selected direction is Meta's official Business App + Cloud API Coexistence path, subject to the eligibility and capability validation listed above.
- **Implementation status:** NOT STARTED.
