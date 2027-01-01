> **STATUS RECONCILIATION — 2027-01-01:** This baseline is a design record, not a current implementation checklist. Its initial recommendations and pre-implementation language are historical. Approved choices and implemented foundation components must not be treated as blocked or absent. Use [Development Implementation Backlog](../planning/development-implementation-backlog-2027-01-01.md) for current source status and exact-HEAD CI evidence; only the specific verification and approval gates listed there remain open.

# Foundation Engineering Baseline

**Document ID:** ENG-BASELINE-001  
**Status:** DRAFT — engineering baseline; selected toolchain decisions approved, validation pending  
**Version:** 0.1  
**Last updated:** 2026-12-26  
**Decision authority:** OWNER  
**Related:** ADR-001 through ADR-023; G0-05 through G0-18

## 1. Purpose and status

This document turns the approved product and architecture boundaries into an implementable foundation design. It is an engineering proposal, not a new product decision or blanket implementation authorization.

The approved workspace remains exactly the ADR-021 layout. The design below adds no workspace member and does not authorize BOT Private, BOT Grup, production WhatsApp pairing, or monetization.

Recommendations marked **PROPOSED — OWNER CONFIRMATION REQUIRED** remain open until explicitly approved. Other engineering details may be refined during implementation without changing approved product behavior.

## 2. TypeScript, JavaScript, and module format (G0-05)

### Recommendation

Adopt **ES modules (ESM)** for server-side workspaces and use Node-aware TypeScript compilation:

- Root package metadata declares `"type": "module"`; workspace packages publish ESM entry points through explicit `exports`.
- Server packages use TypeScript `module: "NodeNext"` and `moduleResolution: "NodeNext"`, with a shared strict base configuration.
- Relative imports in emitted server code use explicit `.js` specifiers so compiled output resolves under Node.js without bundler-only behavior.
- The Next.js website uses its framework-managed TypeScript configuration and bundler resolution; it does not inherit server emit settings blindly.
- Compile server applications/packages to JavaScript before runtime. Do not rely on Node's built-in type stripping as the production TypeScript build.
- Keep package boundaries explicit; do not use cross-workspace TypeScript path aliases that bypass package exports.
- Use strict type checking, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, and consistent declaration/output settings where appropriate.
- Pin compatible stable TypeScript and build-tool versions in the single root lockfile after a clean Windows + Node.js 26 compatibility spike.

### Why ESM

Node.js supports both ESM and CommonJS, but the selected modern stack includes ESM-first packages and NestJS 12's current generated ESM workflow. ESM avoids introducing a CommonJS compatibility layer into the server packages. Any dependency that is CommonJS-only must be isolated behind an adapter and tested.

**Acceptance evidence:** clean install; type-check; build all server workspaces; run API and worker from emitted output; verify package exports and runtime imports on Node.js 26; build the static website independently.

## 3. NestJS HTTP adapter (G0-06)

### Recommended choice: NestJS NodeAdapter

Use `@nestjs/platform-node` and NestJS `NodeAdapter`, provided the compatibility spike passes.

Rationale:
- NestJS recommends NodeAdapter for new applications starting with NestJS 12.3.
- It uses Node's native `node:http` stack and avoids carrying Express or Fastify when the application does not require their plugin ecosystems.
- NestJS documents Express-style request/response helpers and a migration path for common middleware.
- Bot Cloud's HTTP surface is an internal API/health boundary; it does not require Fastify-specific plugins or an Express-specific ecosystem by current approved scope.

Fallback rule: choose ExpressAdapter only if a required dependency or middleware cannot run correctly on NodeAdapter and no safe adapter-neutral alternative exists. Choose Fastify only if a measured requirement or required plugin justifies it. Do not add multiple HTTP adapters.

**OWNER APPROVED — ADR-023:** use NodeAdapter as the initial adapter. The compatibility spike remains mandatory and must cover body parsing/size limits, validation, error handling, health endpoints, request IDs, shutdown, and the actual middleware/dependency set.

