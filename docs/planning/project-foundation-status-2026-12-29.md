> **HISTORICAL SNAPSHOT — NOT CURRENT STATUS (2026-12-30):** This dated assessment is retained as history, not as the live status authority. Use [Decision Reconciliation and Reporting Baseline](decision-reconciliation-and-reporting-baseline-2026-12-30.md), the [OWNER Decision Register](owner-decision-register.md), and a fresh exact-commit audit for current status. OD-009 backup/PITR is not a blocker and must not be reintroduced; OD-007 and OD-022 policy details are settled. Any implementation evidence cited from a different branch/SHA must be revalidated on the target branch before being carried forward.

# Project Foundation Status — 2026-12-29

**Document ID:** STATUS-FOUNDATION-2026-12-29  
**Snapshot date:** 2026-12-29  
**Repository:** snapdragonx-OS/bot-cloud  
**Working branch:** sanjidewe/foundation-remediation  
**Decision authority:** OWNER  
**Status:** FOUNDATION IMPLEMENTATION IN PROGRESS — FOUNDATION READINESS GATE NOT PASSED  
**Supersedes:** Project Status Report — 2026-11-27 as the current status snapshot. The older report remains historical and must not be used as the current baseline.

## 1. Executive decision

Bot Cloud has a real repository and application foundation. It is no longer accurate to describe the project as being before source-code bootstrap. The repository contains the seven approved npm workspaces, API/website/worker application shells, shared packages, database schema and migrations, Baileys transport/session code, encrypted auth-state handling, AI provider abstractions, and an automated CI workflow.

However, **the foundation is not yet accepted as complete and is not ready to become the base for broad product-feature development**.

The current engineering position is:

- **Foundation implementation:** materially present, but incomplete in several required workstreams.
- **Foundation readiness:** NOT PASSED.
- **Product-feature development:** HOLD. Do not expand BOT PRIVATE, BOT GRUP, OWN BOT capabilities, or other user-facing feature scope until the Foundation Readiness Gate is closed and explicitly accepted by the OWNER.
- **Production readiness:** NOT ESTABLISHED. A green CI result is not production approval.
- **CI:** the OWNER confirmed that CI is green on 2026-12-29. This is recorded as verification of the configured automated pipeline only. It does not close the runtime, database, security, deployment, recovery, or live-integration blockers below.

No overall percentage is assigned. A single percentage would obscure the difference between code that exists, foundation work that is still missing, external environment setup, verification evidence, and OWNER decisions.

## 2. Assessment rules — do not mix implementation with proof

This report uses four separate dimensions:

1. **Implementation state:** whether the required foundation component exists in the repository.
2. **Foundation readiness state:** whether the component is complete enough, integrated, and controlled to support the next development stage.
3. **Verification state:** whether the required automated or manual test has actually been performed and recorded.
4. **Decision state:** whether the OWNER has approved a decision that cannot be made by engineering inference.

A passing test, green CI run, screenshot, log, or manual trial is evidence. It is not itself an implementation component and must not be added to an implementation percentage.

A component may therefore be implemented but not verified; verified in CI but not deployed; or approved by the OWNER but not implemented. These states must remain separate.

### Status vocabulary

| Status | Meaning |
|---|---|
| IMPLEMENTED | Relevant source/configuration/schema is present in the repository. This does not mean production-ready. |
| PARTIAL | Some foundation code exists, but required parts, integration, or safeguards are missing. |
| NOT IMPLEMENTED | The required foundation component is absent or is only an inert shell. |
| NOT VERIFIED | The code may exist, but the required check or real environment behavior has not been demonstrated. |
| OWNER DECISION REQUIRED | Engineering cannot select the policy, target, risk acceptance, or commercial/operational commitment. |
| DEFERRED BY SCOPE | Intentionally excluded. It is not a foundation defect unless the OWNER changes scope. |

## 3. Implemented foundation inventory

The following is an implementation inventory, not a readiness score.

