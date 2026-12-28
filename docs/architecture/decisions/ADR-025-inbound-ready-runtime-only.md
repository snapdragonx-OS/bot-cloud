# ADR-025 — Inbound Message Acceptance Requires a Ready Runtime

- **Status:** APPROVED — final OWNER decision
- **Date:** 2026-12-29
- **Decision owner:** OWNER
- **Related:** ADR-018, ADR-022, ADR-012; G1-02, G1-07, G1-11; FR-015, NFR-006, INT-003

## Context

The previous G1-07 discussion considered durable metadata-only inbound message receipts in PostgreSQL to deduplicate events across restarts. The OWNER rejected that approach because it adds unnecessary internal database work and, more importantly, could allow an inbound message received while the server was unavailable to be processed after recovery.

The required operating rule is absolute: **SERVER HIDUP — BOT HIDUP; SERVER MATI — BOT MATI.** A message that arrives while the server or bot is unavailable is invalid for processing, not deferred work.

## Decision

1. **Ready-only acceptance.** An inbound WhatsApp message may enter the application processing pipeline only while the API process is alive, the relevant bot runtime is fully initialized, and its WhatsApp connection is in the required ready state.
2. **Unavailable means reject/ignore.** If the server is down, the API is shutting down, the bot is disconnected, the runtime is initializing/reconnecting, or readiness cannot be established, inbound events MUST be rejected/ignored. They MUST NOT be accepted for later execution.
3. **No deferred inbound work.** Do not enqueue inbound messages, persist inbound message receipts for later processing, create a pending inbox, replay missed messages, catch up after reconnect, or send a delayed response for a message received while unavailable.
4. **No database persistence for inbound deduplication.** Do not create or use a PostgreSQL table or durable BullMQ job to remember inbound message IDs for processing/idempotency across restarts. The proposed durable metadata-only inbound receipt design and its proposed retention schedule are rejected.
5. **No recovery replay.** After startup/restart/reconnect, the bot may process only messages that are demonstrably new and received after the runtime has become ready. Provider history-sync, offline backlog, and redelivered stale events MUST be ignored.
6. **Freshness boundary.** Establish a runtime-ready boundary for each process/socket generation. Reject events that predate that boundary, belong to an earlier connection generation, originate from history-sync/offline backlog, or cannot be proven to be new after readiness. If event timestamps or provider metadata are missing, malformed, or ambiguous, fail closed and ignore the event.
7. **Ephemeral deduplication only.** If duplicate suppression is needed while a runtime is ready, it may use bounded in-memory state scoped to the active process/socket generation. It MUST NOT be persisted to PostgreSQL or BullMQ. Resetting this ephemeral state on restart is acceptable; stale pre-ready events remain rejected by the freshness boundary.
8. **Apply consistently.** These rules apply to the Master Bot and every OWN BOT. There is no OWNER, USER, message-type, or reconnect exception.
9. **No promise of offline receipt.** Users may observe that the bot is silent while the server/bot is unavailable. The system does not promise to receive or process messages sent during that period. A user must send a new message after the bot is ready if they want it processed.

## Required implementation and verification

- Gate the earliest inbound event callback, before onboarding, identity enrollment, database writes, queue insertion, or other side effects.
- Track readiness and socket/process generation explicitly; clear readiness immediately on disconnect, shutdown, or loss of required dependencies.
- Verify Baileys history-sync and reconnect event behavior for the pinned version. Do not assume socket-open alone proves that an event is fresh.
- Add tests for server-down, bot-disconnected, initializing, reconnecting, shutdown, old-generation events, history-sync/offline backlog, missing timestamps, and events received after readiness.
- Prove that a message received while unavailable causes no database write, no queue job, no user enrollment, no tool execution, and no outbound response after recovery.
- Prove that a new message received after readiness is processed normally.
- Apply the same tests to Master Bot and OWN BOT inbound paths.
- Do not claim this behavior is implemented or verified until the tests and controlled non-production evidence pass.

## Supersession and authority

This ADR supersedes any conflicting proposal or wording that permits durable inbound event/idempotency receipts, cross-restart inbound deduplication, queueing, replay, or catch-up. In particular, it narrows the generic event-processing/idempotency language in ADR-018 and the metadata-only idempotency wording in ADR-022. ADR-012's prohibition on message archives remains unchanged. Outbound delivery receipts and metadata-only jobs for unrelated approved background work are not changed by this ADR.

This is a final OWNER decision. Engineering recommendations cannot weaken it. Any change requires a new explicit OWNER decision.

## Approval

- **OWNER approval:** Confirmed explicitly on 2026-12-29.
- **Decision:** Final; no further retention-period selection is required for inbound message receipts.


## OWNER clarification — command syntax never overrides online eligibility

The OWNER explicitly clarified that a syntactically valid command is **not** eligible for processing merely because it has the required prefix. For example, a group command such as `.gc close` is eligible only when it is newly received while the server and the relevant bot runtime are fully ONLINE and READY.

- A valid command sent while the server/runtime is OFFLINE, STARTING, STOPPING, disconnected, or otherwise not READY MUST be permanently ignored.
- Such a command MUST NOT be queued, replayed, caught up, or executed after the server/runtime becomes READY, even if Baileys redelivers the event after reconnect.
- Prefix validation (for example, requiring `.` in group chats) is an independent filter. It MUST NOT override the online/readiness gate.
- In group mode, a command MUST begin with the configured `.` prefix (for example, `.gc close` is a command candidate; `gc close` and ordinary chat are not). Group messages without `.` MUST be discarded as early as practical and MUST NOT be forwarded into command/business processing or have their message contents written to application logs. This prefix rule is only a command-format filter; it never overrides the online/readiness and freshness requirements.
- The same online-only eligibility rule applies to private chats, group chats, Master Bot, and every Owned Bot. The group prefix rule remains specific to group command handling and does not redefine private-chat behavior.

**Required invariant:** command syntax validity AND receipt during the active READY runtime are both required. If either condition is false or cannot be verified, do not dispatch the event.

This clarification is final and non-negotiable. It does not authorize offline receipt or deferred execution.