## 4. Test, lint, and formatting toolchain (G0-07)

### Recommended baseline

| Concern | Recommendation | Boundary |
|---|---|---|
| Unit/integration/e2e test runner | Vitest | One test runner across server packages and website where practical |
| Nest test harness | `@nestjs/testing` | Keep Nest dependency-injection tests runner-agnostic |
| HTTP assertions | Supertest or NodeAdapter's supported injection facility | Select one path during the adapter spike; avoid duplicate test stacks |
| Type checking | TypeScript compiler (`tsc --noEmit`) | Independent of test execution |
| Lint | ESLint flat config + `typescript-eslint` | Type-aware rules only where their cost is justified |
| Formatting | Prettier | Formatting is separate from linting |
| Coverage | Vitest V8 coverage | Enforce thresholds only after a representative baseline is measured |

Vitest is recommended because current NestJS documentation supports it and new NestJS projects use it by default; it fits an ESM-first toolchain. The project should not adopt both Jest and Vitest. Use mocks/fakes for provider boundaries, deterministic fixtures for Baileys events, and real non-production Neon integration tests only where database behavior is under test.

Initial CI checks: lockfile integrity, format check, lint, TypeScript type-check, unit tests, integration tests that do not require production credentials, build, dependency/security audit. Live WhatsApp tests are isolated and must not run as ordinary pull-request CI.

**OWNER APPROVED — ADR-023:** use Vitest + `@nestjs/testing` + ESLint/typescript-eslint + Prettier with V8 coverage. Exact stable compatible patch versions are selected and pinned during bootstrap.

## 5. Runtime process responsibilities and lifecycle (G0-08)

The ADR-021 workspace layout is unchanged.

| Runtime artifact | Responsibility | Must not do |
|---|---|---|
| `apps/website` | Build a static public informational site | Run API routes, authentication, user dashboard, or private data operations |
| `apps/api` | NestJS HTTP/API boundary, Baileys socket ownership, synchronous in-memory event processing, OWNER/USER routing composition | Persist message bodies or host BullMQ worker execution |
| `apps/worker` | Execute durable BullMQ jobs whose payloads contain identifiers and approved metadata only | Own the Baileys socket or receive message bodies/media/transcripts |
| `packages/server-core` | Framework-neutral domain/application rules and authorization orchestration | Start servers, sockets, timers, or workers |
| `packages/contracts` | Runtime schemas and shared provider/domain contracts | Perform I/O or hold secrets |
| `packages/database` | Drizzled schema, migrations, repositories and database connection factories | Own provider SDK or product transport logic |
| `packages/config` | Typed environment schemas and validated configuration mapping | Store actual secret values |

### Lifecycle contract

- API startup validates configuration, opens only required dependencies, initializes the Baileys runtime behind the approved transport boundary, then reports readiness only when required dependencies are usable.
- API shutdown stops accepting new HTTP work, stops accepting new socket events, completes or safely abandons in-flight in-memory operations within a bounded grace period, closes the socket without intentionally logging out the linked device, and closes database/pool resources.
- Worker startup validates its own configuration and queue connectivity before readiness. Shutdown stops claiming new jobs, allows active metadata-only jobs to finish within a bounded grace period, then closes queue/listener/database connections.
- Liveness reports whether the process/event loop is alive. Readiness reports whether that process can safely accept its assigned work. Health output must not reveal credentials, JIDs, message text, or raw provider errors.
- Use structured shutdown signals (`SIGTERM`, `SIGINT`) and bounded timeouts. A forced termination is treated as a crash scenario in the synchronous-message reliability tests.
- The website is a static artifact and has no runtime health endpoint of its own.

## 6. Environment configuration and secrets (G0-09)

Use one validated configuration schema per runtime application, with shared primitives in `packages/config`. NestJS ConfigModule supports schema validation; Zod is the recommended schema library. Validate once at startup and fail fast for missing or malformed required values.

