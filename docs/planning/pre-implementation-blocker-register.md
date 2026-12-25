# Pre-Implementation Blocker Register

**Document ID:** REG-PREIMPL-001  
**Status:** DRAFT — repository audit findings; OWNER review pending  
**Version:** 0.1  
**Last updated:** 2026-12-25  
**Decision authority:** OWNER  
**Related records:** ADR-001 through ADR-013, [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md), [Open Questions](open-questions.md), [Requirements Register](../requirements/requirements-register.md)

## 1. Purpose

This register consolidates unresolved decisions, technical validations, and readiness evidence that must be addressed before Bot Cloud progresses into foundation implementation and integration.

It is intentionally broader than a list of choices for the OWNER. Some items require an explicit OWNER decision; others require engineering research, a compatibility spike, account setup, or test evidence. A technical unknown must not automatically be turned into a product decision.

This register does not approve any new product behavior, change existing ADRs, or authorize source-code implementation.

## 2. Current approved boundaries

The following are treated as established inputs to this register:

- Bot Cloud is not an AI chatbot product.
- Bot Cloud must not persist inbound/outbound WhatsApp message bodies, full webhook payloads, conversation transcripts, or persistent conversational memory.
- One dedicated Master Bot WhatsApp Business Number is the platform-wide sender, connected through Meta's official WhatsApp Business Platform Cloud API.
- The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot.
- The OWNER identity is stored as a validated application identity; it is not hardcoded in source code and is not the Cloud API sender.
- USERs use their own WhatsApp identities but do not receive independent Bot Cloud sender numbers or WhatsApp accounts.
- Product roles are OWNER and USER only.
- WhatsApp is the product operations channel; the initial web application is dashboard-only.
- Foundation work must precede BOT Private, BOT Grup, and other product-feature implementation.
- The approved technical stack is recorded in ADR-001 through ADR-013. Approval of a technology does not mean its integration has already passed validation.

## 3. Gate definitions

The register separates four gates to avoid blocking all engineering on future product decisions.

### Gate G0 — Before the first foundation source-code bootstrap

All G0 blockers must be resolved or explicitly accepted as documented implementation constraints before creating application source code.

### Gate G1 — Before the first real Meta WhatsApp integration test

All G1 blockers must be resolved enough to safely register/use a test number, receive webhooks, identify senders, and send a controlled test response.

### Gate G2 — Before Foundation Readiness Gate acceptance

G2 items require implemented controls, test evidence, operational runbooks, and OWNER acceptance. A decision alone is not evidence of readiness.

### Gate G3 — Before public product launch or feature-specific implementation

G3 items concern legal/commercial readiness or product behavior that is intentionally deferred. They do not block foundation bootstrap unless the scope changes.