| Foundation area | Implementation state | What exists in the repository | What this status does not claim |
|---|---|---|---|
| Repository and workspaces | IMPLEMENTED | npm Workspaces and the seven ADR-021 workspaces: apps/api, apps/worker, apps/website, packages/server-core, packages/contracts, packages/database, and packages/config. Root scripts define package/app build and type-check order. | Does not prove a clean install and all local commands on the OWNER's Windows machine. |
| TypeScript and quality tooling | IMPLEMENTED | TypeScript configuration, Vitest, ESLint/typescript-eslint, Prettier, npm lockfile, and GitHub Actions workflow. | CI green does not prove all untested runtime or operational behavior. |
| CI pipeline | IMPLEMENTED | GitHub Actions runs dependency installation, shared-package build, type checks, tests, lint, formatting, app builds, and a BullMQ PostgreSQL smoke test. | Does not prove live WhatsApp, Neon, Hostless, production secrets, or disaster recovery. |
| API application shell | IMPLEMENTED | NestJS API entry point, runtime configuration, liveness/readiness endpoints, database initialization, and WhatsApp runtime composition. | Does not mean every runtime path is safe or complete. |
| Static website shell | IMPLEMENTED | Next.js informational website source and build configuration. | Hostless static deployment, public content approval, domain, SEO, and legal copy remain separate. |
| Worker application | PARTIAL | Worker process shell and shutdown signal handling exist. The current worker explicitly reports that no queue consumers are registered. | The worker is not an operational BullMQ job-processing service. |
| Shared contracts and domain packages | IMPLEMENTED / PARTIAL | Shared contracts, identity resolution, execution context, tool registry, group authorization, OWN BOT lifecycle contracts, and provider-neutral AI interfaces exist. | Domain contracts and test doubles do not establish complete end-to-end application behavior. |
| Runtime configuration | PARTIAL | Zod-based environment validation, environment separation checks, WhatsApp local preflight, and placeholder configuration patterns exist. | Hostless secret injection, access control, rotation, incident handling, and real environment configuration have not been accepted. |
| Database schema and repositories | PARTIAL | Drizzle schemas, SQL migrations, PostgreSQL client, user-account, group-config, auth-state, and OWN BOT repositories exist. | The physical ERD, full FK/constraint reconciliation, tenant-isolation assurance, approved retention schedule, and recovery plan are not complete. |
| Baileys transport | PARTIAL | Baileys 7.2.4 transport adapter, identity extraction, pairing harness, reconnect handling, media size limiting, and Master/OWN BOT session adapters exist. | No claim of successful controlled live pairing, full JID/LID behavior, multi-instance ownership, or production compatibility is made. |
| Auth-state protection | PARTIAL | AES-256-GCM encryption and database-backed encrypted auth-state persistence paths exist, with automated tests. | Key rotation, least-privilege access, compromise response, revocation/re-pairing exercises, and recovery boundaries remain incomplete. |
| Master Bot inbound path | PARTIAL | Runtime readiness is checked before Master Bot onboarding dispatch. Group non-command filtering is implemented early in onboarding. | ADR-025 freshness and stale-event rejection are not fully demonstrated by a readiness boolean alone. |
| OWN BOT lifecycle | PARTIAL | Pairing/lifecycle services, per-user record lookup, encrypted auth-state store integration, generation checks, reconnect, disconnect, and restoration code exist. | The production multi-session path and full inbound/outbound capability execution are not complete. |
| AI provider foundation | PARTIAL | Provider-neutral gateway and an Alibaba Model Studio OpenAI-compatible adapter exist. | Exact live model/API/region selection, provider terms review, live contract test, and operational limits remain open. |
| Queue foundation | NOT IMPLEMENTED as an application service | CI contains a BullMQ PostgreSQL smoke test. | A CI smoke test is not a production worker, queue module, job registry, job schema, or application consumer. |
| Observability and operations | PARTIAL | Basic structured application logging, health/readiness endpoints, and bounded error messages exist. | Metrics, tracing, alerting, retention, incident ownership, support escalation, and complete runbooks are not established. |

## 4. Foundation readiness assessment

The following are readiness judgments. They must not be interpreted as percentages of implementation.

