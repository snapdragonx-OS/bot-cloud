# ADR-013 — Separate Master WhatsApp Sender and OWNER Identity

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related product decisions:** [PD-002 — superseded](../../product/decisions.md), [PD-004 — superseded](../../product/decisions.md), [PD-011 — Separate Master Sender and OWNER Identity](../../product/decisions.md)  
**Related architecture decisions:** [ADR-011 — WhatsApp Operations and Dashboard-Only Web](ADR-011-whatsapp-operations-dashboard-only.md), [ADR-012 — No Internal Conversation Archive](ADR-012-whatsapp-owned-message-content.md)

## Context

The earlier product model described the OWNER's own WhatsApp number as the platform's shared sender. The OWNER has clarified and approved a two-number arrangement instead:

1. A dedicated **Master Bot WhatsApp Business Number** is registered with Meta and connected to the official WhatsApp Business Platform Cloud API. This is the single shared sender number used by Bot Cloud for all USER-facing WhatsApp interactions.
2. The OWNER uses a **separate personal WhatsApp number/account** to contact and operate Bot Cloud through the Master Bot number. The OWNER's personal number is an identity used for authorization; it is not the platform's outbound sender.

This removes ambiguity between the platform's business sender and the human OWNER who controls the platform.

## Decision

1. **Official connection technology:** Use Meta's official WhatsApp Business Platform **Cloud API**, with its Graph API for outbound messaging and webhooks for inbound events and delivery-status notifications.
2. **No WhatsApp Web pairing:** Do not connect the Master Bot number using QR-code pairing, WhatsApp Web session linking, browser automation, or unofficial WhatsApp Web libraries. The number is onboarded and registered through Meta's Business/WhatsApp management flow and Cloud API registration procedures.
3. **Master Bot number:** Use one dedicated WhatsApp Business phone number as the platform-wide shared sender. It is associated with the OWNER-controlled Meta Business Portfolio and WhatsApp Business Account (WABA). All USER-facing outbound messages are sent from this Master Bot number.
4. **Separate OWNER identity:** The OWNER's normal personal WhatsApp number/account is separate from the Master Bot number. The OWNER uses it to message the Master Bot number and perform OWNER-authorized operations. It is not used as the Cloud API sender.
5. **No per-USER WhatsApp accounts:** USERs do not receive independent WhatsApp sender numbers or separate WhatsApp accounts from Bot Cloud. Virtual bots remain platform-side configurations.
6. **OWNER identity persistence:** Store the OWNER's WhatsApp sender identity as an account identity record in the application database, using the validated identity supplied by Meta webhook events. Do not hardcode the OWNER's personal number in application source code or treat it as a permanent deployment credential.
7. **OWNER bootstrap:** The first OWNER identity must be provisioned through a controlled, verifiable, one-time bootstrap process. Any temporary bootstrap configuration must be removed or disabled after successful enrollment. The exact provisioning command or workflow is an implementation detail to validate; it must not permit an arbitrary first sender to claim the OWNER role.
8. **USER identity mapping:** Store validated USER WhatsApp identities separately and map each to the correct Bot Cloud USER account. Enforce OWNER/USER authorization, ownership checks, and tenant isolation on every operation.
9. **Master number configuration:** Keep the Master Bot's provider-side identifiers and non-secret integration settings in backend runtime configuration. Keep access tokens, app secrets, webhook verification secrets, and other credentials in Hostless Secrets. Do not place any of these values in source code, Git, browser bundles, or logs.
10. **No hardcoded phone identities:** Do not add a permanent `OWNER_PHONE_NUMBER` or equivalent constant to the codebase. Do not rely on a fixed personal phone number in a long-lived environment variable for normal authorization; the database identity mapping is authoritative after bootstrap.
11. **Message-content boundary:** This connection decision does not change [ADR-012](ADR-012-whatsapp-owned-message-content.md). Message bodies and full webhook payloads remain transient and must not be persisted in PostgreSQL/BullMQ job payloads, logs, traces, metrics labels, or error reports.

## Connection and onboarding model

The Master Bot number is connected through Meta's official business onboarding and Cloud API setup—not by pairing the OWNER's WhatsApp app to a browser or server.

The technical onboarding sequence is:

