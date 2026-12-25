# Onboarding Specification

**Document ID:** FLOW-001  
**Status:** IN REVIEW — initial routing and automatic USER enrollment recorded; later paths remain open  
**Version:** 0.2  
**Owner / approval authority:** OWNER  
**Related decisions:** PD-006, PD-007, PD-012, PD-013, PD-014  
**Last updated:** 2026-12-25

## 1. Entry condition

Any person who sends a valid first message to the platform's Master Bot WhatsApp number enters the platform through WhatsApp.

The sender is identified using official Meta webhook identity fields. Use the Meta-provided Business-Scoped User ID (BSUID) when present; phone-number fields are optional aliases and may be absent.

## 2. Identity resolution and initial routing

On every inbound interaction:

1. Validate the Meta webhook and resolve the official sender identity.
2. Check whether the identity is already registered to the OWNER.
3. If it matches the OWNER identity, route the interaction to the dedicated OWNER path. Do not display the normal USER onboarding choices to the OWNER.
4. Otherwise, look up the corresponding USER identity.
5. If the identity is unknown and valid, automatically provision the minimum USER account and link the Meta-provided identity. Do not require a separate website signup, registration form, or manual approval for initial enrollment.
6. Existing USERs continue through the USER interaction path.

The exact OWNER commands, menu, permissions, account recovery, and detailed USER returning-user behavior remain to be specified.

## 3. Initial USER response

For a first-time non-OWNER USER, the platform responds with the exact approved message:

> Hi, mau di mulai dimana ?

## 4. USER choices

The initial choices are:

1. **BOT Private**
2. **BOT Grup**

The subsequent flow after either choice has not yet been designed. BOT Grup is also subject to the Coexistence/Groups API feasibility conflict recorded in ADR-014.

## 5. AI behavior boundary

AI may reason about the current input and select/operate authorized platform tools. This onboarding specification does not define AI as a free-form chatbot or define all user-facing response wording.

## 6. Flow status

Approved:
- Official Meta sender identity is the basis for identity resolution.
- OWNER receives a dedicated interaction path.
- A non-OWNER becomes a USER through ordinary first interaction with the Master Bot.
- First-time USERs receive the exact approved prompt and two initial choices.

Still unspecified:
- OWNER menu, commands, and management actions.
- USER returning-user behavior after automatic enrollment.
- Selection handling, invalid input, cancel/back/restart, timeout, and account lifecycle.
- Detailed BOT Private and BOT Grup flows.
- Account recovery, identity change, block/suspend, and deletion.

## 7. Technical validation note

Use the official Meta WhatsApp Business Platform Cloud API and documented Coexistence onboarding. Do not use unofficial WhatsApp Web pairing. Verify the selected Meta webhook version's identity fields, webhook signatures, retry behavior, and sender mapping before production.

## 8. Approval and implementation

- **Approved scope:** Automatic first-interaction USER enrollment, OWNER-specific routing, initial USER prompt and two choices.
- **Remaining scope:** OWNER commands and detailed subsequent USER flows.
- **Implementation status:** NOT STARTED
