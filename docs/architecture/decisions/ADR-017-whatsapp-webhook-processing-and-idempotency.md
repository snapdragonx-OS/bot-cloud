# ADR-017 — WhatsApp Webhook Processing, Retry, and Idempotency

**Status:** PROPOSED — OWNER review and technical spike required  
**Date:** 2026-12-25  
**Version:** 0.1  
**Decision owner:** OWNER  
**Related decisions:** ADR-008 — BullMQ PostgreSQL Queue; ADR-012 — No Internal Conversation Archive; ADR-013 — Separate Master WhatsApp Sender and OWNER Identity; ADR-014 — Coexistence

## Context

Meta WhatsApp webhooks can be retried for up to seven days, may be duplicated, delayed, or delivered out of order. The webhook payload contains message content, but the OWNER has prohibited Bot Cloud from storing full inbound/outbound message bodies, complete webhook payloads, transcripts, or persistent conversational memory.

BullMQ's selected PostgreSQL backend persists job data. Full message bodies therefore cannot be placed in BullMQ jobs.

## Recommended design for validation

1. **Verify before processing:** Require HTTPS, validate X-Hub-Signature-256 against the raw request body and Meta App Secret, validate the webhook structure, and normalize only the fields needed by the current operation.
2. **Use official sender identity:** Resolve the sender using Meta's Business-Scoped User ID (BSUID), exposed in the WhatsApp webhook as contacts[].user_id and/or messages[].from_user_id when present. Treat phone-number fields as optional aliases; do not assume wa_id or from is always a phone number.
3. **Persist metadata only:** Maintain a metadata-only webhook/event ledger in Neon. Store a unique provider message/event identifier, event kind, sender identity reference, received/processed timestamps, processing state, attempt count, and relevant provider status identifiers. Never store the raw request body, text, media data, full contact object, or complete payload.
4. **Deduplicate:** Use stable Meta message IDs as unique keys for inbound messages. For outbound status events, key the metadata record by the relevant message ID, status, and recipient identity. Timestamp alone must not be used as the deduplication key or status-ordering mechanism.
5. **Track status progression:** Apply Meta's status progression rules so delayed webhook events cannot move a message backwards from a later status to an earlier status. Keep per-recipient status where Meta requires it.
6. **Process message content transiently:** For the first foundation implementation, prefer direct/synchronous processing in the API request path, keeping the message body only in request/process memory. Persist the metadata event state, then complete the reasoning/tool call and outbound API operation. Do not put message content in PostgreSQL-backed BullMQ jobs.
7. **Acknowledge safely:** Return 200 OK only after the event has been verified and safely accepted by the chosen processing path. During the technical spike, measure Meta delivery behavior and Hostless request handling for slow processing. Do not acknowledge an event merely because it was copied into a volatile in-memory queue unless the loss/replay behavior is explicitly tested.
8. **Retry and resume:** When a request is retried, use the provider message ID and metadata state to resume or recognize completed work. For an event that is still incomplete, the retried webhook supplies the message body again. Use processing leases or equivalent concurrency control to prevent duplicate workers from executing the same event concurrently.
9. **Idempotent tool execution:** Derive an idempotency key from the provider message ID and logical tool/action identifier. Tool implementations must reject duplicate execution where possible. Avoid repeating an external side effect if the prior outcome is ambiguous.
10. **Outbound ambiguity:** Store outbound provider message IDs and status metadata when available. If a send request times out with an unknown outcome, do not blindly retry in a way that can create duplicate messages; reconcile through subsequent status webhooks where possible.
11. **Escalate long-running operations:** If synchronous execution cannot complete within the webhook delivery constraints, evaluate a separately approved short-lived/ephemeral handoff with explicit TTL and failure handling. Do not silently add durable Redis/Valkey storage or persist message bodies in BullMQ/PostgreSQL.
12. **Operational alerts:** Alert on repeated failures, stale processing leases, old unprocessed metadata events, webhook signature failures, and outbound delivery failures. Logs and alerts must contain IDs/correlation metadata only, never message content or secrets.

## Why this is the initial recommendation

- It avoids adding a new queue datastore before real workload evidence requires one.
- The original WhatsApp message remains available to Bot Cloud during provider retries rather than being copied into a permanent internal archive.
- Durable records are limited to the metadata necessary for deduplication, status tracking, and operational diagnosis.
- The design can be expanded to an ephemeral handoff only if measured latency or workload requires it.

## Risks and trade-offs

- A long-running reasoning/tool operation may exceed webhook delivery or hosting request constraints.
- A transient process failure can require Meta to redeliver the webhook; the exact acknowledgement point must be tested.
- External side effects can be ambiguous when a provider timeout occurs after the provider accepted a request.
- No internal durable copy of message content means a message cannot be replayed from Bot Cloud after Meta stops retrying; this is an intentional data-minimization trade-off and must be reflected in monitoring and recovery procedures.

## Technical spike exit criteria

1. Verify Meta signature checks against real and tampered test payloads.
2. Demonstrate duplicate webhook delivery does not create duplicate tool side effects or duplicate outbound messages in normal retry scenarios.
3. Demonstrate delayed and out-of-order status events do not roll status backward.
4. Demonstrate a transient failure before acknowledgment results in safe redelivery/reprocessing.
5. Demonstrate a completed event is acknowledged on redelivery without repeating its tool actions.
6. Measure webhook duration, request limits, worker/API resource use, and throughput on Hostless.
7. Prove no message body or full webhook payload enters Neon application tables, BullMQ job data, application logs, traces, or error dumps.
8. Decide whether synchronous processing is sufficient or an ephemeral handoff needs a separate ADR and OWNER approval.

## Official references

- Meta WhatsApp webhooks: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview
- Meta Graph API webhook signature verification: https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- BullMQ PostgreSQL backend: https://docs.bullmq.io/guide/postgresql

## Approval

- **OWNER instruction:** On 2026-12-25, the OWNER delegated selection of an appropriate webhook retry/idempotency mechanism to the technical design, using the relevant technical information.
- **Recommendation status:** Proposed; synchronous/no-durable-body path must pass the technical spike before acceptance.
- **Implementation status:** NOT STARTED.
