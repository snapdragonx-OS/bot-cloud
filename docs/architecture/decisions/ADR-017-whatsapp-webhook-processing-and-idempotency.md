# ADR-017 — WhatsApp Webhook Processing, Retry, and Idempotency

**Status:** SUPERSEDED by ADR-018  
**Date:** 2026-12-25  
**Version:** 0.2 — historical technical proposal  
**Decision owner:** OWNER  
**Superseding decision:** [ADR-018 — Baileys Linked-Device WhatsApp Transport and Version Baseline](ADR-018-baileys-linked-device-transport.md)

## Historical context

This proposal described processing Meta WhatsApp Business Platform webhooks while avoiding durable storage of message bodies and complete webhook payloads. It proposed synchronous handling, metadata-only event records, webhook deduplication, and idempotent tool execution.

The OWNER subsequently selected Baileys as the primary WhatsApp transport. The active integration receives events through a Baileys socket connection, not through Meta webhooks.

## Superseding decision

ADR-018 defines the active transport and the corresponding Baileys event-processing, session, reconnect, and validation requirements.

The following Meta-specific mechanisms are no longer part of the selected integration:

- Meta webhook endpoint and callback verification.
- X-Hub-Signature-256 validation using a Meta App Secret.
- Meta webhook retry and acknowledgement handling.
- Meta webhook delivery-status event processing.
- Meta BSUID resolution from webhook payloads.
- Meta Graph API outbound messaging.

## Principles retained where applicable

The following constraints remain applicable to the Baileys event pipeline:

1. Do not persist inbound/outbound message bodies, full event objects, media payloads, transcripts, or persistent conversational memory.
2. Keep message content transient in process memory while the current operation is being handled.
3. Persist only justified provider event/message identifiers and operational metadata required for deduplication, idempotency, delivery diagnostics, and recovery.
4. Use stable event/message identifiers and logical action identifiers to prevent duplicate side effects.
5. Handle ambiguous outbound outcomes conservatively; do not blindly repeat an action that may already have succeeded.
6. Keep message bodies and sensitive credentials out of PostgreSQL/BullMQ job payloads, logs, traces, metrics labels, and error reports.

## Required validation

Use ADR-018 as the canonical validation checklist for:

- Baileys socket event processing and message identity normalization.
- Duplicate event and idempotent tool execution behavior.
- Reconnect, session recovery, and single-socket ownership.
- Outbound retry ambiguity and delivery-status interpretation where available.
- No message-content persistence or leakage into observability.
- Secure session/auth-state storage and revocation.

## Record preservation

This ADR is retained to preserve the earlier Meta webhook proposal. It is no longer an active design or implementation instruction.

## Implementation status

NOT APPLICABLE — superseded before implementation.