## 4. G0 — Must resolve before foundation source-code bootstrap

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G0-01 | Bootstrap authorization | The repository roadmap says no application code starts until the OWNER explicitly authorizes foundation bootstrap. That explicit authorization has not yet been recorded. | A dated approval defining exactly which foundation shells and technical tests may be implemented, and explicitly excluding product features. | OWNER decision |
| G0-02 | Package manager | npm is available in the OWNER's environment, while pnpm is a proposal in the technology evaluation. The selected package manager is not approved. | Select npm Workspaces or pnpm Workspaces; record rationale, version pinning, lockfile policy, and install commands. | OWNER decision |
| G0-03 | Workspace/build orchestration | pnpm + Turborepo is only proposed. It is unclear whether a task orchestrator is needed at the initial repository size. | Approve the workspace layout and whether Turborepo or plain package-manager scripts will orchestrate builds and tests. | OWNER decision + engineering evaluation |
| G0-04 | Repository structure | The proposed apps/packages layout is not yet approved or tested. | Final directory tree, ownership of shared packages, import/dependency direction, and build order. | Engineering proposal; OWNER approval |
| G0-05 | TypeScript and module format | ESM/CommonJS boundaries, module resolution, compiler targets, path aliases, build output, and package export conventions are not fully specified across Next.js, NestJS, and worker packages. | Compatible shared TypeScript configuration and proof that all three app processes build and run on Node.js 26. | Technical validation |
| G0-06 | NestJS HTTP adapter | The technology evaluation lists NodeAdapter as proposed, not approved. The exact NestJS 12.x minor version and adapter package have not been selected or tested. | Select ExpressAdapter, FastifyAdapter, or NodeAdapter after a minimal compatibility/performance spike; pin the compatible NestJS packages. | OWNER decision after technical evaluation |
| G0-07 | Test/lint/format standards | The test runner, assertion/mocking tools, lint configuration, formatter, coverage policy, and minimum CI checks are not selected. | Standard toolchain and repeatable local commands for format, lint, type-check, unit tests, integration tests, and build. | OWNER decision after technical evaluation |
| G0-08 | Process boundaries | Dashboard, API/webhook, and worker are planned, but startup contracts, ports, process ownership, shared packages, shutdown behavior, and health endpoints are not defined. | Process responsibility map and start/stop/health contract for each process. | Engineering design |
| G0-09 | Configuration contract | Environment-variable schemas, which service consumes each variable, required/optional settings, local/test/production separation, and startup validation are not finalized. | Typed configuration inventory, safe placeholder example files, per-service variable map, and fail-fast validation rules. | Engineering design |
| G0-10 | OWNER bootstrap | The OWNER identity must not be hardcoded, but the secure first-time enrollment method is not selected. An arbitrary first WhatsApp sender must never be able to claim OWNER. | One-time, verifiable bootstrap procedure; proof of control; disablement after enrollment; recovery and number-change path. | OWNER decision + security design |
| G0-11 | USER enrollment baseline | The first-contact onboarding exists, but it is not decided whether a new WhatsApp sender automatically becomes a USER, requires verification, or requires OWNER approval. A minimum account enrollment rule is needed before identity records can be safely modeled. | Minimal account-creation, verification, pending/active/blocked state, and duplicate-identity rules. Do not define product feature behavior here. | OWNER decision |
| G0-12 | Identity model | The canonical WhatsApp sender identifier, phone-number alias behavior, possible multiple identities per account, and identity-change handling are not specified. | Identity schema and mapping rules based on verified current Meta webhook fields; include uniqueness, linking, replacement, and audit rules. | Technical research + OWNER decision |
| G0-13 | Minimum database model | OWNER, USER, WhatsApp identity, Master Bot connection, virtual bot configuration, and operational metadata entities are not yet designed. | Minimal ERD/data dictionary with ownership relationships, uniqueness, constraints, indexes, migration ownership, and tenant-isolation strategy. | Engineering design + OWNER review |
| G0-14 | Data inventory and retention | The no-message-storage rule is approved, but exact allowed metadata fields and retention periods are not. | Field-level data inventory: purpose, source, sensitivity, retention, access boundary, and deletion rule. Include webhook event IDs, provider message IDs, status metadata, security records, and logs where justified. | OWNER decision + privacy/security review |
| G0-15 | Message-processing boundary | A synchronous versus transient asynchronous processing design has not been selected. The design must handle webhook acknowledgement, provider retries, duplicate events, process crashes, and outbound failures without durable message-body storage. | Architecture decision and failure-mode tests proving message bodies are transient and are not written into PostgreSQL, BullMQ job data, logs, traces, or error reports. | Technical spike + OWNER approval |
| G0-16 | Queue responsibility | BullMQ with PostgreSQL is approved as a technology choice, but it is not established which foundation jobs actually need it. Full WhatsApp message bodies cannot be placed in its persisted jobs. | Explicit job taxonomy: durable metadata-only jobs, direct/synchronous message processing, and any separately approved ephemeral handoff. Confirm that BullMQ's role remains justified. | Technical validation |
| G0-17 | Security baseline | Authentication of Meta webhook events, authorization of OWNER/USER actions, tenant-isolation enforcement, abuse limits, and sensitive-data handling are not yet expressed as testable requirements. | Foundational threat model and approved SEC requirements with negative tests. | Security design + OWNER review |
| G0-18 | Foundation requirements | The Requirements Register contains no approved BR, FR, NFR, DATA, SEC, or INT records. | Atomic, testable foundation requirements with IDs, sources, priorities, acceptance criteria, and links to tests. | OWNER approval |

