# ADR-014 — WhatsApp Business App + Cloud API Coexistence

**Status:** SUPERSEDED by ADR-018  
**Date:** 2026-12-25  
**Version:** 1.2 — historical decision record  
**Decision owner:** OWNER  
**Superseding decision:** [ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline](ADR-018-baileys-linked-device-transport.md)

## Historical context

The earlier approved direction was to use the same dedicated Master Bot number in the WhatsApp Business mobile app and Meta Cloud API through Meta's official Business App + Cloud API Coexistence onboarding.

That direction was based on the OWNER's requirement to keep the Master Bot usable through the WhatsApp Business mobile app while also connecting it to a server-side messaging integration.

## Superseding decision

On 2026-12-25, the OWNER selected Baileys as the primary WhatsApp connection mechanism and requested the most stable available version. ADR-018 records the selected initial baseline as @whiskeysockets/baileys@7.2.4.

The current device model is:

1. The Master Bot WhatsApp Business app remains on an OWNER-controlled primary phone.
2. The Bot Cloud backend connects as a linked/companion device through Baileys QR or pairing-code authentication.
3. The OWNER's separate personal WhatsApp account remains the OWNER identity used to contact and operate the Master Bot.

This is not Meta Cloud API Coexistence. Do not implement Embedded Signup, Meta Cloud API webhooks, Graph API messaging, or Coexistence requirements as part of the active integration path unless a future OWNER-approved decision changes the transport.

## Historical constraints no longer used as the active integration basis

The previous Coexistence-specific requirements — Solution Partner/Tech Provider onboarding, Embedded Signup, Coexistence eligibility, app/API echo events, the Coexistence 20 mps ceiling, and the Meta Groups API exclusion for WhatsApp Business app numbers — are not active implementation requirements for the selected Baileys transport.

BOT Grup is not automatically approved by this change. Validate the actual group capabilities of the selected Baileys release and Master Bot account before approving group features.

## Important distinction

The WhatsApp Business app's Linked Devices feature is an official WhatsApp feature. Baileys is a third-party implementation of the WhatsApp Web protocol and is not an official WhatsApp or Meta SDK. The selected integration therefore has separate technical, account, and policy risks. Production rollout remains gated by the compliance and validation requirements in ADR-018.

## Record preservation

This ADR is retained to preserve the history and rationale of the former Coexistence direction. It must not be used as the current integration specification.

## Implementation status

NOT APPLICABLE — superseded before implementation.
