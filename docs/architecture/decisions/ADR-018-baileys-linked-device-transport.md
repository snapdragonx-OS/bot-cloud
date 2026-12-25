# ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline

**Status:** APPROVED — OWNER selected the transport and initial version; production compliance and technical validation remain mandatory  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-008 — BullMQ PostgreSQL Queue; ADR-012 — No Internal Conversation Archive; ADR-013 — Separate Master Bot Sender and OWNER Identity; ADR-014 — Superseded; ADR-017 — Superseded  
**Related product decisions:** PD-011, PD-020

## Context

The OWNER selected Baileys as Bot Cloud's primary WhatsApp connection mechanism. The intended device arrangement is:

1. The dedicated Master Bot WhatsApp Business account remains active in the WhatsApp Business mobile app on an OWNER-controlled primary phone.
2. The Bot Cloud backend connects to that account as a linked/companion device through QR or pairing-code authentication.
3. The OWNER continues to use a separate personal WhatsApp account to contact and operate the Master Bot. The OWNER's personal account is an application identity, not the platform-wide sender.

This replaces the former Meta Cloud API, webhook, and Business App + Cloud API Coexistence direction.

Baileys is a third-party TypeScript library that communicates with the WhatsApp Web protocol. The WhatsApp Linked Devices feature is an official WhatsApp feature, but Baileys itself is not an official WhatsApp or Meta SDK, is not affiliated with WhatsApp, and is not endorsed or authorized by WhatsApp. Do not describe the Baileys integration as an official WhatsApp Business Platform API integration.

## Decision

1. **Primary transport:** Use the @whiskeysockets/baileys package as the WhatsApp transport adapter for Bot Cloud. Do not use Meta Cloud API, Graph API messaging, Meta WhatsApp webhooks, Embedded Signup, or Cloud API Coexistence as the active connection path under this decision.
2. **Initial version baseline:** Pin the exact package version to **@whiskeysockets/baileys@7.2.4** for the first implementation baseline.
3. **Version pinning:** Use an exact dependency version and commit the package-manager lockfile. Do not use a floating range such as ^7.2.4, the latest tag at install time, a GitHub master/edge build, an unverified fork, or a similarly named package from another publisher.
4. **Version selection rationale:** At the evaluation date, v7.3.0 was the latest release but had only been released on 2026-12-22. v7.2.4 had been released on 2026-12-17 and showed a materially larger seven-day npm download count in the observed registry snapshot. v7.2.4 is therefore selected as the more conservative initial baseline, not because v7.3.0 is classified as a prerelease or known-bad version. Re-evaluate v7.3.x after a controlled compatibility and soak test.
5. **Security floor:** Never select Baileys versions below 7.2.2. The maintainers identify a critical vulnerability affecting 7.1.1 through versions earlier than 7.2.2. The selected 7.2.4 baseline is above that published patched-version floor. Continue monitoring the upstream security advisories; a version pin does not remove the need for security updates.
6. **Device model:** The Master Bot WhatsApp Business app on the OWNER-controlled phone is the primary device. The Bot Cloud runtime is paired as a linked/companion device. QR or pairing-code data is shown only through a protected OWNER-only setup flow and must never be exposed to ordinary USERs.
7. **Transport boundary:** Keep Baileys behind an internal WhatsApp transport interface. Domain modules must not import Baileys types or call Baileys directly. The adapter translates Baileys events and send operations into Bot Cloud-owned contracts.
8. **Identity mapping:** Use the provider identities emitted by Baileys, including WhatsApp JID and LID forms where available. Preserve the exact provider identifier and its type/scope. Map identity aliases to OWNER/USER records using controlled linking rules. A phone number may be stored as an available alias where justified, but must not be the only canonical identity key. Do not use Meta BSUID webhook fields as the identity source for this transport.
9. **Event processing:** Process live Baileys socket events through the backend's WhatsApp adapter and normal processing pipeline. Define deduplication and idempotency from stable provider message/event identifiers and action identifiers. Reconnect, duplicate delivery, delayed updates, and ambiguous outbound outcomes must be handled without repeating side effects.
10. **No conversation archive:** This decision does not change ADR-012. Message bodies and media may be handled transiently for the active operation only. Do not persist full messages, history-sync content, complete event objects, transcripts, or AI prompts/responses as conversation history in PostgreSQL, BullMQ job data, logs, traces, metrics labels, or error reports.
11. **Authentication-state security:** Baileys authentication state and Signal/session keys are long-lived credentials capable of taking over the linked session. Store them only in a protected persistent store, encrypted at rest with a key managed outside the database. Restrict access to the WhatsApp runtime, never commit auth files, never bake them into container images, and never expose them through logs, diagnostics, screenshots, support tickets, or AI prompts. Define backup, restore, revocation, and re-pairing procedures before production.
12. **Logging:** Disable debug-level protocol logging in production or apply strict redaction. Logs may contain correlation IDs and sanitized operational metadata only; never log message bodies, media, QR/pairing secrets, auth state, session keys, or unnecessary contact identifiers.
13. **Connection lifecycle:** Implement a single active socket owner for the Master Bot session, connection-state monitoring, bounded reconnect/backoff, disconnect classification, graceful shutdown, session invalidation handling, and an explicit OWNER-controlled re-pairing path. Prevent two runtime instances from concurrently controlling the same account unless an approved multi-session design proves it safe.
14. **Group capability:** The Meta Groups API / Coexistence restriction is no longer the applicable technical basis because this integration does not use Cloud API or Coexistence. However, BOT Grup must not be assumed fully feasible from this transport choice alone. Validate actual group message receive/send behavior, participant events, group administration capabilities, and WhatsApp Business App account behavior before approving BOT Grup implementation.
15. **Policy and compliance gate:** Baileys is unofficial. The WhatsApp Business App Terms state that, absent prior written consent, a company must not develop or use applications that interact with WhatsApp Business App Services. The current Baileys integration appears to fall within that restriction unless WhatsApp grants applicable written consent or a documented exception applies. Before production use, the OWNER must complete a current legal/policy review and obtain any required written authorization. If the use is not authorized, stop production rollout and return to an officially supported integration design. Do not represent technical connectivity as proof of policy permission.
16. **Implementation scope:** This ADR selects the transport and version baseline only. It does not authorize copying unrelated features, business logic, AI memory, database design, or product flows from another repository. It does not authorize package installation or source-code changes by itself; implementation follows the Foundation Readiness Gate and applicable work authorization.

