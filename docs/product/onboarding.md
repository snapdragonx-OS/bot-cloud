# Onboarding Specification

**Document ID:** FLOW-001  
**Status:** IN REVIEW — click-first main navigation approved; detailed feature flows remain open  
**Version:** 0.5  
**Owner / approval authority:** OWNER  
**Related decisions:** PD-006, PD-007, PD-012, PD-013, PD-019, PD-021  
**Last updated:** 2027-01-01

## 1. Entry condition

A person may enter onboarding only through a new inbound message received while the server and relevant bot runtime are fully ONLINE and READY and whose freshness is verifiable under ADR-025. A message sent while the server/runtime is OFFLINE, STARTING, STOPPING, disconnected, or reconnecting is permanently ignored and cannot trigger onboarding after recovery.

The sender is identified from the WhatsApp identity emitted by Baileys, including JID and LID forms where available. Preserve the exact provider identifier and its type/scope. A phone number is an optional alias and may be unavailable.

## 2. Identity resolution and language selection

On an inbound interaction:

1. Enforce the server/runtime ONLINE-and-READY gate and active socket-generation freshness boundary before identity lookup or any side effect. Reject stale, history-sync, offline-backlog, prior-generation, and unverifiable events permanently.
2. In group mode, discard messages that do not begin with `.` before command/business processing; this prefix filter does not override step 1. Private-chat behavior is not changed by the group-specific prefix rule.
3. Receive the eligible live Baileys socket event and resolve the provider sender identity.
4. Determine whether the identity belongs to the OWNER or a USER.
5. If the identity is unknown and is not the OWNER, automatically provision the minimum USER account and link the validated Baileys identity. Do not require a separate website signup, registration form, or manual approval for initial enrollment.
6. Check whether the sender has a saved locale preference.
7. If no locale is saved, show the language selector before displaying the OWNER path or USER onboarding:
   - **Bahasa Indonesia (ID)**
   - **English (EN)**
8. Save the selected locale as the sender's Bot Cloud language preference.
9. Continue to the appropriate role-specific experience using the selected locale:
   - Recognized OWNER → dedicated OWNER path.
   - USER → normal USER onboarding.

A sender with a saved locale preference proceeds in that locale and is not asked to select a language again on every interaction.

### Pre-locale language selector UI

Before a locale has been selected, show the bilingual prompt **Pilih bahasa / Choose your language** with clickable Bahasa Indonesia and English options in a WhatsApp Interactive List. Do not ask the sender to type `ID`, `EN`, or a language name.

## 3. Initial USER response

After the locale has been selected or retrieved, a first-time non-OWNER USER receives the initial onboarding prompt in the selected language.

**Bahasa Indonesia (ID) — approved exact wording:**

> Hi, mau di mulai dimana ?

**English (EN) — draft translation, wording not yet locked:**

> Hi, where would you like to start?

## 4. USER choices

The initial choices are presented as clickable options:

1. **BOT PRIVATE** — uses the platform Master Bot WhatsApp number.
2. **BOT GRUP** — uses the platform Master Bot WhatsApp number.
3. **OWN BOT** — connects one WhatsApp number owned by the USER and uses that number as the bot sender.

BOT PRIVATE and BOT GRUP retain the existing Master Bot sender. OWN BOT starts a separate, owner-authorized WhatsApp pairing flow and uses a separate linked-device session. The USER may disconnect OWN BOT at any time. See [OWN BOT Specification](owned-bot.md) and [ADR-024](../architecture/decisions/ADR-024-owned-bot-and-shared-capabilities.md).

## 5. Master Bot click-first interaction

The Master Bot chat experience is navigation-first, not a free-form chat interface. Its normal interaction model MUST minimize manual typing. Users should navigate by clicking WhatsApp Interactive Lists and other suitable interactive controls; do not require users to type menu names, option numbers, or commands to move through the product.

After locale selection, both the recognized OWNER and a USER enter the appropriate role-specific path through an Interactive List. The initial main menu uses the **Pilih Menu** action and presents choices in this order:

1. **BOT PRIVATE** — first choice and Click First entry.
2. **BOT GRUP**.
3. **OWN BOT**.

The OWNER receives a dedicated OWNER experience, but uses the same click-first menu entry pattern. OWNER identity must never be routed through the normal USER onboarding path.

Use native-flow single-select list rows with stable action IDs for navigation. Handle the selected row ID directly from the provider's interactive response; do not depend on a translated label or manually typed equivalent. Continue to prefer clickable lists/buttons for submenus, confirmation, cancellation, and back/navigation actions.

Free-form manual typing is reserved for a future, explicit AI Assistance mode. A feature may request a narrowly scoped value only when that value cannot reasonably be selected or supplied by a supported interactive control; explain why it is needed, constrain its format, and validate it. Such input is not a substitute for menu navigation.

Do not ask users to memorize or type command syntax for ordinary Master Bot feature navigation. Operational group commands remain a separate, explicitly documented control surface and continue to obey ADR-025 readiness/freshness requirements.

## 6. AI behavior boundary

AI may reason about the current input and select/operate authorized platform tools. This onboarding specification does not define AI as a free-form chatbot or define all user-facing response wording.

## 7. Flow status

Approved:
- Baileys JID/LID identity forms are the basis for provider identity resolution.
- OWNER receives a dedicated interaction path.
- A non-OWNER becomes a USER only through a new, eligible first interaction received while the server and relevant bot runtime are ONLINE and READY.
- A sender without a saved locale must select ID or EN before entering the role-specific interaction path.
- The selected locale is saved and used for subsequent Bot Cloud interactions.
- First-time USERs receive the onboarding prompt and the three initial choices after language selection.
- The OWNER and USER main-menu navigation uses a WhatsApp Interactive List with **BOT PRIVATE** as the first choice, followed by BOT GRUP and OWN BOT. OWNER enters a dedicated OWNER path through this click-first menu.
- Normal Master Bot navigation MUST minimize manual typing; free-form input is reserved for a future explicit AI Assistance mode, with feature-specific data entry permitted only when a click-based option is unsuitable.
- The ID onboarding prompt retains the exact approved wording shown above.
- The initial USER choices are BOT PRIVATE, BOT GRUP, and OWN BOT.

Still unspecified:
- Detailed OWNER actions, permissions, confirmation rules, and localized copy beyond the approved click-first main-menu entry.
- Whether and how a sender can change their saved locale later.
- Final approval of the English onboarding prompt and localized descriptions for the three choices.
- USER returning-user behavior beyond using the saved locale.
- General menu state handling, invalid selections, back/restart, timeout, and account lifecycle.
- Detailed BOT PRIVATE, BOT GRUP, and OWN BOT user flows.
- Account recovery, identity change, block/suspend, and deletion.

## 8. Technical validation note

Use the Baileys linked-device transport defined in ADR-018. Enforce ADR-025 online-only readiness/freshness acceptance and no-replay behavior before identity resolution or onboarding. Validate QR/pairing, encrypted auth-state persistence, reconnect/recovery, stale/history-sync/offline-event rejection, bounded in-memory duplicate suppression while READY, group `.` prefix filtering, JID/LID sender mapping, and Node.js 26/Hostless compatibility. Baileys is unofficial; complete the policy/compliance gate and obtain any required written authorization before production.

## 9. Approval and implementation

- **Approved scope:** Automatic first-interaction USER enrollment, OWNER-specific routing, locale selection (ID/EN) before role-specific interaction, saved locale preference, initial USER prompt, click-first OWNER/USER main-menu navigation, and the three initial choices with BOT PRIVATE first.
- **Remaining scope:** OWNER actions and detailed subsequent USER flows, language-change behavior, final English copy, and menu state lifecycle.
- **Implementation status:** Approved locale-selection, identity-role routing, initial USER prompt, and click-first three-choice main menu are implemented in source; click-first Interactive List transport and onboarding integration are present. The remaining approved flow gaps are listed in Section 7 and the [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md) (DE-08). Source presence is not evidence of live WhatsApp verification; real-account testing remains a separate authorized activity.
