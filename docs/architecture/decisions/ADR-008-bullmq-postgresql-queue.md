# ADR-008 — BullMQ 6.x with the Neon PostgreSQL Queue Backend

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md), [ADR-005 — Neon PostgreSQL Provider](ADR-005-neon-postgresql-provider.md), [ADR-006 — Drizzle ORM and node-postgres](ADR-006-drizzle-orm-postgresql.md), [ADR-007 — PostgreSQL 18 Baseline](ADR-007-postgresql-18-baseline.md), [ADR-012 — No Internal Conversation Archive](ADR-012-whatsapp-owned-message-content.md)  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)

## Context

Bot Cloud needs background processing for durable work that does not require the current WhatsApp message body. Expected job categories include scheduled platform maintenance, metadata-only reconciliation, and delayed tasks that can be executed from stable identifiers and approved persisted configuration. BullMQ is not the transport for live WhatsApp message content, message-dependent AI work, or message-body delivery/retry payloads; those remain in the synchronous in-memory request path defined by ADR-022.

The approved foundation already includes NestJS 12.x, Node.js 26 LTS, Neon PostgreSQL 18.x, and node-postgres (pg) through the Drizzle database stack. The queue decision should fit this foundation without adding an independent datastore unless measured workload requirements justify it. The OWNER has separately approved that Bot Cloud must not persist WhatsApp message bodies or conversation transcripts. Because the selected PostgreSQL backend persists queue job data, full message content must not be placed in BullMQ job payloads; see [ADR-012](ADR-012-whatsapp-owned-message-content.md).

BullMQ 6.x provides a PostgreSQL backend in addition to its Redis backend. The NestJS integration supports a configurable backend factory, including the PostgreSQL backend factory. The PostgreSQL backend uses PostgreSQL notifications to wake workers and maintains a dedicated listener connection.

Neon's pooled connection endpoint uses PgBouncer transaction mode. Session-dependent PostgreSQL functionality such as LISTEN / NOTIFY is not supported through that pooled endpoint, so the BullMQ PostgreSQL backend needs a direct connection.

## Constraints

- **Approved application stack:** NestJS 12.x, Node.js 26 LTS, PostgreSQL 18.x, and node-postgres (pg).
- **PostgreSQL compatibility:** BullMQ's PostgreSQL backend supports PostgreSQL 13+ (14+ recommended); PostgreSQL 18.x satisfies this baseline.
- **Connection mode:** BullMQ's PostgreSQL backend must use a direct, non-pooled Neon connection for LISTEN / NOTIFY.
- **Connection capacity:** Each PostgreSQL pool and dedicated listener consumes database connections. Pool sizes and listener counts must be bounded against the selected Neon compute's connection limit.
- **Data ownership:** BullMQ owns its internal bullmq schema and queue tables. They must not be managed as part of the application's Drizzle schema.
- **Reliability:** Durable metadata-only job processing is at least once; processors must be idempotent. This generic queue guarantee does not apply to inbound WhatsApp messages, which ADR-025 explicitly forbids from being queued, persisted as receipts, replayed, or caught up.
- **Message-content and inbound boundary:** Persisted BullMQ job payloads must not contain WhatsApp message bodies or complete provider event payloads. Under ADR-022 and ADR-025, inbound WhatsApp events are processed synchronously in API-process memory only after the server and relevant bot runtime are READY. They must never be placed in BullMQ, persisted as inbound receipts, replayed, caught up, or answered later. BullMQ jobs are limited to independently authorized background work unrelated to deferred inbound messages and must be executable from approved identifiers/metadata without the original inbound event.
- **Transaction boundary:** A BullMQ Queue.add() call does not participate in an application's Drizzle transaction. Critical business writes and follow-up scheduling need a transactional-outbox pattern.
- **Operational status:** The queue decision does not select the hosting provider, Neon compute size, worker topology, or production capacity targets.

## Options considered

