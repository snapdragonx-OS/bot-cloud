> **IMPLEMENTATION STATUS RECONCILIATION — 2027-01-01:** The initial OWN BOT implementation is no longer merely a proposed/pending foundation slice. Canonical identity, persistent repository/schema, encrypted auth-state, Baileys pairing/runtime, and lifecycle handling are present in source. Do not use any early “not yet implemented” checklist in this specification to reopen those completed source tasks. Current source status and remaining DE-03/DE-09 gates are in [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md). Product details not explicitly approved remain TBD; implementation presence does not approve new product scope.

# OWN BOT Product Specification

**Status:** OWNER-approved initial product direction; detailed operational flow in progress  
**Version:** 0.1  
**Last updated:** 2026-12-26  
**Approval authority:** OWNER

## 1. Purpose

OWN BOT allows a USER to connect a WhatsApp number they own and operate an independent Bot Cloud bot from that number. The Master Bot remains the central entry point and provides the connection/pairing instructions. OWN BOT uses the USER's WhatsApp number as its sender identity; it does not use the platform-wide Master Bot number as the OWN BOT sender.

## 2. Three product options

Bot Cloud has three distinct options:

| Option | WhatsApp sender | Purpose |
|---|---|---|
| BOT PRIVATE | The platform's Master Bot number | Private interaction with the platform bot |
| BOT GRUP | The platform's Master Bot number | Group interaction with the platform bot |
| OWN BOT | The USER's own connected WhatsApp number | A separately connected bot operated through shared Bot Cloud capabilities |

BOT PRIVATE and BOT GRUP continue to use the platform-owned Master Bot number. Adding OWN BOT does not migrate or replace their sender identity.

## 3. OWN BOT initial limits

- Initial capacity is one OWN BOT number per USER.
- One USER account may have one OWN BOT connection record.
- The connected WhatsApp number belongs to and is controlled by the USER.
- There is no ordinary user-facing disconnect state/action. The USER may permanently revoke OWN BOT through the approved revocation flow; temporary transport loss does not end the logical session.
- A phone number entered in a chat is not proof of ownership. The number becomes connected only after the number owner completes and authorizes the WhatsApp pairing flow.
- Each OWN BOT has an independent WhatsApp linked-device session and provider identity.
- OWN BOT session state and lifecycle must be isolated from the Master Bot session and from other USERs.
- Revoking an OWN BOT must not affect the Master Bot or another USER's OWN BOT.

## 4. Shared capability model

The architecture must support two separately addressable shared capability families:

- **SHARED GRUP** — shared group-bot capabilities provided by the Master Bot platform.
- **SHARED PRIVATE** — shared private-bot capabilities provided by the Master Bot platform.

Both capability families must exist in the capability model and permission boundary from the initial architecture. Initial availability is deliberately limited to **SHARED GRUP**. SHARED PRIVATE is not exposed or executable in the initial release and may be enabled only after a separate OWNER-approved rollout decision and its required specification/tests.

Shared capabilities are platform-managed. OWN BOT receives permission to invoke enabled capabilities; the capability implementation is not copied into each bot instance. Each invocation must be authorized against the OWN BOT owner, connected bot, capability availability, and applicable group context.

## 5. High-level user flow

1. USER interacts with the Master Bot and selects OWN BOT.
2. Master Bot explains the connection requirements and starts the pairing workflow.
3. USER supplies the number to be connected in E.164 format, or confirms the number identified by the pairing flow.
4. Bot Cloud creates a pending pairing record for the USER.
5. The USER, as the number owner, completes the WhatsApp linked-device pairing/authorization step.
6. Bot Cloud validates the provider-confirmed identity and marks the OWN BOT connected.
7. The USER can use the available SHARED GRUP capability through their OWN BOT.
8. The USER may permanently revoke OWN BOT through the authorized revocation flow. Temporary transport interruption is recovered without exposing a DISCONNECTED lifecycle state.

The exact message copy, pairing presentation (QR or other supported method), reconnect behavior, and user-facing management commands remain to be specified. There is no ordinary disconnect action; REVOKED is the only terminal lifecycle state under OD-020.

## 6. Ownership and isolation

- Every OWN BOT record is owned by exactly one Bot Cloud USER account.
- A USER must not inspect, connect, revoke, or operate another USER's OWN BOT.
- A WhatsApp number must not be assigned to two active OWN BOT records.
- A USER cannot register a second number while their initial OWN BOT record exists; changing/replacing a number requires a separately defined lifecycle policy.
- Provider identity must be based on validated Baileys identity data (JID/LID where available), not an unverified phone-number string alone.
- Each OWN BOT must have a distinct session namespace and single active socket owner.
- The Master Bot sender and OWNER identity remain separate from OWN BOT records.

## 7. Data and security boundaries

- Do not persist WhatsApp message bodies, media, full provider event payloads, transcripts, or AI conversation history.
- Persist only the minimum operational metadata needed for ownership, pairing status, provider identity mapping, capability authorization, and connection health, subject to an approved retention policy.
- Auth state must be encrypted at rest and isolated per OWN BOT; it must never be logged or returned to users.
- Pairing must be initiated only for an authenticated Bot Cloud USER and completed by the actual WhatsApp number owner.
- Revocation must stop/revoke the corresponding linked-device session and prevent subsequent message processing for that OWN BOT. Temporary transport loss must preserve the logical session and encrypted auth state.
- Pairing, session recovery, and permanent revocation operations must be idempotent and protected against concurrent duplicate requests.

## 8. Initial release boundary

Included in the initial OWN BOT foundation:
- One OWN BOT record per USER.
- Provider-neutral lifecycle contract for pairing, connection confirmation, reconnect, and permanent revocation.
- Shared capability catalog supporting SHARED PRIVATE and SHARED GRUP.
- SHARED GRUP enabled; SHARED PRIVATE disabled.
- Ownership and session-isolation boundaries.

Historical initial implementation checklist (not a current missing-work list; see the reconciliation above):
- Durable database repository and migrations.
- Live QR/pairing orchestration and multi-session Baileys runtime.
- Encrypted per-OWN-BOT auth-state persistence, key management, rotation, and recovery.
- Reconnect scheduler, session health monitoring, and socket ownership coordination.
- Full message routing and outbound delivery through OWN BOT.
- Complete, formally catalog-gated SHARED GRUP capability execution and its per-capability acceptance contract. Existing source includes admin-only `.gc open` / `.gc close` commands and JOIN GRUP invite handling; see the DE-09 readiness inventory. Their presence does not by itself close the SHARED GRUP feature contract.
- User-facing Master Bot conversation flow and management commands.
- Production deployment and compliance/security readiness.

## 9. Acceptance criteria

- A USER can have no more than one OWN BOT number in the initial release.
- A different USER cannot claim an already-active OWN BOT number.
- A number is not marked CONNECTED before provider-confirmed pairing.
- A USER can permanently revoke their OWN BOT without affecting the Master Bot or other OWN BOT sessions.
- SHARED GRUP is enabled in the initial capability catalog.
- SHARED PRIVATE is represented but unavailable in the initial capability catalog.
- All OWN BOT operations enforce USER ownership on the server side.
- No message content or auth-state material enters durable jobs or observability output.
