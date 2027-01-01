# Active Session and Outbound Delivery Receipt Operations

**Date:** 2026-12-30  
**Decision coverage:** OD-003, OD-005, OD-019, OD-022, OD-024, PD-008, PD-010  
**Status:** Current operational reference; source behavior and configured CI reconciled at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338))

## 1. Active interaction context (OD-003)

BOT CLOUD preserves active interaction state across process restarts without storing conversational content.

### Persisted metadata

- `private_bot_sessions` stores the sender bot ID, USER account ID, selected local Image Tool, and creation/update timestamps.
- `pending_own_bot_interactions` stores only the pending action (`PAIRING_CODE` or `REVOKE_CONFIRM`) and, for revocation, the target OWN BOT ID.
- Both tables are scoped by sender bot and USER account. Their composite primary keys prevent duplicate logical rows for the same bot/account.
- USER account deletion cascades to the session tables and any outbound receipt linked to that account. OWN BOT revocation explicitly removes the revoked bot's private interaction rows and outbound receipts.

### Content that is never persisted

- WhatsApp message bodies or provider event payloads.
- Image bytes or other media.
- Image-generation prompts or other free-text inputs.
- Conversation transcripts or long-term conversational memory.

An active Image Tools session is restored to its selected tool and a fresh-input state. Previously submitted prompts/images are deliberately unavailable after restart; the user is informed and prompted to provide new input. A collage therefore starts again with no previously submitted images. This is not a session expiry: active metadata remains until the user cancels, the operation completes/fails, or the relevant account/bot lifecycle is deleted.

The system does not use an inactivity TTL for active sessions. Inbound message deduplication remains separate and in-memory under OD-018 / ADR-025; no inbound receipt or replay record is created.

### Operator checks

- Confirm one row at most for each `(bot_id, user_account_id)` in each active-session table.
- Confirm active rows contain only the metadata fields above.
- Confirm manual cancellation, operation completion/failure, account deletion, and OWN BOT revocation remove the applicable rows.
- Do not restore prompts, images, or message payloads from logs, queues, or alternate storage.

## 2. Outbound delivery receipts (OD-005)

A minimal receipt is initially recorded before the provider send method is invoked so an ambiguous outcome can be represented. If the initial receipt write fails, the send is not attempted. A confirmed successful outcome is removed from durable receipt storage; success history is not retained permanently.

### Stored metadata

- Local attempt ID and bot ID.
- Optional USER account association (for immediate deletion cascade), plus message type (`TEXT`, `BUTTONS`, `LIST`, `IMAGE`, or `DOCUMENT`).
- Provider message ID, once Baileys' send result or generated list message exposes it.
- Delivery status, numeric provider failure code when available, failure category, and timestamps.

Recipient identifiers and message content are not stored in the receipt table.

### Status meaning

| Status | Meaning |
|---|---|
| `UNKNOWN` | Default state. The delivery outcome has not been confirmed, including ambiguous transport/send failures. |
| `SERVER_ACK` | WhatsApp server acknowledgement only; this is not a delivered confirmation. |
| `DELIVERED` | Provider delivery acknowledgement/receipt was observed. |
| `READ` | Provider read receipt was observed. |
| `PLAYED` | Provider played receipt was observed. |
| `FAILED` | Provider explicitly reported a message delivery error. |

A resolved send promise alone does not mean the recipient received the message. A receipt remains `UNKNOWN` until an appropriate provider acknowledgement is observed. Late acknowledgements can update a stored receipt while the receipt remains available. Status transitions are monotonic and do not downgrade a confirmed delivery/read state. Once success is confirmed, the durable receipt is deleted.

### Failure and retry rules

- A transport exception after an outbound attempt begins is recorded as `UNKNOWN` unless the provider explicitly reports `FAILED`.
- Numeric provider error codes and a bounded error category are recorded when available; message content and raw provider payloads are excluded.
- Failures and status changes are written to application logs with attempt/bot/provider-message identifiers for operator diagnosis.
- No automatic retry, manual resend, or recovery action is provided for `FAILED` or `UNKNOWN` attempts.
- The system never reports `DELIVERED` based only on a successful local send call.

### Retention and revocation

- `SUCCESS` receipts are deleted after success is confirmed; they are not retained permanently.
- `FAILED` and `UNKNOWN` receipts are retained for a maximum of seven days, then deleted automatically.
- The registered retention cleanup runs hourly and deletes at most 1,000 receipt rows per batch, repeating on later runs until the eligible backlog is cleared.
- `UNKNOWN` retention is anchored to the local attempt/outcome timestamp used by the implementation; the implementation must preserve a clear, deterministic seven-day cutoff.
- OWN BOT revocation deletes that bot's outbound receipts immediately; revocation takes precedence over the ordinary TTL.
- Inbound message IDs/receipts are not written to this table.

## 3. Verification expectations

The repository CI suite verifies:
- Metadata-only active session restoration after a new service instance is created.
- Pending pairing-code and revocation-confirmation restoration after a service restart.
- Account-scoped persistence and foreign-key cascade deletion.
- Outbound attempt creation before sending, provider acknowledgement mapping, late receipt handling, and ambiguous failure remaining `UNKNOWN` without a second send attempt.
- Monotonic receipt status transitions and the SUCCESS deletion plus seven-day FAILED/UNKNOWN retention boundary, including hourly cleanup with a maximum batch of 1,000.

CI does not authorize live WhatsApp account testing or production rollout. Those remain separate OWNER-controlled verification activities.