## Why v7.2.4 is the initial baseline

- It is a published stable release of the scoped @whiskeysockets/baileys package, not a prerelease tag.
- It was released on 2026-12-17, five days before v7.3.0 (2026-12-22), so it had a longer public usage window at the evaluation date.
- The observed npm registry snapshot showed materially higher seven-day downloads for v7.2.4 than for the newly released v7.3.0.
- It is at or above the maintainers' published 7.2.2 security floor for the critical LID-to-phone-number mapping vulnerability.
- v7.3.0 remains a candidate for a later controlled upgrade. Its release notes report no public API removals and state that auth state from v7.2.4 remains usable, but they also describe behavioral changes that should be tested before adoption.

This is a conservative baseline decision, not a claim that v7.2.4 is risk-free, fully certified for Node.js 26/Hostless, or supported by WhatsApp.

## Required technical validation

Before the Foundation Readiness Gate and production use:

1. Confirm the policy/compliance gate in Decision 15, including whether written authorization is required and obtainable.
2. Install only the exact @whiskeysockets/baileys@7.2.4 package from the @whiskeysockets npm scope in an authorized implementation change.
3. Validate installation, build, test, and runtime compatibility with the approved Node.js 26 LTS and Hostless environment.
4. Demonstrate QR/pairing setup from the OWNER-controlled WhatsApp Business primary device and safe recovery after restart.
5. Demonstrate encrypted auth-state persistence, restricted access, backup/restore, logout, session revocation, and controlled re-pairing.
6. Verify one active socket owner, reconnect behavior, disconnect classification, backoff, graceful shutdown, and recovery from transient network loss.
7. Validate JID/LID identity mapping for OWNER and USER, including cases where a phone-number alias is unavailable or changes.
8. Verify live one-to-one inbound/outbound messages, interactive menus/buttons/lists required by the click-first UX, and delivery/error handling.
9. Verify group receive/send and required group events separately before BOT Grup is approved.
10. Confirm that history-sync and other non-live historical content are not imported into Bot Cloud's operational data.
11. Demonstrate that duplicate events or retried operations cannot repeat high-impact tool side effects or create uncontrolled duplicate outbound messages.
12. Prove that auth state, session keys, QR/pairing secrets, message bodies, and complete event payloads do not leak into databases, queue payloads, logs, traces, backups in plaintext, or error reports.
13. Run a representative stability/soak test on the pinned release. Compare v7.3.x only in a separate test branch/environment before proposing an upgrade.
14. Review upstream releases and security advisories on a defined maintenance cadence and apply security fixes through controlled upgrades.

## Risks and trade-offs

- WhatsApp Web protocol changes can break the integration without the compatibility guarantees of an official Business Platform API.
- WhatsApp may restrict or suspend the business account or linked session. Technical reconnection logic cannot guarantee account recovery.
- The WhatsApp Business App Terms may prohibit this third-party interaction without prior written consent. This is a production blocker until resolved.
- Session/auth-state compromise can allow an attacker to control the linked device. Credential protection is a critical security requirement.
- Baileys is a transport library, not a managed connection service. Bot Cloud owns the runtime, persistence, monitoring, reconnection, upgrades, and incident response.
- A successful QR pairing test does not prove long-term stability, compliance, or full BOT Grup capability.

## Supersession

- The Cloud API transport and no-QR decision in ADR-013 are superseded by this ADR. ADR-013 remains authoritative for the separate Master Bot sender and OWNER identity model.
- The Meta Business App + Cloud API Coexistence direction in ADR-014 is superseded.
- The Meta webhook-specific processing proposal in ADR-017 is superseded. Its metadata-only persistence and idempotency principles remain constraints where applicable, but webhook signatures, Meta webhook retries, and Meta delivery-status handling are not part of the Baileys transport.

## References

- Baileys npm package: https://www.npmjs.com/package/@whiskeysockets/baileys
- Baileys v7.2.4 release: https://github.com/WhiskeySockets/Baileys/releases/tag/v7.2.4
- Baileys v7.3.0 release: https://github.com/WhiskeySockets/Baileys/releases/tag/v7.3.0
- Baileys security policy and supported versions: https://github.com/WhiskeySockets/Baileys/security
- Baileys project disclaimer: https://github.com/WhiskeySockets/Baileys
- WhatsApp Terms for WhatsApp Business App: https://www.whatsapp.com/legal/WhatsApp-Terms-for-WhatsApp-Business-App
- WhatsApp Terms of Service: https://www.whatsapp.com/legal/terms-of-service

## Approval

- **OWNER approval:** On 2026-12-25, the OWNER selected Baileys as the primary WhatsApp connection mechanism and requested the most stable available version. The recommended initial pinned baseline is @whiskeysockets/baileys@7.2.4.
- **Policy status:** Risk identified; current terms review and any required written authorization are a production gate. OWNER selection does not constitute WhatsApp/Meta authorization.
- **Implementation status:** NOT STARTED — package not installed; no source code changed by this ADR.
