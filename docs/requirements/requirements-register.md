# Requirements Register

**Status:** IN REVIEW — approved foundation constraints registered; detailed technical requirements remain in progress  
**Last updated:** 2026-12-26

This file is the central index of requirements. Detailed requirements may later be grouped into separate files by domain, but each ID must appear here with a link to its canonical specification.

## Business requirements

No BR items have been approved yet.

## Functional requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| FR-001 | One-time OWNER bootstrap | The system MUST accept OWNER bootstrap only through a server-side one-time secret configured outside source control, and MUST atomically consume and disable the secret after successful OWNER enrollment. | OWNER decision 2026-12-26; ADR-022 | APPROVED | A valid secret succeeds once; concurrent/replayed attempts fail; secret is absent from logs, responses, browser bundles, and repository. |
| FR-002 | Synchronous message processing | The API MUST process current WhatsApp message content synchronously in process memory; the durable queue MUST NOT be used to transport message bodies. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Tests show message content remains in memory for the active request and is absent from persisted jobs/database/telemetry. |
| FR-003 | Isolated WhatsApp testing | WhatsApp integration tests MUST use a dedicated test account/number and isolated auth state; production session credentials MUST NOT be loaded in development or test. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Environment validation rejects production credentials in non-production; test and production auth stores are distinct. |
| FR-004 | CI/CD responsibility split | Pull-request verification MUST run through GitHub Actions; Hostless MUST remain the deployment/CD authority. | OWNER decision 2026-12-26; ADR-022 | APPROVED | PR checks run in GitHub Actions and deployment is triggered only through the approved Hostless path. |

## Non-functional requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| NFR-001 | No durable message content | No inbound/outbound message body, media payload, transcript, prompt/response history, or complete provider event object may be persisted in PostgreSQL, BullMQ job data, logs, traces, or error reports. | PD-008, PD-010, ADR-012, ADR-022 | APPROVED | Automated tests and seeded canary strings confirm absence from durable stores and observability output. |
| NFR-002 | Workspace dependency direction | Applications may depend on packages; packages MUST NOT depend on applications; circular workspace dependencies are prohibited. | ADR-021 | APPROVED | Dependency graph check/build validation finds no forbidden or circular imports. |

## Data requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| DATA-001 | Message content exclusion | The platform MUST NOT persist inbound/outbound message bodies, media content, complete provider event payloads, transcripts, or persistent conversational memory. | PD-008, PD-010, ADR-012 | APPROVED | Schema, queue, logging, tracing, and error-reporting tests demonstrate content exclusion. |
| DATA-002 | Metadata purpose and retention inventory | Every durable metadata field MUST have a documented purpose, access boundary, sensitivity classification, and proposed retention/deletion rule before production use. | OWNER decision 2026-12-26; ADR-022 | IN REVIEW | Data inventory reviewed by engineering/security and separately approved by OWNER; no unapproved retention period is applied. |

## Security requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| SEC-001 | OWNER bootstrap secret protection | The OWNER bootstrap secret MUST be server-side only, injected through environment configuration, excluded from source control and observability, and invalidated atomically after use. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Static scan and runtime tests verify secret isolation, one-time use, and replay rejection. |
| SEC-002 | Test/production credential isolation | Production WhatsApp credentials and auth state MUST NOT be accessible to development or test workloads. | OWNER decision 2026-12-26; ADR-022 | APPROVED | Configuration and access tests prove environment isolation. |

## Integration requirements

| ID | Title | Requirement | Source | Status | Acceptance criteria |
|---|---|---|---|---|---|
| INT-001 | Baileys test isolation | The Baileys integration test MUST use a dedicated test WhatsApp Business account/number, separate from production Master Bot credentials and auth state. | ADR-018; OWNER decision 2026-12-26; ADR-022 | APPROVED | A test pairing is completed without reading or writing production credentials. |
| INT-002 | Synchronous inbound event path | The initial live-message path MUST keep message content in process memory and MUST NOT enqueue it in durable BullMQ jobs. | ADR-018; OWNER decision 2026-12-26; ADR-022 | APPROVED | Integration test inspects persisted queue data and confirms content-free metadata only. |

Baileys policy/compliance, pairing, encrypted auth-state, JID/LID mapping, reconnect behavior, idempotency, group capabilities, and runtime compatibility remain technical/production validation gates.

## Requirement record format

For each new requirement, capture:

| Field | Description |
|---|---|
| ID | Stable requirement ID, such as FR-001. |
| Title | Short, specific name. |
| Requirement statement | One clear, testable obligation. |
| Rationale | Why it is required. |
| Source | Related PD, approved specification, or verified external constraint. |
| Owner | OWNER or responsible system component. |
| Priority | Must-have, should-have, or could-have, approved by OWNER. |
| Status | DRAFT, IN REVIEW, APPROVED, BLOCKED, or SUPERSEDED. |
| Acceptance criteria | How compliance will be verified. |
| Canonical specification | The document that defines full behavior. |