1. The OWNER controls the Meta Business Portfolio and the WABA intended for Bot Cloud.
2. The dedicated Master Bot number is added to the relevant WABA and verified using the verification method Meta makes available for that number (for example, SMS or voice delivery).
3. The phone number is registered for Cloud API use through Meta's supported registration flow. The Cloud API registration endpoint requires the business phone number's two-step verification PIN; this PIN is distinct from the one-time phone-number verification code.
4. Bot Cloud receives the required Meta identifiers, permissions, access token, and webhook configuration.
5. Hostless injects runtime configuration and secrets into the backend. The webhook endpoint is verified and a controlled send/receive test is completed before production traffic is enabled.

Exact Meta onboarding screens, API version, token type/lifecycle, permissions, and account eligibility must be checked against the current Meta documentation at implementation time.

## Configuration ownership

The following is the intended configuration boundary; actual environment variable names are finalized during foundation engineering.

| Information | Authoritative location | Handling |
|---|---|---|
| Master Bot display phone number | Backend runtime configuration | Non-secret configuration |
| Meta App ID | Backend runtime configuration | Non-secret identifier |
| WABA ID | Backend runtime configuration | Non-secret identifier |
| Phone Number ID | Backend runtime configuration | Required for Cloud API operations |
| Graph API version | Backend runtime configuration | Select and pin during implementation |
| Meta access token | Hostless Secrets | Secret; never expose to frontend or logs |
| Meta App Secret | Hostless Secrets | Secret |
| Webhook verification token | Hostless Secrets | Secret |
| OWNER personal WhatsApp identity | Application database | Validated account identity; not a source-code constant |
| USER WhatsApp identities | Application database | Validated account identities associated with USER records |

The OWNER personal phone number is not a substitute for Meta credentials, and Meta credentials are not a substitute for the OWNER's application identity.

## Rationale

- A dedicated Cloud API sender gives Bot Cloud one consistent platform-controlled sender identity.
- The OWNER remains identifiable as a human operator through a separate WhatsApp account without using that personal number as the platform sender.
- Official Cloud API onboarding avoids dependence on browser sessions, QR pairing, and unofficial automation libraries.
- Database-backed identity mapping supports OWNER/USER authorization and future phone-number changes without code edits or redeployment.
- Hostless Secrets keep provider credentials outside the repository and frontend.

## Consequences

- The previous assumption that the OWNER's personal WhatsApp number is the shared platform sender is superseded.
- Product documentation must distinguish the **Master Bot number** from the **OWNER WhatsApp identity**.
- Initial setup requires an OWNER-controlled Meta Business Portfolio/WABA and a separate dedicated business number for the Master Bot.
- The Master Bot number's ownership, display name, verification, registration, token permissions, webhook setup, and operational status must be validated.
- The OWNER identity bootstrap and recovery/number-change process require explicit technical design and tests.
- The selected Cloud API supports official one-to-one integration testing; BOT Grup remains subject to separate Groups API eligibility and capability validation.
- This ADR does not approve any particular dashboard login or web-based operation path. WhatsApp remains the initial product operations channel under ADR-011.

## Validation requirements

Before the Foundation Readiness Gate:

1. Demonstrate that the dedicated Master Bot number is registered and connected to the intended WABA and Cloud API app.
2. Verify the Master Bot can receive a controlled inbound test event through the webhook and send a controlled outbound message through Graph API.
3. Verify the OWNER can message the Master Bot from the separate personal WhatsApp identity and is resolved to the OWNER account.
4. Verify an ordinary USER sender cannot obtain OWNER privileges or access OWNER-only operations.
5. Verify USER identities are mapped to the correct USER records and cannot cross tenant boundaries.
6. Verify webhook authenticity, duplicate-event handling, and delivery-status processing.
7. Verify the Master Bot identifiers are runtime configuration and credentials are injected through Hostless Secrets.
8. Verify the OWNER personal number is not hardcoded in source code or retained as a permanent environment-variable authorization rule.
9. Verify message bodies and complete webhook payloads are not persisted or written to observability systems, consistent with ADR-012.
10. Document the controlled OWNER bootstrap, account recovery, and phone-number-change procedures.

## Official references

- Meta WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta phone-number verification-code request endpoint: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/request_code/
- Meta Cloud API phone-number registration endpoint: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/register/
- Hostless environment variables: https://docs.hostless.cloud/app/envvars
- Hostless Secrets: https://docs.hostless.cloud/app/secrets

## Approval

- **OWNER approval:** The OWNER approved a two-number arrangement on 2026-12-25: one dedicated Master Bot WhatsApp Business number connected through Meta Cloud API, and a separate personal WhatsApp number/account used as the OWNER identity to contact and operate the Master Bot.
- **Implementation status:** NOT STARTED.