| Option | Benefits | Costs / risks | Requirement fit |
|---|---|---|---|
| BullMQ 6.x with PostgreSQL backend on Neon | Reuses the approved database service and pg driver; avoids another datastore initially; supports the BullMQ queue API and NestJS integration. | Uses direct connections and dedicated listeners; lower throughput than Redis in BullMQ's comparative guidance; requires pool sizing, outbox design, and workload benchmarking. | Best fit for the initial foundation, subject to capacity validation. |
| BullMQ 6.x with Redis / Valkey | Mature Redis queue path and higher throughput potential; separates queue load from relational database load. | Adds another service, credentials, monitoring, cost, and operational concerns. Existing queued jobs do not automatically transfer when changing backends. | Valid fallback if measured workload needs a separate queue datastore. |
| Managed cloud queue | Can reduce queue infrastructure operations when a hosting provider is selected. | Introduces a provider-specific service and another integration/abstraction decision before the hosting environment is known. | Not selected for the initial foundation. |

## Decision

1. **Queue library:** Adopt BullMQ 6.x for background jobs.
2. **NestJS integration:** Adopt @nestjs/bullmq 12.x, aligned with the approved NestJS 12.x major line. Use its configurable backendFactory with BullMQ's PostgreSQL backend factory (createPostgresBackend).
3. **Initial queue backend:** Use BullMQ's PostgreSQL backend on the existing Neon PostgreSQL 18.x service. Do not add Redis or Valkey solely to support the initial queue.
4. **Connection endpoint:** Configure BullMQ with a direct, non-pooled Neon connection. Do not use the Neon pooled -pooler endpoint for the BullMQ PostgreSQL backend.
5. **Application database connections:** Drizzle application queries may continue to use Neon's pooled connection where appropriate. Drizzle Kit migrations continue to use a direct connection. Keep the pooled and direct connection strings in separate secrets.
6. **Connection management:** Bound every pg.Pool, account for dedicated PostgreSQL listener connections, and size total API/worker/queue connections against the actual Neon compute limit.
7. **Schema ownership:** Let BullMQ manage its internal bullmq schema. Do not create Drizzle models or application migrations for BullMQ's internal tables.
8. **Reliability:** Durable metadata-only job processors must be idempotent. Use a transactional outbox and stable internal operation/job identifiers wherever a business transaction must reliably schedule unrelated background work. Do not use inbound WhatsApp message IDs as durable job keys or receipts; ADR-025 prohibits durable inbound deduplication.
9. **Message-content boundary:** Persist only identifiers and approved operational metadata in queue jobs. Do not persist message bodies, media, prompts/responses, transcripts, or complete WhatsApp provider event payloads in BullMQ's PostgreSQL backend. Do not use BullMQ to defer or retry work that depends on transient inbound message content. A metadata-only job may initiate an outbound operation only when the required content can be reconstructed from independently authorized, approved platform configuration without storing or handing off the original message body. If an operation depends on transient message content and cannot complete in the synchronous path, stop and request a new OWNER decision.
10. **Inbound exclusion:** No inbound WhatsApp message, command, or provider event may be enqueued for later processing. Only events newly received while the server and relevant bot runtime are READY may enter the synchronous API path. This rule is defined by ADR-025 and is not changed by the generic BullMQ reliability/retry model.
11. **Fallback:** Redis 6.2+ compatible service or Valkey may be evaluated if benchmarks demonstrate that queue throughput, latency, or resource isolation is insufficient. A backend change requires an explicit migration plan; queued jobs are not automatically moved between backends.

## Rationale

- This choice aligns with the already-approved Neon PostgreSQL 18.x and node-postgres foundation.
- It avoids introducing a second persistent infrastructure service before real workload requirements and capacity are measured.
- BullMQ's PostgreSQL backend preserves the high-level Queue, Worker, QueueEvents, and FlowProducer programming model and is integrated through the NestJS BullMQ package.
- The direct-connection and listener requirements are understood and can be addressed through bounded pools and a deployment connection budget.
- Redis remains a credible fallback if actual throughput or resource-isolation needs outweigh the simplicity of reusing PostgreSQL.

