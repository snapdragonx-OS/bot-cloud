# ADR-012 — WhatsApp-Owned Message Content; No Internal Conversation Archive

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related product decisions:** [PD-008 — Message-content and conversation-history minimization](../../product/decisions.md), [PD-010 — Bot Cloud is not an AI chatbot product](../../product/decisions.md)  
**Related architecture decisions:** [ADR-008 — BullMQ PostgreSQL Queue](ADR-008-bullmq-postgresql-queue.md), [ADR-011 — WhatsApp Operations and Dashboard-Only Web](ADR-011-whatsapp-operations-dashboard-only.md)

## Context

The OWNER clarified that Bot Cloud is **not an AI chatbot product**. WhatsApp is the operational messaging surface, and Bot Cloud does not need to create a second archive of the user's inbound and outbound messages. The user-facing message history remains within WhatsApp's own experience; Bot Cloud should handle message content only as needed to perform the platform's approved operations.

The initial queue choice uses BullMQ with PostgreSQL as its backend. Queue job data is persisted by that backend, so placing full WhatsApp message bodies or provider event payloads into queue jobs would indirectly store message content in the platform database. The same data-minimization rule must apply to logs, traces, and error reporting.

## Decision

1. **No AI-chatbot framing:** Bot Cloud must not be architected or described as a conversation-first AI chatbot product.
2. **No internal transcript archive:** Do not create a durable conversation-history store or persistent conversational-memory subsystem for accumulating WhatsApp chats.
3. **No message-body persistence:** Do not persist inbound or outbound WhatsApp message content or full conversation transcripts in Bot Cloud's application database.
4. **Transient processing only:** Message content may be handled transiently when required to process a currently received event and produce the corresponding operation. Transient handling does not authorize durable retention.
5. **No payload leakage through infrastructure:** Do not place full message bodies or complete provider event payloads in persisted BullMQ PostgreSQL job payloads, application logs, traces, metrics labels, error dumps, or diagnostic exports.
6. **Minimum platform metadata only:** Persistent database records may include account and identity relationships, bot configuration, ownership and routing references, outbound delivery outcomes, usage counters, and justified security/operational metadata. Inbound WhatsApp message IDs, event receipts, and inbound idempotency records are explicitly prohibited by ADR-025, even when content-free.
7. **WhatsApp remains the message-history surface:** Bot Cloud must not mirror message history into its own database. Do not assume that historical messages can be fetched from the WhatsApp transport unless a separately validated official capability establishes that.
8. **Inbound processing is online-only and synchronous:** The current inbound event must be processed synchronously in API-process memory only after the server and relevant bot runtime are fully ONLINE and READY. Under ADR-025, never enqueue, persist, hand off, replay, catch up, or answer later an inbound message received while unavailable. BullMQ remains limited to independently authorized metadata-only background jobs unrelated to deferred inbound messages; outbound delivery behavior is governed separately by OD-005.

## Consequences

- PostgreSQL remains the system of record for platform configuration, identity, ownership, routing, and justified operational metadata—not a message archive.
- There is no foundation requirement to implement chat transcript storage or conversational memory.
- Queue jobs and observability systems must be content-minimized by design, not merely by convention.
- Inbound WhatsApp events do not flow through a worker or asynchronous handoff. The earliest transport callback enforces ADR-025; only currently eligible events enter the synchronous in-memory path. Outbound delivery behavior is governed separately by OD-005.
- Metadata fields and their retention periods still require a documented inventory and OWNER review.
- This decision does not define user-facing BOT Private or BOT Grup features.

## Validation requirements

Before the Foundation Readiness Gate:

1. Review database schemas and migrations to ensure no message-body or conversation-transcript storage is introduced.
2. Verify persisted BullMQ job data contains no full inbound/outbound message body or complete provider event object.
3. Verify application logs, traces, metrics, and error reports do not record message content or complete provider event payloads.
4. Demonstrate a repeatable Baileys linked-device test flow that accepts only a new event received after the server and relevant runtime are READY, processes it synchronously, and delivers the required outbound response without creating a durable internal copy of the message content.
5. Document the synchronous online-only inbound path, freshness/reconnect rejection, failure modes, and any independently justified operational metadata. Do not design an inbound handoff or replay mechanism.
6. Document each retained metadata field, its purpose, access boundary, and retention period.

## Approval

- **OWNER approval:** The OWNER clarified on 2026-12-25 that Bot Cloud is not an AI chatbot and that inbound/outbound message content does not need to be stored in the internal database because WhatsApp already provides the message mechanism/history.
- **Implementation status:** NOT STARTED.