Configuration classes:
- Common: `NODE_ENV`, explicit deployment environment, `LOG_LEVEL`, `PORT` where applicable.
- API: pooled database URL, `OWNER_WHATSAPP_NUMBER`, `MASTER_BOT_WHATSAPP_NUMBER`, AI provider selector and provider settings, Master Bot runtime settings, auth-state encryption key reference/secret.
- Worker: direct BullMQ PostgreSQL URL, bounded pool settings, worker concurrency, shutdown grace period.
- Migration command: direct database URL and explicit target environment; migration credentials must not be available to ordinary runtime processes unless required.
- Website: public build-time variables only; never inject server secrets into the static bundle.

Rules:
- Keep local, automated-test, staging/test, and production configuration boundaries explicit. Per OD-007, the Owner selected one shared auth-state encryption key across environments; do not silently substitute per-environment keys. Restrict access to the shared key and document its larger compromise blast radius. Other credentials remain environment-scoped.
- Commit only placeholder examples. Actual local environment files are ignored by Git.
- Hostless Secrets/environment variables are the deployment secret source under ADR-009; do not add a separate secret manager without a new decision.
- Never log environment dumps, secret values, connection strings, auth state, raw event payloads, or message content.
- Use distinct pooled and direct Neon connection strings. Ordinary short queries may use the pooled URL; Drizzle migrations and BullMQ PostgreSQL backend use direct connections because BullMQ needs a persistent LISTEN connection.
- Do not load production WhatsApp credentials or auth state in development, tests, or PR CI.

## 7. Identity and minimum data model (G0-12 / G0-13)

The following is a **minimum logical model proposal**, not a finalized physical schema:

1. **Account** — stable internal ID, role (`OWNER` or `USER`), lifecycle status, created/updated timestamps. Enforce one active OWNER identity at the database boundary.
2. **WhatsAppIdentity** — account ID, provider, identifier type (`JID` or `LID`), exact provider identifier, normalized comparison key only where normalization is proven safe, verification/source metadata, timestamps. Enforce unique provider + identifier type + exact identifier.
3. **IdentityAlias** — optional phone-number alias or other explicitly validated alias linked to a canonical WhatsAppIdentity; never use a phone number as the sole account key.
4. **MasterBotConnection** — environment-scoped connection identity, state/status, last transition metadata, and a reference to protected auth-state storage. Never store plaintext session keys in this table.
5. **VirtualBotConfiguration** — owner USER account, configuration status, version, and minimal routing/configuration metadata. Enforce ownership and tenant boundaries.
7. **OutboundDeliveryReceipt** — internal operation/idempotency ID, provider message ID when returned, status, attempt metadata, and timestamps. No rendered message body.

The exact Baileys JID/LID event forms and identity transitions must be validated with pinned-version fixtures before physical schema finalization. Do not assume all identity forms are interchangeable or that a phone alias is always present.

Database safeguards:
- Use foreign keys, unique constraints, check constraints, and indexes for identity and ownership invariants.
- Every USER-owned row must be scoped by owner/account ID; repository APIs must require that scope rather than relying on callers to remember it.
- Add negative tests proving USER A cannot read or mutate USER B's configuration and a USER cannot invoke OWNER-only operations.
- Keep provider identifiers and operational metadata classified as potentially personal data; include them in the data inventory and retention proposal.

## 8. OWNER identity and recovery (G0-10)

The deployment environment is the source of truth:

- `OWNER_WHATSAPP_NUMBER` identifies the single OWNER.
- `MASTER_BOT_WHATSAPP_NUMBER` identifies the Master Bot sender.
- Validate both values at startup and normalize them to the agreed international number format.
- Only the configured OWNER number receives the OWNER interaction path and may authorize OWNER-level recovery.
- To change either number, update the deployment environment and redeploy.
- Do not implement a one-time OWNER bootstrap secret, first-sender claim, recovery portal, passkey, recovery code, or separate out-of-band proof workflow.

This is intentionally a simple WhatsApp-only operating model. Operators and developers cannot independently authorize OWNER actions or recovery. See ADR-022.

## 9. Synchronous message path and metadata-only queue (G0-15 / G0-16)