| Area | Readiness | Reason |
|---|---|---|
| Repository / developer workflow | PARTIAL | CI is green per OWNER confirmation, but a clean Windows workstation verification and documented local execution result remain required. |
| API / website / worker process boundaries | NOT READY | API and website shells exist; worker has no application queue consumers; independent deployment/runtime behavior is not demonstrated. |
| Configuration / secrets | NOT READY | Source validation exists; Hostless injection, access boundaries, rotation, and secret incident procedures are incomplete. |
| Database / tenant isolation | NOT READY | Schema and repositories exist, but ERD and constraint audit, FK completeness, cross-user negative tests, retention approval, and recovery decision remain open. |
| WhatsApp transport / session lifecycle | NOT READY | Code exists, but controlled live pairing, identity verification, revocation/re-pairing, reconnect, and multi-instance ownership evidence remain outstanding. |
| ADR-025 ready-only inbound acceptance | NOT READY | Readiness checks exist in parts of the runtime. The required freshness boundary for each socket generation and rejection of history-sync, stale, pre-ready, and ambiguous events before all side effects is not yet proven. |
| AI provider | NOT READY | Adapter code exists; exact live provider configuration and data-processing review remain outstanding. |
| Queue / worker | NOT READY | No operational application consumer is registered. The CI smoke test is insufficient. |
| Security / privacy | NOT READY | Threat model remains DRAFT. Required negative/adversarial tests, consent/suppression controls where applicable, residual-risk review, and OWNER risk acceptance are incomplete. |
| Deployment / operations / recovery | NOT READY | Hostless topology, deployment, secrets, observability, operating limits, incident process, and database restore evidence are incomplete. |
| Documentation / traceability | PARTIAL | Core ADRs, requirements, plans, and logs exist, but legacy status statements and evidence/implementation distinctions require reconciliation. |

## 5. Non-negotiable architecture boundaries

The following are not open engineering choices:

- WhatsApp is the product operations channel; the public website is informational and static, with no dashboard, login, or website backend.
- The Master Bot sender and the OWNER's personal WhatsApp identity are separate.
- Baileys is the OWNER-selected linked-device transport; provider selection is closed.
- Product roles are OWNER and USER.
- AI reasons about current input and selects/operates registered authorized tools. Bot Cloud is not a free-form chatbot and must not create a transcript or persistent conversational-memory subsystem.
- Inbound message bodies, full provider event objects, media, prompts, and model responses must not be persisted as conversation history or copied into durable queue payloads/logs/traces.
- Under ADR-025, only new events received while the relevant runtime is fully READY may be processed. No inbound queueing, durable receipt, replay, catch-up, or delayed response is allowed. If freshness is uncertain, reject.
- BullMQ is for approved metadata-only background work; it must not become an inbound WhatsApp message handoff.
- SHARED PRIVATE remains disabled until separately approved.
- Automated paid plans, subscriptions, payment gateways, billing, quota charging, and in-platform monetization remain excluded under PD-018. This does not declare the product free.

No implementation may silently weaken these decisions.

## 6. Known incomplete foundation items

These are actual gaps or unclosed readiness items, not requests to add product features.

### 6.1 Worker and queue

The worker source is currently a process shell and explicitly says no queue consumers are registered. The BullMQ CI smoke test only demonstrates a basic test integration against PostgreSQL. Before the gate can pass, the worker lifecycle, queue connection/configuration, strict metadata-only job contract, controlled consumer registration, graceful shutdown, retry/failure policy, and application-level integration tests must be implemented. Do not invent product job types; use a foundation-only test job or obtain an OWNER-approved job contract.

### 6.2 ADR-025 inbound freshness

The Master Bot checks the API health-ready state before onboarding dispatch. OWN BOT checks active socket generation and READY state. However, the current Baileys transport assigns receivedAt using the local callback time and does not itself establish that the provider event is newly received after the current ready boundary. The core inbound pipeline also performs identity/state resolution without owning a ready/freshness gate.

Therefore, do not mark ADR-025 complete based only on connection-open or READY state. Implement and test the earliest possible gate for both Master Bot and OWN BOT, including prior socket generations, provider history-sync/offline backlog, stale redelivery after reconnect, missing or ambiguous provider timestamps/metadata, shutdown, and initialization. A rejected event must cause no identity enrollment, database write, queue insertion, tool execution, or outbound response.

### 6.3 Database integrity and ownership

The current OWN BOT schema and migration define user_account_id as NOT NULL but do not define a foreign key to user_accounts. This is a confirmed database referential-integrity gap. The FK and its deletion behavior must be designed without guessing the OWNER's account deletion policy. The physical ERD and all relationship, unique, check, cascade/restrict, and index rules must be reconciled with the migrations. Tenant isolation requires negative tests at repository/data-access boundaries, not just service-level ownership checks.

