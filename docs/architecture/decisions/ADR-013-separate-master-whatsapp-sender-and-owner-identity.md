# ADR-013 — Separate Master WhatsApp Sender and OWNER Identity

**Status:** APPROVED — identity model retained; transport superseded by ADR-018  
**Date:** 2026-12-25  
**Version:** 1.1  
**Decision owner:** OWNER  
**Related product decisions:** PD-011, PD-012, PD-013, PD-020  
**Related architecture decisions:** ADR-012 — No Internal Conversation Archive; ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline

## Context

The product uses two separate WhatsApp accounts for distinct purposes:

1. A dedicated **Master Bot WhatsApp Business Number** is the shared sender and WhatsApp entry point for Bot Cloud.
2. The OWNER uses a **separate personal WhatsApp number/account** to contact and operate the Master Bot. The OWNER's personal identity is used for authorization and is not the shared platform sender.

The OWNER subsequently selected Baileys as the server-side transport. The Master Bot WhatsApp Business app remains on an OWNER-controlled primary phone, while the Bot Cloud backend connects as a linked device. The transport and pinned package version are defined by ADR-018.

## Decision

1. **Two-number model:** Keep one dedicated Master Bot WhatsApp Business Number as the single shared sender for all USER-facing Bot Cloud interactions, and keep the OWNER's separate personal WhatsApp account as the OWNER identity.
2. **Master Bot primary device:** Keep the Master Bot WhatsApp Business account active in the WhatsApp Business mobile app on an OWNER-controlled primary phone.
3. **Server-side connection:** Connect the Bot Cloud runtime as a linked/companion device using Baileys, subject to the policy/compliance and technical gates in ADR-018. Do not use Meta Cloud API, Graph API messaging, Meta webhooks, or Coexistence as the current transport.
4. **Separate OWNER identity:** The OWNER contacts the Master Bot from the OWNER's separate personal WhatsApp account and is routed to the dedicated OWNER path. The OWNER's personal account is not the shared outbound sender.
5. **No per-USER WhatsApp accounts:** USERs do not receive independent WhatsApp sender numbers or separate WhatsApp accounts from Bot Cloud. Virtual bots remain platform-side configurations.
6. **Identity persistence:** Store the OWNER's provider identity as an application account-identity record. Use the exact Baileys JID/LID identity forms and controlled aliases, preserving their type and scope. A phone number may be an optional alias but must not be the sole canonical identity key.
7. **USER identity mapping:** Store validated USER WhatsApp identities separately and map each to the correct Bot Cloud USER account. Enforce OWNER/USER authorization, ownership checks, and tenant isolation on every operation.
8. **OWNER bootstrap:** Provision the first OWNER identity through a controlled, verifiable, one-time bootstrap process. Any temporary bootstrap configuration must be removed or disabled after successful enrollment. The bootstrap must not permit an arbitrary first sender to claim the OWNER role.
9. **No hardcoded phone identities:** Do not add a permanent OWNER phone-number constant to source code. Do not rely on a fixed personal phone number in a long-lived environment variable for normal authorization; the database identity mapping is authoritative after bootstrap.
10. **Session credential security:** Baileys authentication state and Signal/session keys are long-lived credentials. Protect them as secrets, encrypt them at rest, restrict access to the WhatsApp runtime, and never commit or log them. See ADR-018.
11. **Message-content boundary:** This identity decision does not change ADR-012. Message bodies, media, and complete Baileys event objects remain transient and must not be persisted in PostgreSQL/BullMQ payloads, logs, traces, metrics labels, or error reports.

## Connection and onboarding model

1. The OWNER activates the dedicated Master Bot number in the WhatsApp Business mobile app on the primary phone.
2. During controlled setup, the Bot Cloud runtime generates a QR code or pairing code through Baileys.
3. The OWNER uses the WhatsApp Business app's linked-device flow to pair the Bot Cloud runtime.
4. The runtime stores the resulting Baileys authentication state in the protected encrypted session store defined by ADR-018.
5. The backend confirms the connection, validates the Master Bot identity, and enables the OWNER/USER routing path only after the connection is healthy.
6. Re-pairing, logout, revocation, device replacement, and account recovery must use an OWNER-controlled procedure and must not expose pairing credentials to USERs.

The exact setup UX and session-store implementation remain subject to foundation engineering and ADR-018 validation.

## Configuration ownership

| Information | Authoritative location | Handling |
|---|---|---|
| Master Bot WhatsApp Business number | Backend configuration / verified account metadata | Non-secret configuration |
| Master Bot provider JID/LID identity | Application database | Exact provider identifier and type/scope |
| OWNER personal provider identity | Application database | Validated account identity; not a source-code constant |
| USER provider identities | Application database | Validated identity records linked to USER accounts |
| Baileys auth state and Signal/session keys | Protected persistent session store | Encrypted at rest; restricted to WhatsApp runtime |
| Session encryption key | Hostless Secrets | Secret; never exposed to source code, logs, or frontend |
| QR/pairing code | Transient OWNER-only setup flow | Short-lived; never persisted or logged |

## Rationale

- A dedicated Master Bot account gives Bot Cloud one consistent platform-wide sender identity.
- The OWNER remains identifiable as a human operator through a separate personal WhatsApp account.
- The primary-device / linked-device arrangement matches the selected operating model.
- Baileys remains isolated behind a transport adapter so the rest of Bot Cloud does not depend directly on its API.
- Database-backed identity mapping supports OWNER/USER authorization and identity alias changes without source-code edits.
- Sensitive linked-device credentials remain outside normal application data and observability.

## Consequences

- The earlier Meta Cloud API and no-QR connection assumptions are superseded by ADR-018.
- The Meta Coexistence direction is superseded by ADR-018.
- The Master Bot app remains on an OWNER-controlled primary phone; Bot Cloud runs as a linked device.
- Baileys is an unofficial third-party implementation. Technical connectivity does not establish WhatsApp authorization; production rollout is gated by current policy review and any required written consent.
- OWNER identity bootstrap, recovery, number changes, JID/LID alias mapping, and session revocation require technical design and tests.
- BOT Grup requires separate capability validation against the selected Baileys version and account behavior.
- WhatsApp remains the initial product operations channel. The public website remains informational only.

## Validation requirements

Before the Foundation Readiness Gate:

1. Verify the Master Bot WhatsApp Business account is active on the intended OWNER-controlled primary phone.
2. Demonstrate controlled Baileys QR/pairing and server-side reconnection.
3. Demonstrate that the OWNER's separate personal identity is mapped to the OWNER record and routed to the OWNER path.
4. Verify an ordinary USER cannot obtain OWNER privileges or access OWNER-only operations.
5. Verify USER identities are mapped to the correct USER records and cannot cross tenant boundaries.
6. Validate JID/LID forms, aliases, and cases where a phone-number alias is unavailable.
7. Verify encrypted session persistence, access control, backup/restore, logout, revocation, and recovery.
8. Verify message bodies, media, history-sync data, and full event objects are not persisted or written to observability systems, consistent with ADR-012 and ADR-018.
9. Complete the policy/compliance gate and any required written authorization before production use.

## Supersession note

The previous ADR-013 version selected Meta Cloud API, prohibited QR pairing, and defined Meta/WABA credentials. Those transport-specific choices are superseded by ADR-018. The two-number identity arrangement remains approved and authoritative.

## Approval

- **OWNER approval:** The OWNER approved the separate Master Bot sender and OWNER identity model on 2026-12-25. The later Baileys transport choice is recorded in ADR-018.
- **Implementation status:** NOT STARTED.