## Consequences

- The initial queue datastore is Neon PostgreSQL; Redis/Valkey is not part of the initial required infrastructure.
- BullMQ's PostgreSQL backend requires direct database connections and dedicated listener capacity. Neon compute size and connection limits must be confirmed before production.
- Queue workloads compete with application database workloads for PostgreSQL resources. Representative performance and latency tests are mandatory before production.
- The PostgreSQL backend may deliver lower throughput than Redis for comparable workloads; the actual difference depends on job shape, concurrency, and network latency.
- Drizzle transactions and BullMQ queue insertion are separate operations. The application must use a transactional outbox for critical atomic business-work scheduling.
- Job handlers must safely handle retries and duplicate execution.
- Persisted queue payloads cannot be used as a message-content archive. Retry and asynchronous processing must not depend on persisted or separately handed-off message content. Any operation that requires the current message body must complete in the synchronous in-memory path; if it cannot, stop and request a new OWNER decision.
- If switching to Redis/Valkey later, plan to drain or explicitly transfer outstanding jobs; backend compatibility does not automatically migrate queued data.
- This ADR approves the technology choice, not production sizing, deployment topology, package patch versions, or implementation readiness.

## Validation plan

Before production:
1. Verify the exact stable compatible patch versions of BullMQ 6.x and @nestjs/bullmq 12.x during project bootstrap.
2. Run a technical integration test using Node.js 26, NestJS 12, and the approved PostgreSQL 18.x Neon environment.
3. Verify BullMQ connects successfully through Neon's direct URL and that worker wake-ups use LISTEN / NOTIFY.
4. Verify the pooled Neon endpoint is not used by the BullMQ PostgreSQL backend.
5. Calculate and test total pg.Pool connections and dedicated listeners across expected API, worker, queue, and event-listener processes; confirm adequate Neon connection headroom.
6. Test graceful worker startup/shutdown, retries, delayed metadata-only jobs, scheduling, duplicate delivery, and idempotent processing. Confirm no job depends on transient WhatsApp message content.
7. Verify persisted queue payloads contain no full WhatsApp message body or complete provider event object; document how message-dependent processing and retries work without durable content storage.
8. Implement and test the transactional-outbox relay for operations that require reliable follow-up jobs after a database commit.
9. Benchmark representative metadata-only scheduled tasks, reconciliation, and maintenance jobs under realistic concurrency. Do not include live message-body processing or message-dependent AI work in queue benchmarks. Compare with Redis/Valkey only if PostgreSQL-backed performance or resource contention is inadequate.
10. Test operational recovery, monitoring, queue backlog visibility, and failure handling before production deployment.

## Official references

- BullMQ PostgreSQL backend: https://docs.bullmq.io/guide/postgresql
- BullMQ NestJS integration: https://docs.bullmq.io/guide/nestjs
- BullMQ architecture: https://docs.bullmq.io/guide/architecture
- NestJS queues and PostgreSQL backend configuration: https://docs.nestjs.com/techniques/queues
- NestJS transactional outbox: https://docs.nestjs.com/reliability/outbox
- Neon connection pooling and transaction-mode limitations: https://neon.com/docs/connect/connection-pooling
- PostgreSQL 18 release notes: https://www.postgresql.org/docs/18/release.html

## Approval

- **OWNER approval:** Approved in project discussion on 2026-12-25 in response to the explicit decision to adopt BullMQ 6.x + @nestjs/bullmq 12.x using Neon PostgreSQL as the initial queue backend.
- **Implementation status (2027-01-01):** The Worker registry, BullMQ PostgreSQL backend integration, registered retention consumer, and bounded receipt/job retention cleanup are implemented in source. Configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). Production connection-capacity, representative workload, cross-instance overlap, and Hostless operational verification remain open.