### 6.4 Security and data governance

The threat model is DRAFT. A field-level data inventory exists as a proposal, but retention periods are not approved. The shared auth-state encryption-key direction is an OWNER decision; it must not be silently replaced with per-environment keys. Rotation, access matrix, compromise blast radius, revocation, and incident handling still need a compatible design. Security controls must be tested, not merely described.

### 6.5 Live integrations and deployment

The code contains Baileys and Alibaba adapters, but the project still needs controlled non-production integration evidence. Hostless resource mapping, deployment, environment/secret injection, Neon connectivity, health behavior, restart, and rollback must be verified in the correct environment. A developer's local run is not proof of Hostless deployment; CI is not proof of live WhatsApp behavior.

## 7. Environment ownership — work must happen in the correct place

| Environment / actor | Work belonging there | What must not be claimed from another environment |
|---|---|---|
| Developer workstation (Windows, Node.js 26, npm 11) | Clean checkout, npm ci, local build/type-check/test/lint/format, preflight, local non-production migration, process startup/shutdown, local runtime diagnostics. No local Docker/Compose. | CI green does not prove the OWNER's machine is configured correctly. |
| GitHub repository / Actions | Workflow correctness, PR checks, minimal CI permissions, branch protection and required status checks, test automation, dependency/security checks that are configured. | GitHub Actions cannot prove physical WhatsApp pairing or Hostless deployment. |
| Neon non-production | Separate development/test database, clean migrations, schema/ERD reconciliation, constraints, tenant isolation, connection budgets, backup/restore tests when authorized. | A local PostgreSQL CI service is not proof of Neon limits or production restore capability. |
| Dedicated WhatsApp test account and OWNER-controlled phone | QR/pairing, linked-device identity check, send/receive, disconnect/reconnect, history-sync/stale event trials, revocation and re-pairing, group behavior where permitted. | Mocks and CI fixtures are not real-device integration evidence. Production credentials must not be used for routine testing. |
| Hostless non-production deployment | Static Site deployment, API and worker resources, runtime versions, environment variables/Secrets, Neon connectivity, health checks, restart, logs, rollback. | Local builds and GitHub CI do not prove deployed resource behavior. |
| AI provider account / provider environment | Synthetic-input live contract tests, model/API/region validation, rate/timeout behavior, data processing and retention terms. | A mock provider test does not prove the live Alibaba service works or is suitable. |
| OWNER review | Retention approval, backup/recovery targets and risk acceptance, capacity/availability/cost targets, public release decisions, and Foundation Readiness Gate acceptance. | Engineering cannot infer or approve these policy decisions. |

## 8. Deferred work — not foundation defects

Do not classify the following as missing foundation implementation unless the OWNER explicitly changes scope:

- BOT PRIVATE feature catalogue and product capability implementation.
- BOT GRUP feature catalogue and broad group product behavior.
- SHARED PRIVATE enablement.
- Additional media, calendar, notes, reminders, or other product features.
- Automated billing, subscriptions, payment, quota charging, refunds, and monetization.
- Persistent message archive, transcripts, or conversational memory.
- Second AI provider or nonessential orchestration framework.
- Object storage until an approved foundation requirement or feature requires it.

A small domain contract, menu placeholder, test fake, or early command slice does not mean the corresponding product feature is approved or complete.

## 9. Foundation gate decision

**Decision as of 2026-12-29: NOT PASSED.**

The Foundation Readiness Gate remains open until all mandatory foundation requirements in the Foundation Engineering and Readiness Plan have implementation, integration, verification, documentation, and OWNER acceptance. The current blockers include ADR-025 freshness enforcement, worker/queue foundation, database integrity and tenant isolation, security/threat-model closure, metadata retention approval, backup/recovery decision and restore evidence, live non-production integration, Hostless deployment, operational targets, and traceability.

No broad product feature development should start before this gate is passed. A CI green result does not waive any item.

## 10. Source records