## 5. G1 — Must resolve before a real WhatsApp integration test

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G1-01 | Master Bot number mode | It is not yet explicit whether the dedicated Master Bot number will be Cloud API-only or use WhatsApp Business App + Cloud API Coexistence. The two-number approval does not settle this. | Select the onboarding mode after considering intended app usage and feature eligibility. | OWNER decision |
| G1-02 | Number ownership and setup | The actual dedicated number, ability to receive verification calls/SMS, current registration status, country, and any existing WhatsApp registration/migration requirements are unknown. | Provision a suitable number and document its registration/migration state. | OWNER action + Meta validation |
| G1-03 | Meta business assets | The OWNER-controlled Meta Business Portfolio, WABA, app, business verification status, and required administrator access have not been confirmed. | Confirm the assets, legal business details, administrator control, and eligibility required for the selected setup. | OWNER action + Meta validation |
| G1-04 | Meta app configuration | App ownership, app mode, business use case, WhatsApp product setup, subscribed webhook fields, and production access requirements are not documented. | Meta app configuration checklist and test evidence for the selected Cloud API flow. | OWNER action + technical validation |
| G1-05 | Permissions and token lifecycle | Exact API permissions, System User ownership, token type, token expiry/rotation/revocation handling, and least-privilege assignment are not finalized. | Credential lifecycle design, permission inventory, rotation procedure, and revocation test. | Security/technical validation |
| G1-06 | Webhook endpoint | Public HTTPS URL, verification challenge route, signature validation, subscribed fields, API version, request-size limits, and secret ownership are not configured. | Deployed test endpoint, verified callback, signature tests, and configuration record. | Technical implementation |
| G1-07 | Webhook retry and idempotency | Acknowledgement timing, event deduplication key, ordering assumptions, retry behavior, and idempotency-record retention need WhatsApp-specific validation. | Verified event-processing contract and tests for duplicate, delayed, malformed, and out-of-order events. | Technical research + tests |
| G1-08 | Meta sender identifier | The exact inbound identifier field to use for OWNER/USER mapping (including whether a business-scoped user identifier is present and when phone number is available) must be verified against the selected API version and webhook payloads. | Versioned payload fixtures and canonical identity/alias mapping rule. | Meta documentation + test |
| G1-09 | OWNER first-contact behavior | The existing prompt says any first sender receives “Hi, mau di mulai dimana ?” and BOT Private/BOT Grup choices. It is unclear whether the OWNER should receive this same onboarding or be routed into a separate OWNER path after identity recognition. | OWNER-versus-USER entry routing rule. Do not invent OWNER commands or feature behavior. | OWNER decision |
| G1-10 | Supported inbound message types | The initial integration test scope is not explicitly limited to text. Media, audio, documents, locations, contacts, interactive responses, unsupported events, and unknown future event types need a safe handling policy. | Define test-scope message types and default handling for unsupported types. Full product media support can remain deferred. | OWNER decision + technical design |
| G1-11 | Outbound delivery and retries | Duplicate-send risk, provider timeout handling, message ID capture, delivery-status processing, and safe retry/reconciliation behavior are not defined. | Outbound state machine and tests proving retries do not create uncontrolled duplicate messages. Store only approved metadata, never message bodies. | Technical design |
| G1-12 | Messaging policy | User opt-in, customer-service window, approved templates for business-initiated messages, opt-out handling, and rate-limit policy must be reflected in the integration contract. | Policy-compliant send rules and tests for allowed/disallowed send scenarios. | Meta research + OWNER approval |
| G1-13 | Test versus production identity | It is not decided whether the first integration uses Meta's test number, a dedicated test business number, or the final Master Bot number. Production credentials must not leak into development. | Separate test and production assets, credentials, callback URLs, and data. | OWNER action + technical design |

