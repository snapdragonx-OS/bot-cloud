> **STATUS RECONCILIATION — 2027-01-01:** This plan records the original staged OWN BOT implementation approach and its early provider-neutral code slice. It is historical and must not be read as the current source status: persistent repository, Baileys pairing/runtime, encrypted auth state, and lifecycle code are now present. Current remaining implementation and verification items are tracked in [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md), especially DE-03, DE-09, and the separate external gates. Product semantics and exclusions below remain governed by approved product decisions.

# OWN BOT Implementation Plan

**Last updated:** 2026-12-26  
**Status:** Initial foundation implementation

## Workstreams

1. **Product contract** — three bot options, OWN BOT ownership, one number per USER, disconnect semantics.
2. **Capability model** — platform-managed SHARED PRIVATE and SHARED GRUP; SHARED GRUP enabled first.
3. **Pairing lifecycle** — pending pairing, provider-confirmed connected state, disconnect and revocation.
4. **Multi-session transport** — independent Baileys socket/session per OWN BOT with single-owner coordination.
5. **Persistence and security** — database repository, unique ownership constraints, encrypted auth-state storage, key management and rotation.
6. **Routing and execution** — inbound/outbound routing by receiving session, ownership authorization, shared group capability dispatch.
7. **Operations** — reconnect, health monitoring, observability without message content, support and recovery procedures.

## Delivery sequence

| Stage | Scope | Exit evidence |
|---|---|---|
| A | Product spec, ADR, requirements and traceability | Documentation cross-links and approved decision record |
| B | Provider-neutral domain contracts and tests | Unit tests for one-number limit, pairing confirmation, disconnect, capability availability |
| C | Durable repository and migrations | Database constraints and integration tests for uniqueness/tenant isolation |
| D | Multi-session Baileys adapter | Dedicated test numbers, pairing and disconnect tests, no production credentials |
| E | OWN BOT inbound/outbound routing | End-to-end tests proving per-session isolation and content-free persistence |
| F | SHARED GRUP integration | Group receive/send, capability authorization, ownership and abuse-control tests |
| G | Production readiness | Security review, platform/legal review, recovery runbook, operational monitoring |

## Current implementation notes

The first code slice is deliberately provider-neutral. It defines the OWN BOT lifecycle and capability availability without creating live WhatsApp sockets or persisting auth state. A repository interface is used so the in-memory tests do not become an accidental production storage decision.

## Out of scope for the first slice

- SHARED PRIVATE activation.
- Multi-number-per-user support.
- Automatic pairing without number-owner consent.
- Production Baileys session persistence or deployment.
- Paid plans, billing, quota charging, or other commercial workflows.