- [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md)
- [Pre-Implementation Blocker Register](pre-implementation-blocker-register.md)
- [OWNER Decision Register](owner-decision-register.md)
- [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md)
- [Foundation Security Threat Model](../security/foundation-threat-model.md)
- [Data Inventory and Retention Proposal](data-inventory-and-retention-proposal.md)
- [Traceability Matrix](traceability-matrix.md)
- [Real WhatsApp Trial Runbook](real-whatsapp-trial-runbook.md)

## 11. Database integrity review update

A source-level physical schema review is recorded in [Physical Schema Integrity Review — 2026-12-29](physical-schema-integrity-review-2026-12-29.md). It confirms the missing OWN BOT account FK, the polymorphic Master/OWN BOT ID model for group configuration and encrypted auth state, and gaps between legacy SQL constraints and the active Drizzle migration chain. This is engineering evidence, not a completed physical ERD or live Neon verification. FND-03 remains BLOCKING; no FK, cascade, or deletion behavior has been changed pending OWNER review.

## 12. Foundation remediation progress update

The latest branch-only work and approval holds are tracked in [Foundation Remediation Progress — 2026-12-29](foundation-remediation-progress-2026-12-29.md). The latest OWNER handover defines FND-01 as OWN BOT Lifecycle and Canonical Identity Remediation; the older ready-only inbound tracking label is now tracked under FR-015/ADR-025. Canonical identity, forward-only migrations 0005–0007, persistent OWN BOT lifecycle, startup pairing cleanup, revocation, and same-number reuse are implemented and CI-verified on `sanjidewe/foundation-remediation`. CI run [52561822610](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610) passed. OWNER local verification and live non-production Neon reconciliation remain pending. Worker registered consumers, retention implementation, and other product/security gaps remain open. Foundation Readiness Gate remains NOT PASSED.


## 13. OWNER decision update — database loss recovery (OD-009, 2026-12-29)

The OWNER has approved no scheduled PostgreSQL backup, PITR, or independent backup storage for the current phase due to resource and cost considerations, and explicitly accepts permanent loss of the previous database contents if the primary database is lost, dropped, or unusable. The approved recovery model is a fresh PostgreSQL database initialized from repository schema/migrations, followed by application reconfiguration/readiness validation and mandatory user re-registration/reconnection and bot re-authentication as required. Reconnection does not recreate prior account or configuration data automatically. G2-02 is therefore no longer a backup/restore-policy decision blocker; the OWNER reports repeated successful tests of fresh-database bootstrap, schema/migration initialization, and application reconfiguration. This is recorded as OWNER-REPORTED / OWNER-VERIFIED; this remediation branch does not claim an independent rerun. The remaining operational documentation must reflect permanent data loss and user re-onboarding. This does not change the Foundation Readiness Gate status, which remains NOT PASSED.


### OD-009 verification clarification — OWNER report (2026-12-29)

The OWNER confirms that fresh PostgreSQL bootstrap from an empty/new database, schema/migration initialization, and application configuration against the new database have been tested repeatedly. These prior tests are the basis for declining backup/PITR. Status: OWNER-REPORTED / OWNER-VERIFIED. The remediation branch records the OWNER's verification and does not claim an independent re-execution. Do not keep bootstrap/schema/configuration retesting as an open blocker. The accepted limitation remains permanent loss of the previous database contents and user re-registration/reconnection.


## 14. Current handover verification update — 2026-12-29

**Working branch:** `sanjidewe/foundation-remediation`  
**Verified HEAD:** `a98b93a706add88724d1e7d30c9650c10a2c5760`  
**CI:** [Run 52561822610 — SUCCESS](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610)

The current FND-01 OWN BOT lifecycle/canonical identity slice is implemented and CI-verified. It includes canonical MASTER/OWN identity, owner and child-record integrity, migrations 0005–0007, persistent session reconnect, encrypted auth preservation, stale pairing cleanup, permanent revocation, runtime/transport cache cleanup, and same-number reuse with a new bot ID.

OWNER pull/build/test, fresh database bootstrap on the OWNER machine, read-only non-production Neon schema/row reconciliation, and runtime verification remain pending. No production migration, deployment, merge, main-branch change, or real WhatsApp E2E was performed.

The Foundation Readiness Gate remains **NOT PASSED**. FND-02 Worker registry, OD-022 retention implementation, consent/anti-spam, outbound delivery semantics, and complete Private/Group Bot functionality remain in the engineering backlog.
