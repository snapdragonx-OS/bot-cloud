# ADR-014 — WhatsApp Business App and Cloud API Coexistence for the Master Bot

**Status:** APPROVED — Meta eligibility and onboarding validation required  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-013 — Separate Master WhatsApp Sender and OWNER Identity; ADR-012 — No Internal Conversation Archive  
**Related product decisions:** PD-015

## Context

The OWNER wants the dedicated Master Bot number to remain usable in the WhatsApp Business mobile app while also being connected to the official Meta WhatsApp Business Platform Cloud API.

Meta documents an official onboarding path commonly called **Coexistence**. It allows an existing WhatsApp Business app number to be onboarded to Cloud API while retaining one-to-one messaging in the mobile app. This is not WhatsApp Web QR pairing, browser automation, or an unofficial session bridge.

## Decision

1. **Master Bot mobile-app usage:** The intended model is to use the same dedicated Master Bot WhatsApp Business number both in the WhatsApp Business mobile app and through Meta Cloud API, using Meta's official Business App onboarding / Coexistence flow.
2. **Official onboarding only:** Use Meta's supported Embedded Signup / Business App onboarding flow and the version currently supported by Meta at implementation time. Do not imitate QR pairing or automate WhatsApp Web.
3. **Eligibility is a release dependency:** Before committing to the number, validate the OWNER's Meta Business Portfolio/WABA, the number's existing WhatsApp Business app registration, app version, account eligibility, required partner/Tech Provider status, Embedded Signup availability, region support, and exact permissions. The OWNER must not assume that any new Cloud API number can simply be paired to the mobile app after registration.
4. **One-to-one operation:** The mobile app and Cloud API may both be used for supported one-to-one conversations. Meta documents synchronization of one-to-one messages between the app and Cloud API.
5. **No history import:** Bot Cloud must not request or ingest historical WhatsApp Business app chat history. Do not subscribe to, request, or persist history synchronization for the purpose of creating an internal archive. This preserves ADR-012.
6. **App-originated events:** Messages sent from the WhatsApp Business app can produce app-echo webhook events. These must be distinguished from inbound user messages and must not be reinterpreted as new USER commands. Whether OWNER manually sends business replies from the app, and how such echoes should affect operational metadata, remains an implementation detail to validate.
7. **Known limitations:** Meta documents a fixed 20 messages-per-second throughput for numbers used by both the WhatsApp Business app and Cloud API. Group chats are not synchronized with the app. The Groups API is unavailable for WhatsApp Business app phone numbers. Other app features may change or become unavailable after onboarding; verify the current Meta feature-comparison table before enrollment.
8. **BOT Grup impact:** The approved Coexistence direction does not authorize BOT Grup implementation on this same Master Bot number. The currently documented Groups API exclusion is a feasibility conflict. BOT Grup remains deferred; any future alternative (separate API-only platform number, product redesign, or another supported path) requires separate OWNER approval.
9. **Master sender and OWNER identity stay separate:** This ADR does not change ADR-013. The Master Bot number remains the shared outbound sender; the OWNER's separate personal WhatsApp identity remains the identity used to contact and operate the Master Bot.
10. **Data boundary:** No synchronized history, message echo, inbound message, outbound message, or webhook payload may be copied into a durable Bot Cloud conversation archive. Only minimum justified operational metadata may be retained.

## Why this choice

- It preserves the OWNER's requested ability to use the Master Bot number in the WhatsApp Business mobile app.
- It uses an official Meta-supported onboarding mechanism instead of fragile or unsupported WhatsApp Web pairing.
- It retains the shared Cloud API sender model while keeping the human OWNER identity separate.
- The Groups API limitation is made explicit rather than hidden until BOT Grup implementation.

## Consequences

- Coexistence onboarding may require Embedded Signup through an eligible Meta Solution Partner or Tech Provider; this must be checked before implementation and number provisioning.
- The existing WhatsApp Business app account and number must satisfy Meta's current eligibility requirements.
- A newly Cloud-API-registered-only number must not be assumed to be convertible to Coexistence by a simple app login. Validate the exact onboarding path before choosing the Master Bot number.
- Mobile-app message echoes and synchronization webhooks must be handled without creating message archives or duplicate bot executions.
- The 20 mps limit and Groups API exclusion must be reflected in technical feasibility and capacity tests.
- The number must be onboarded first through the official Coexistence path, then its actual platform/app status verified through Meta-supported account/phone-number fields.
- If BOT Grup later requires Groups API, the OWNER must decide whether to change this number's mode or approve another platform-controlled sender number. No additional sender is approved by this ADR.

## Validation requirements

Before the Foundation Readiness Gate:

1. Confirm current Meta eligibility and whether the OWNER can complete Embedded Signup / Coexistence directly or requires an eligible Tech Provider / Solution Partner.
2. Confirm the Master Bot number is already registered in the WhatsApp Business app and meets current app-version and account requirements.
3. Complete the official onboarding flow in a controlled test environment.
4. Verify through Meta-supported status fields that the same number is active on both the Business app and Cloud API.
5. Verify one-to-one messages sent and received by the app and API behave as documented.
6. Verify app-originated message-echo events are distinguished from inbound user messages and do not trigger duplicate BOT execution.
7. Verify Bot Cloud does not request or persist historical chat synchronization data.
8. Verify webhook signature validation, retries, duplicate handling, and message-status progression.
9. Record the measured throughput and document the 20 mps ceiling.
10. Confirm BOT Grup is not implemented on this number while the Groups API exclusion applies.

## Official references

- Meta — Onboard WhatsApp Business app users (Coexistence): https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users
- Meta — WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta — Groups API eligibility and limitations: https://developers.facebook.com/documentation/business-messaging/whatsapp/groups
- Meta — WhatsApp webhooks: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview

## Approval

- **OWNER approval:** The OWNER confirmed that the dedicated Master Bot number must also be usable through the WhatsApp Business mobile app on 2026-12-25. The selected direction is Meta's official Business App + Cloud API Coexistence path, subject to the eligibility and capability validation listed above.
- **Implementation status:** NOT STARTED.