## 6. G2 — Must resolve before Foundation Readiness Gate acceptance

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G2-01 | Neon environments | Development/test/production project or branch structure, database roles, connection limits, pool sizes, and migration permissions are not finalized. | Environment topology and least-privilege connection matrix; repeatable creation/reset process for test environments. | OWNER decision + engineering |
| G2-02 | Backup and recovery | Required recovery point/time objectives, Neon history-window setting/plan, restore procedure, and migration recovery strategy are not set. | Approved RPO/RTO, restore runbook, and witnessed restore test. | OWNER decision + technical test |
| G2-03 | Hostless deployment topology | Exact app/worker/site resources, region, instance sizing, scaling, health-check paths, domains, deployment commands, and rollback behavior are not selected. | Deployment diagram, resource sizing, configuration map, and non-production deployment evidence. | OWNER decision after technical evaluation |
| G2-04 | CI and deployment authority | The repository mentions GitHub Actions and/or Hostless built-in pipeline, but it is not decided which system runs verification, which deploys, and what blocks production release. | CI/CD responsibility matrix, branch/PR policy, preview strategy, release promotion, and rollback rules. | OWNER decision |
| G2-05 | Dashboard access and scope | The dashboard has no separate user-facing authentication provider, but private OWNER/USER data must not be exposed publicly. Its first-release content and access boundary are not approved. | Either keep it data-free/public-status only, or approve a secure access mechanism before showing private or tenant-specific data. | OWNER decision |
| G2-06 | Observability | Logging, metrics, tracing, error reporting, alert provider, access control, retention, and alert recipients are not selected. Message contents and secrets must remain excluded. | Observability design, redaction tests, retention schedule, and alert/runbook evidence. | OWNER decision + technical design |
| G2-07 | Reliability targets | Required availability, webhook latency, response latency, peak inbound volume, concurrency, queue backlog tolerance, and recovery targets are not defined. | Baseline NFR targets and repeatable load/soak tests proportionate to the initial expected workload. | OWNER decision |
| G2-08 | Queue compatibility and capacity | NestJS 12.x integration with BullMQ PostgreSQL backend, direct-connection requirements, listeners, pool limits, retry behavior, graceful shutdown, and capacity are not proven together. | Compatibility spike and benchmarks on non-production Neon; decide whether any unsupported integration needs a revised approach. | Technical validation |
| G2-09 | Alibaba scope and data handling | Alibaba is selected as the initial provider, but the exact Model Studio API, model, region, endpoint, API-key scope, rate limits, price, and use case are unknown. It is also not decided whether a live Alibaba adapter is required for the foundation gate or whether a provider contract + mock is sufficient until an AI-dependent feature is approved. | Explicit provider scope, model/region choice if needed, data-flow assessment, credential setup, capability tests, and retention/privacy review. | OWNER decision + provider research |
| G2-10 | Third-party AI data processing | The internal no-message-archive rule does not by itself settle how a model provider handles request inputs/outputs. Regional storage, inference scope, temporary caches, stateful features, and any zero-data-retention setting must be checked before sending real user content. | Approved data-processing boundary and provider retention configuration; use synthetic test content until reviewed. | OWNER decision + privacy research |
| G2-11 | Secrets governance | Hostless Secrets is selected, but per-environment separation, which app receives which secret, who may view/edit them, rotation cadence, and incident response are not documented. | Secret ownership matrix, least-privilege injection, rotation and compromise runbook. | Security design |
| G2-12 | Cost guardrails | Expected monthly cost ceilings and alerts across Hostless, Neon, Meta messaging, and Alibaba are not established. | Initial operating budget, usage assumptions, alert thresholds, and scale-up approval process. | OWNER decision |
| G2-13 | Test coverage | Unit, integration, contract, webhook fixture, end-to-end, negative security, load, and recovery test coverage/exit criteria are not specified quantitatively. | Test strategy, minimum required suites, coverage policy where useful, and CI evidence. | Technical proposal + OWNER approval |
| G2-14 | Data deletion and audit metadata | Account/identity deletion, operational metadata deletion, security event retention, and audit-record access are not specified. | Lifecycle and retention matrix for all persisted platform data; tests for deletion and legal/operational exceptions. | OWNER decision + privacy/security review |
| G2-15 | Production support | Alert ownership, incident severity, escalation, provider outage response, status communication, and manual recovery responsibilities are not documented. | Basic operations runbook and OWNER escalation flow. | OWNER decision |

## 7. G3 — Deliberately deferred until after foundation or before public launch

These topics should not block the initial foundation bootstrap unless the OWNER explicitly moves them into scope.

| ID | Area | Deferred question | When required |
|---|---|---|---|
| G3-01 | BOT Private | Feature catalogue, first feature, configuration, commands, interaction flows, and feature-specific acceptance criteria. | Before BOT Private implementation. |
| G3-02 | BOT Grup | Desired group experience, OBA eligibility, Groups API access, group limits, supported message types, and alternatives if unavailable. | Before BOT Grup architecture/implementation. |
| G3-03 | Product onboarding | Complete returning-user flow, invalid input, cancel/back/restart, timeout, account recovery UX, and post-selection behavior. | Before onboarding product implementation. |
| G3-04 | Media and files | Which media types are supported, download/processing rules, temporary file storage, object storage provider, retention, and size limits. | Before any media/file feature is approved. |
| G3-05 | Messaging beyond service replies | Proactive message use cases, templates, opt-in collection, opt-out, localization, and business-initiated campaign constraints. | Before scheduled/proactive messaging features. |
| G3-06 | Commercial model | Pricing, plans, payment gateway, quotas, refunds, invoices, usage accounting, and account suspension. | Before paid/public commercial launch. |
| G3-07 | Legal and public-facing policy | Privacy notice, terms of service, consent language, data-controller/processor responsibilities, and country-specific compliance review. | Before public launch and collection/processing of real user data. |
| G3-08 | Dashboard feature set | Exact dashboard pages, charts, account views, operator controls, and access model. | Before dashboard exposes real or private platform data. |
| G3-09 | User support | User-facing support process, complaint handling, number changes, account recovery, and service notices. | Before public release. |