### Inbound path

`Baileys event -> server/runtime READY + active socket-generation/freshness gate -> early event filter -> resolve OWNER/USER -> process current content in memory -> authorize tool -> execute -> send response`. For group chats, ordinary non-command messages that do not begin with `.` are discarded before identity lookup/business processing and are not logged with message content. This prefix rule is group-specific; private-chat behavior remains governed by its own approved flow.

Per ADR-025, reject events before identity enrollment, database writes, queue insertion, or other side effects whenever the server/bot is not ready or freshness cannot be proven. A command's syntax or `.` prefix never overrides this rule: a command sent while OFFLINE, STARTING, STOPPING, disconnected, or not READY is permanently invalid, including after Baileys redelivery/reconnect. Never queue, persist as an inbound receipt, replay, catch up, or answer later an event received during downtime/disconnection. Optional duplicate suppression while READY is bounded in-memory only and scoped to the active process/socket generation.

The message body and complete provider event object remain transient in the API process. They are not written to PostgreSQL, BullMQ, logs, traces, metrics labels, error reports, or a separate ephemeral content store.

### BullMQ job taxonomy proposal

Only use job types that can execute from IDs and approved metadata, for example:
- `delivery-status-recording`: internal delivery operation ID and bounded status metadata only. Per OD-005, outbound sends must not be automatically retried. Reconciliation may clarify status but must not resend; manual recovery remains undefined and cannot be invented.
- `scheduled-operation`: scheduled operation ID and due-time metadata; the worker loads only approved configuration/state needed for the operation.
- `provider-session-maintenance`: connection ID and maintenance action enum; never auth-state bytes.
- `metadata-cleanup`: bounded record category and cutoff metadata, subject to the separately approved retention schedule.

Each job type must have a strict runtime schema and allowlisted fields. Reject unknown keys and nested arbitrary objects. Persist only job IDs, type, state, retry metadata, and allowlisted payload fields. Processors must be idempotent. Use a transactional outbox for business transactions that must reliably schedule metadata-only follow-up work; do not write BullMQ internal tables directly.

### Outbound delivery policy (OD-005)

The Owner selected no automatic retry for outbound WhatsApp delivery. Record a content-free delivery outcome and surface every failure. Use `UNKNOWN` when the transport result cannot be established; never report success without provider confirmation. Do not automatically resend after timeout or ambiguous outcomes. Manual resend/recovery is not defined and requires a separate Owner decision before implementation.

### Reliability constraint requiring explicit acceptance evidence

Synchronous in-memory processing deliberately trades durable message-content recovery for the approved no-message-archive boundary. If the API process crashes after receiving a message but before completing the operation, the content may be lost and the operation may need to be retried by the sender. If an outbound send succeeds but the process crashes before recording its receipt, delivery may be ambiguous. The system must not solve these cases by silently persisting message content.

The technical spike must measure:
- event-to-ack latency and memory limits;
- process crash/restart during each processing stage;
- reconnect and provider redelivery behavior;
- duplicate events received while READY (memory-only suppression) and stale/out-of-order events rejected before dispatch;
- tool side effects under replay;
- outbound send timeout/ambiguous result reconciliation;
- behavior when a sender must retry manually.

If the required reliability cannot be achieved within the approved boundary, stop and present the measured trade-off and a separately reviewed alternative. No ephemeral message-body handoff is permitted under ADR-022 without a new OWNER decision.

## 10. Security baseline proposal (G0-17)

Create a concise threat model covering at least:
- OWNER bootstrap theft, brute force, replay, race conditions, and recovery abuse;
- unauthorized OWNER/USER commands and role confusion;
- cross-USER data access and insecure direct object references;
- JID/LID alias collision, reassignment, and identity spoofing;
- Baileys auth-state/session key theft and unauthorized linked-device access;
- malicious or malformed provider events and oversized payloads;
- AI tool-selection prompt injection and unauthorized side effects;
- secret leakage through logs, traces, CI artifacts, source maps, and errors;
- queue payload injection, duplicate job execution, and retry abuse;
- denial of service, rate abuse, and resource exhaustion.

