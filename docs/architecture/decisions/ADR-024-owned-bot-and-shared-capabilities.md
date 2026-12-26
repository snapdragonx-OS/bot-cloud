# ADR-024 — OWN BOT and Shared Capability Architecture

**Status:** OWNER-approved product direction; technical implementation in progress  
**Date:** 2026-12-26  
**Decision owners:** OWNER

## Context

Bot Cloud currently uses one dedicated Master Bot WhatsApp Business number as the sender for BOT PRIVATE and BOT GRUP. The OWNER's personal WhatsApp identity is separate and is used to operate the Master Bot. The new OWN BOT option allows each USER to connect a WhatsApp number they own and use that number as an independent bot sender.

The architecture must not change the sender model of BOT PRIVATE or BOT GRUP. It must support multiple shared capability families while exposing only SHARED GRUP initially.

## Decision

1. Bot Cloud has three options: BOT PRIVATE, BOT GRUP, and OWN BOT.
2. BOT PRIVATE and BOT GRUP continue to use the platform-owned Master Bot WhatsApp number.
3. OWN BOT uses the USER's own WhatsApp number and an independent linked-device session.
4. Initial capacity is one OWN BOT number per USER. The USER may disconnect it at any time.
5. Pairing must be authorized by the actual owner of the WhatsApp number. A phone number supplied in a message is not proof of ownership.
6. The shared capability architecture supports both SHARED PRIVATE and SHARED GRUP as distinct capability families.
7. Initial release enables SHARED GRUP only. SHARED PRIVATE remains modeled but disabled until separately approved.
8. Shared capability implementations remain platform-managed and are invoked through permission-checked interfaces; they are not copied into each OWN BOT.
9. OWN BOT ownership, session state, provider identity, and lifecycle must be isolated per USER and must not share the Master Bot session.

## Consequences

### Positive

- Existing BOT PRIVATE and BOT GRUP sender behavior remains unchanged.
- USERs can operate a bot from their own WhatsApp number.
- Shared capability families can evolve independently from WhatsApp session lifecycle.
- SHARED PRIVATE can be enabled later without replacing the OWN BOT transport/session model.
- Ownership and session isolation become explicit architecture boundaries.

### Trade-offs and obligations

- The WhatsApp transport must support multiple independent linked-device sessions, not only the Master Bot session.
- The runtime needs per-session ownership, concurrency control, reconnect, disconnect, and recovery.
- Per-OWN-BOT auth state requires isolated encrypted persistence and key-management policy.
- Message routing must distinguish the Master Bot session from every OWN BOT session.
- Baileys is unofficial; applicable platform terms, legal obligations, and technical/security readiness must be addressed before production.
- The initial in-memory lifecycle implementation is not durable and must be replaced by an approved database repository before production use.

## Implementation boundary

This ADR authorizes development of the OWN BOT domain contract, shared capability catalog, tests, and later integration work. It does not claim that live multi-session pairing, persistence, production routing, or SHARED GRUP execution is complete.