## 8. Additional inconsistencies and design risks to resolve

1. **OWNER versus generic first-contact onboarding:** The approved first-contact prompt applies to any sender, while the OWNER also uses the Master Bot to operate the platform. The OWNER's entry path must be distinguished before role-aware routing is considered complete.
2. **Cloud API-only versus Coexistence:** A dedicated Master Bot number and no WhatsApp Web QR pairing are approved; whether the same number also remains active in the WhatsApp Business mobile app has not been decided.
3. **No message storage versus asynchronous jobs:** BullMQ's PostgreSQL backend persists job data. A message-processing design cannot rely on a durable job containing the message body. This needs a tested architecture, not just a logging convention.
4. **No web authentication versus dashboard-only:** A dashboard can be public only if it exposes no private/account-specific information. The current dashboard data scope is still undefined.
5. **AI provider selection versus unknown AI requirement:** Alibaba is selected as the initial provider, but no approved feature currently establishes the exact AI capability required. Avoid a product-specific AI implementation during foundation work.
6. **Operational metadata versus privacy:** Event IDs, delivery metadata, sender identity, security logs, and diagnostics may be retained only for defined purposes and periods. "No message archive" does not mean unlimited metadata retention.
7. **Queue approval versus workload evidence:** BullMQ PostgreSQL is an approved starting decision, but compatibility, throughput, listener capacity, and actual need still require testing.

## 9. Recommended execution order

1. Resolve G0-01 through G0-18, giving priority to bootstrap authorization, package/workspace decisions, identity/bootstrap contracts, minimum data model, and transient message-processing design.
2. Start only the approved foundation bootstrap scope after G0 is closed.
3. Resolve G1 with Meta test assets and controlled one-to-one Cloud API integration.
4. Resolve G2 with non-production deployment, recovery, security, performance, and repeatable test evidence.
5. Obtain explicit OWNER acceptance of the Foundation Readiness Gate.
6. Only then begin deferred product discovery and implementation under separate feature approvals.

This sequence does not require BOT Private or BOT Grup feature decisions before the foundation is built.

## 10. External references for technical verification

- Meta WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta Graph API Webhooks getting started: https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- Meta WhatsApp Cloud API collection: https://www.postman.com/meta/whatsapp-business-platform/overview
- NestJS HTTP adapters: https://docs.nestjs.com/techniques/performance
- Hostless overview and deployment capabilities: https://docs.hostless.cloud/overview
- Hostless app runtime contract: https://docs.hostless.cloud/app/overview
- Hostless workers: https://docs.hostless.cloud/app/workers
- Hostless health checks: https://docs.hostless.cloud/app/healthcheck
- Hostless Secrets: https://docs.hostless.cloud/app/secrets
- Neon branching: https://neon.com/docs/introduction/branching
- Neon instant restore: https://neon.com/docs/postgres/backup-restore/branch-restore
- Alibaba Model Studio regions and service deployment scope: https://www.alibabacloud.com/help/en/model-studio/regions/
- Alibaba Model Studio API keys: https://www.alibabacloud.com/help/en/model-studio/get-api-key
- Alibaba Model Studio data retention policy: https://www.alibabacloud.com/help/en/model-studio/data-retention-policy

## 11. Approval and status

- **Audit finding:** The repository has approved high-level technology and product boundaries, but implementation-level contracts and testable foundation requirements are incomplete.
- **Register status:** DRAFT — OWNER review pending.
- **Decision status:** This register does not approve any new product behavior or change ADRs.
- **Code authorization:** NOT GRANTED BY THIS DOCUMENT.
- **Implementation status:** NOT STARTED.