Foundational controls:
- server-side authorization on every operation; deny by default;
- strict runtime schemas at transport, tool, configuration, and job boundaries;
- tenant scoping in repository interfaces and database constraints;
- constant-time secret comparison, one-time atomic bootstrap, rate limiting, and generic failure responses;
- encrypted Baileys auth-state at rest with keys held separately in Hostless Secrets; least-privilege runtime access;
- content-free structured logs and traces with correlation IDs;
- dependency lockfile, automated dependency/security scanning, minimal CI token permissions, and protected deployment secrets;
- idempotency for authorized tool side effects and unrelated durable metadata-only jobs; inbound event eligibility is controlled by ADR-025 freshness/readiness rejection, not durable receipts or cross-restart idempotency;
- no production credentials in local/test/PR environments.

Security review must produce testable SEC requirements and negative tests. Any decision to accept a material residual risk remains OWNER-only.

## 11. Requirements and traceability (G0-18)

Expand the Requirements Register into atomic requirements grouped by:
- runtime and process lifecycle;
- configuration and secret handling;
- OWNER bootstrap and recovery;
- identity and role routing;
- data minimization and metadata retention;
- synchronous online-only inbound processing and readiness/freshness enforcement;
- metadata-only queue jobs;
- tenant isolation and authorization;
- security and observability;
- CI/CD and environment separation.

Each requirement must include stable ID, normative MUST/SHOULD statement, source decision, owner, status, and observable acceptance criteria. Map every requirement to one or more automated tests or an explicitly documented manual verification. No requirement may be marked complete based only on a design statement.

## 12. Remaining OWNER decisions

1. Review the metadata inventory and proposed retention schedule separately; no retention period is approved by this document.
2. Accept or reject the measured reliability trade-off of synchronous in-memory message processing after the crash/reconnect/outbound ambiguity spike.

OWNER identity and recovery authorization are settled: `OWNER_WHATSAPP_NUMBER` is authoritative, only that configured number may authorize recovery, and a number change requires deployment configuration update and redeployment. No separate recovery authentication system or operator authorization process is required.

G0-06 and G0-07 are approved at decision level under ADR-023; compatibility evidence remains required. Until the remaining items have the required evidence/approval, their respective gates remain open.

## 13. Primary technical references

- Node.js release status and LTS policy: https://nodejs.org/en/about/previous-releases
- Node.js package/module behavior: https://nodejs.org/api/packages.html
- TypeScript Node-aware module resolution: https://www.typescriptlang.org/tsconfig/moduleResolution
- NestJS HTTP adapter guidance and NodeAdapter recommendation (v12.3+): https://docs.nestjs.com/techniques/performance
- NestJS testing guidance and Vitest integration: https://docs.nestjs.com/fundamentals/testing
- NestJS configuration and schema validation: https://docs.nestjs.com/techniques/configuration
- Vitest installation and runtime requirements: https://vitest.dev/guide/
- typescript-eslint flat-config setup: https://typescript-eslint.io/docs/
- ESLint setup: https://eslint.org/docs/latest/use/getting-started
- Neon pooled/direct connection guidance: https://neon.com/docs/connect/connection-pooling
- BullMQ PostgreSQL backend and LISTEN/NOTIFY behavior: https://docs.bullmq.io/guide/postgresql


The HTTP adapter and quality toolchain recommendations in this document were approved by the OWNER in ADR-023 on 2026-12-26. This supersedes the prior pending-approval wording; implementation validation remains outstanding.

### Inbound availability boundary (ADR-025 — final OWNER decision)

The inbound callback must enforce the readiness/freshness gate before any application side effect. A process/socket generation gets a new ready boundary; events from prior generations, history-sync/offline backlog, or ambiguous timestamps are rejected. Server unavailable means bot unavailable: messages during that interval are invalid permanently and cannot be recovered after startup/reconnect. This rule applies to Master Bot and all OWN BOTs.
