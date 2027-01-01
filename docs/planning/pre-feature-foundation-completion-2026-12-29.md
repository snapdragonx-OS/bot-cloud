> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This document contains earlier branch/commit findings and is retained for history, design rationale, and its specifically scoped evidence. Its original implementation-status and pending-CI statements are not authoritative for the current branch. Reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status. Implemented work must not be reopened; only the explicitly listed verification, external, or OWNER gates remain open.

> **HISTORICAL SNAPSHOT — NOT CURRENT STATUS (2026-12-30):** This checklist predates the current decision reconciliation. It must not be used as an active blocker register without row-by-row correction. The FND-12 backup/restore requirement is **SUPERSEDED BY OD-009**: no backup/PITR/restore mechanism is authorized for the current phase; fresh database bootstrap and accepted permanent loss are the policy. OD-007 rotation and OD-022 retention durations are also settled. See [Decision Reconciliation and Reporting Baseline](decision-reconciliation-and-reporting-baseline-2026-12-30.md) and [OWNER Decision Register](owner-decision-register.md). Do not ask the Owner to decide these items again.

# Pre-Feature Foundation Completion Report — 2026-12-29

**Document ID:** REPORT-PRE-FEATURE-FOUNDATION-2026-12-29  
**Snapshot date:** 2026-12-29  
**Repository:** snapdragonx-OS/bot-cloud  
**Working branch:** sanjidewe/continue-development  
**Status:** HISTORICAL CHECKLIST — original blockers are superseded by the current implementation backlog; do not execute its rows without checking current source status.  
**Decision authority:** OWNER  
**Companion report:** [Project Foundation Status — 2026-12-29](project-foundation-status-2026-12-29.md)

## 1. Purpose and final recommendation

This report defines the work that must be completed **before starting additional product features**. It is an execution and closure report, not a feature roadmap.

**Recommendation: do not start broad BOT PRIVATE, BOT GRUP, OWN BOT capability, or other product-feature development yet.** Complete the foundation blockers below, collect the evidence in the environment where each item belongs, reconcile the documentation, and obtain explicit OWNER acceptance of the Foundation Readiness Gate.

The work is not one undifferentiated engineering backlog. Each item is assigned to its proper environment or decision owner. Do not mark a task complete because a different environment passed a related check.

## 2. Completion rules

A blocker closes only when all applicable parts are complete:

1. The implementation or configuration exists where required.
2. The acceptance criteria are met.
3. The required test or operational procedure is actually run in its proper environment.
4. The result and any limitation are recorded in the canonical documentation.
5. Any policy, risk, retention, cost, or scope decision is explicitly approved by the OWNER.

A green CI run closes only the automated CI checks that actually ran. It does not close live WhatsApp, Neon, Hostless, security, recovery, or OWNER-decision items.

### Priority definitions

- **BLOCKING:** mandatory for Foundation Readiness Gate acceptance. Product-feature expansion remains on hold.
- **FOLLOW-UP:** required for production/public launch or for a later approved feature, but not a reason to expand current foundation scope.
- **DEFERRED:** intentionally outside the current foundation scope. Do not implement without an approved scope change.

## 3. Mandatory completion register

| ID | Priority | Workstream | Responsible environment / owner | Required completion |
|---|---|---|---|---|
| FND-01 | BLOCKING | ADR-025 ready-only freshness gate | API code + automated tests + controlled WhatsApp test account | Master Bot and OWN BOT reject stale, pre-ready, history-sync, offline-backlog, old-generation, and ambiguous events before any side effect. |
| FND-02 | BLOCKING | Worker and metadata-only queue foundation | API/Worker code + isolated PostgreSQL/Neon test | Worker has a real lifecycle and controlled consumer registration; job schemas are strict and metadata-only; shutdown/failure behavior is tested. |
| FND-03 | BLOCKING | Database integrity and tenant isolation | Database code + Neon non-production + OWNER review where policy is involved | Physical ERD and data dictionary match migrations; FK/unique/check/index rules are reconciled; cross-user negative tests pass. |
| FND-04 | BLOCKING | Auth-state security lifecycle | API/database code + secret environment + test account | Implement OD-007's already-approved shared-key strategy, fail-closed behavior, key access controls, manual Developer rotation runbook, preservation of encrypted state on failure, user notification, and controlled fresh pairing; verify each with evidence. No policy decision is pending. |
| FND-05 | BLOCKING | Data inventory and retention | Engineering/security | Reconcile all persisted fields and queue metadata with OD-022's approved durations; implement cleanup, zero-retention behavior and revocation precedence; verify expiry and deletion. Numeric retention policy is approved; implementation evidence remains. |
| FND-06 | BLOCKING | Security threat model and negative tests | Engineering/security + OWNER risk acceptance | Threat model is reviewed; required controls have tests; unresolved residual risks are recorded and accepted/rejected by the OWNER. |
| FND-07 | BLOCKING | Master Bot live transport validation | Dedicated WhatsApp test account and OWNER-controlled primary phone | Pairing, identity match, receive/send, reconnect, shutdown, history-sync/stale behavior, and controlled revocation/re-pairing pass the runbook. |
| FND-08 | BLOCKING | OWN BOT multi-session foundation validation | API/database + dedicated test account(s) | Per-user session isolation, persistence, lifecycle concurrency, reconnect, disconnect, revoke, and cross-account denial are tested. Do not enable unapproved tools. |
| FND-09 | BLOCKING | Live Alibaba provider validation | AI provider environment + synthetic test data | Alibaba is already selected under OD-011. Select and verify the specific capability/model/endpoint/region based on actual availability, run live synthetic-data contract tests, and review data-processing terms. Do not present provider direction as pending. |
| FND-10 | BLOCKING | Hostless non-production deployment | Hostless + Neon non-production | Static site, API, and worker deploy as separate approved resource types; Secrets injection, connectivity, health, restart, and rollback are verified. |
| FND-11 | BLOCKING | Operational readiness | Engineering design + Hostless/Neon configuration + OWNER decisions | Logging/metrics/alerts, incident handling, support ownership, capacity and reliability targets, and runbooks are defined and tested. |
| FND-12 | SUPERSEDED / NOT A BLOCKER | Database backup and restore | OD-009 | No backup, PITR, restore, snapshot, export, or substitute recovery storage is authorized for the current phase. The approved recovery path is fresh PostgreSQL provisioning and schema/migration bootstrap, with permanent loss of prior data and user re-onboarding. Do not schedule restore testing. |
| FND-13 | BLOCKING | Local Windows clean-checkout verification | Developer/OWNER workstation | Clean checkout and documented local commands succeed on the approved Node.js/npm baseline without Docker. |
| FND-14 | BLOCKING | Traceability and gate reconciliation | Repository documentation + OWNER | Every mandatory requirement maps to implementation and a test/manual procedure; stale statuses are corrected; OWNER formally accepts the gate. |
| FND-15 | FOLLOW-UP | Public website content and release readiness | Website/Hostless + OWNER | Approve public content, languages, domain, SEO, legal/contact information, and public release. The site remains static and informational. |
| FND-16 | FOLLOW-UP | Product-specific specifications | Product discovery + OWNER | Each later feature receives its own approved specification, flow, data/privacy rules, and acceptance criteria after the foundation gate. |

## 4. Execution by environment

### A. Developer workstation — Windows / Node.js 26 / npm 11

**Owner:** developer executing the local checkout; OWNER reviews the result.

Do this on the actual intended development workstation. Do not use local Docker or Docker Compose; the approved local workflow is native Windows/Node.js.

- [ ] Pull the exact authorized branch and record the commit SHA.
- [ ] Confirm Node.js 26.x and npm 11.x.
- [ ] Run a clean dependency install with npm ci.
- [ ] Run the documented package build, application build, type-check, tests, lint, and format check.
- [ ] Run the WhatsApp local preflight with non-production values only.
- [ ] Run local migration commands only against the designated non-production database.
- [ ] Start API, worker, and website independently; check startup and shutdown behavior.
- [ ] Record command, date, commit SHA, result, and sanitized failure output in the local verification record.

**Completion rule:** all documented local commands pass from a clean checkout without Docker, and no production credential or production database is used.

**Not covered here:** GitHub branch protection, Hostless deployment, live WhatsApp pairing, or Neon restore.

### B. GitHub repository and Actions

**Owner:** repository maintainer.

- [ ] Verify the latest CI run is attached to the exact intended commit and all required jobs/steps completed successfully.
- [ ] Configure branch protection / ruleset so required CI status checks cannot be bypassed accidentally.
- [ ] Confirm CI has read-only minimum permissions unless a specific workflow step demonstrably requires more.
- [ ] Confirm pull-request and push triggers cover the intended development branch without leaving a required check permanently pending.
- [ ] Add or document dependency/security scanning as a distinct CI control; do not imply it ran if it is not in the workflow.
- [ ] Ensure live WhatsApp credentials, production database credentials, and production auth state are absent from PR CI.
- [ ] Keep the PostgreSQL service version aligned with the approved PostgreSQL 18 baseline.

**Completion rule:** the required branch checks are enforced and a clean pull-request run passes on the final head commit. This closes CI only, not the other foundation gates.

### C. Neon non-production database

**Owner:** engineering for schema and tests; OWNER for policy decisions.

- [ ] Establish separate development and test database environments; production must not be used for ordinary development or tests.
- [ ] Apply every migration from an empty database and confirm deterministic success.
- [ ] Produce a physical ERD and data dictionary from the actual schema.
- [ ] Reconcile Drizzle schema definitions, SQL migrations, and repository behavior.
- [ ] Add the missing referential-integrity rule for OWN BOT ownership. The current owned_bot_connections.user_account_id is NOT NULL but lacks a foreign key to user_accounts. Do not silently choose cascade deletion semantics; record the required behavior and obtain OWNER approval where it changes account lifecycle policy.
- [ ] Audit every relationship, unique constraint, partial unique index, check constraint, and lookup index.
- [ ] Add repository-level negative tests proving USER A cannot read, update, disconnect, or recover USER B's OWN BOT.
- [ ] Verify OWNER-only operations cannot be invoked by USER identities.
- [ ] Test transaction boundaries and concurrent pairing/number-uniqueness behavior.
- [ ] Reconcile the data inventory against all tables, indexes, auth-state records, and persisted queue metadata.
- [ ] Keep all message bodies, complete provider events, media, transcripts, and conversational memory out of durable storage.
- [ ] **REMOVED — NOT APPLICABLE:** backup/restore is not part of the current phase under OD-009. Verify only the approved fresh-database bootstrap path; do not implement restoration.

**Completion rule:** clean migration, schema reconciliation, constraint tests, tenant-isolation tests, and the approved retention/recovery decisions are documented. A CI-local PostgreSQL smoke test alone does not satisfy this section.

### D. Dedicated WhatsApp test account and OWNER-controlled phone

**Owner:** OWNER performs physical account/device actions; engineering provides safe code and test instructions.

- [ ] Confirm the account is dedicated to non-production testing and is not the production Master Bot account.
- [ ] Run the pairing harness and verify the connected identity matches the configured test number.
- [ ] Confirm encrypted auth-state is saved and no plaintext credential/session material remains in the intended storage path.
- [ ] Verify startup, READY transition, send/receive, disconnect, reconnect, API restart, and shutdown.
- [ ] Exercise manual unlink/revocation and controlled re-pairing.
- [ ] Test JID and LID forms, alias absence/change, group participant identity, and identity mismatch handling.
- [ ] Execute ADR-025 cases: messages sent while offline, during initialization, during disconnect, before READY, from history-sync/backlog, and from a previous socket generation must never be processed after recovery.
- [ ] Verify a genuinely new message sent after READY is processed normally.
- [ ] Verify no rejected message causes user enrollment, database writes, queue insertion, tool execution, or outbound response.
- [ ] Run group behavior checks only as technical transport/authorization validation. Do not treat them as approval to expand BOT GRUP product features.

**Completion rule:** the controlled real-account runbook is completed with sanitized evidence and no production credentials. CI fixtures and mocks do not substitute for this test.

### E. API and Worker code

**Owner:** engineering.

#### Worker / BullMQ

- [ ] Replace the current inert worker shell with the approved worker lifecycle and actual queue backend initialization.
- [ ] Define strict schemas and allowlists for metadata-only jobs.
- [ ] Implement controlled registration and dispatch for a foundation test job; do not invent a user-facing product job or add unapproved capabilities.
- [ ] Test successful processing, malformed/unknown job rejection, retry/backoff policy, duplicate delivery, process crash, graceful shutdown, and connection failure.
- [ ] Prove job payloads never contain message bodies, media, transcripts, prompts/responses, auth-state bytes, or raw provider events.
- [ ] Use the approved direct PostgreSQL connection for BullMQ LISTEN/NOTIFY and measure connection/listener budget against the selected Neon environment.
- [ ] Document why each durable job exists and its retention/deletion behavior.

#### Inbound readiness and freshness

- [ ] Implement one explicit ready/freshness contract at the earliest inbound callback for Master Bot and OWN BOT.
- [ ] Track the active process/socket generation and the time/boundary at which that generation became READY.
- [ ] Reject old-generation, history-sync, offline-backlog, pre-ready, stale, malformed, missing-timestamp, and ambiguous events.
- [ ] Do not use local callback receipt time as proof that a provider event is newly received after READY.
- [ ] Ensure group prefix filtering remains independent from the readiness gate; a valid '.' prefix never makes an offline or stale message eligible.
- [ ] Verify rejection happens before identity lookup/enrollment, database writes, queue insertion, tool execution, and outbound send.
- [ ] Do not create a durable inbound receipt or replay mechanism. Do not create a TTL message-body handoff.

#### OWN BOT session and execution boundary

- [ ] Verify per-user ownership and database constraints under concurrency.
- [ ] Verify single-session ownership within the supported deployment model; distributed lock/lease is required before multi-instance operation if more than one API instance can manage the same session.
- [ ] Verify encrypted credential persistence, reconnect, disconnect, revocation, and restore behavior.
- [ ] Keep inbound capability execution fail-closed while no approved execution tools are registered.
- [ ] Do not wire product tools or expand feature behavior as a shortcut to closing the foundation gate.

**Completion rule:** automated tests cover the foundation contracts, integration tests cover the database/worker boundaries, and the live test account validates the provider-dependent behavior.

### F. AI provider environment

**Owner:** engineering evaluates; OWNER approves the exact initial model/API/region selection and material data-processing risk.

- [ ] Select the exact Alibaba Model Studio API surface, model identifier, region/endpoint, and SDK or HTTP integration approach.
- [ ] Confirm the minimum structured tool-selection behavior required by the approved architecture.
- [ ] Run live contract tests using synthetic, non-personal input.
- [ ] Test malformed tool calls, invalid JSON, timeout, rate limit, provider error, empty output, and oversized response handling.
- [ ] Verify tool authorization remains entirely server-side after model output; model output is never authorization.
- [ ] Review provider data region, retention, logging, stateful options, and applicable data-processing terms before sending real USER input.
- [ ] Keep the provider replaceable through the existing adapter boundary; do not add a second provider or orchestration framework without justification and approval.

**Completion rule:** live provider contract and privacy review are documented; a mock-only test is insufficient.

### G. Hostless non-production deployment

**Owner:** engineering prepares; OWNER approves material cost/region choices.

- [ ] Select and document Hostless resource mapping for the static website, API/socket runtime, and worker.
- [ ] Keep the website static and without backend, dashboard, login, or private data functions.
- [ ] Set runtime version, build/start commands, health checks, ports, resource limits, and region.
- [ ] Configure environment variables and Hostless Secrets with least-privilege injection per application.
- [ ] Verify API/worker Neon connectivity using the correct pooled/direct connection for each purpose.
- [ ] Deploy non-production and verify readiness/liveness, restart, logs, and rollback.
- [ ] Prove secrets do not appear in logs, browser bundles, source maps, build artifacts, or error output.
- [ ] Do not configure production WhatsApp credentials in non-production resources.

**Completion rule:** deployed non-production services run independently, pass health checks, and can be safely restarted/rolled back.

### H. OWNER decisions and acceptance

These items cannot be closed by engineering recommendation alone.

| Decision | Current status | OWNER action required |
|---|---|---|
| Metadata retention (OD-022) | APPROVED — FINAL numeric schedule. | Engineering must reconcile actual storage locations, implement TTL/cleanup and verify exact expiry/deletion behavior. No further Owner policy approval is required for the approved categories/durations. |
| Database loss recovery (OD-009) | APPROVED — FINAL; not a backup/restore gate. | Maintain the documented fresh-database bootstrap and user re-onboarding procedure. No new Owner decision or restore test is required. |
| Reliability/capacity targets (G2-07) | Not defined. | Approve initial availability, latency, concurrency, throughput, and recovery targets after engineering measurement. |
| Cost guardrails (G2-12) | Not established. | Approve initial monthly cost limits and alert/scale-up thresholds. |
| Residual security risks | Threat model remains DRAFT; material risk acceptance is not complete. | Review and explicitly accept/reject material residual risks. |
| Hostless deployment choices | Resource topology/region/sizing are not final. | Approve material region, sizing, and cost choices after evaluation. |
| AI model/API/region | Alibaba provider direction exists; exact live integration choice remains open. | Approve exact model/API/region and data-processing implications. |
| Foundation Readiness Gate | NOT PASSED. | Accept only after every mandatory criterion is implemented, verified, and documented. |

## 5. Work that must not be pulled into this foundation closure

The following are intentionally not required to close the foundation gate:

- BOT PRIVATE feature catalogue implementation.
- Broad BOT GRUP product capabilities or additional group commands.
- SHARED PRIVATE enablement.
- New product tools, media features, calendar, reminders, notes, or other user-facing capabilities.
- Automated plans, payments, subscriptions, billing, quotas, or monetization.
- Persistent WhatsApp message archive, transcript, or conversational memory.
- Second AI provider or nonessential agent framework.
- Object storage without an approved foundation requirement or feature dependency.

The presence of a menu item, contract, mock, placeholder, or limited early command implementation does not mean the product feature is ready or approved for expansion.

## 6. Required closure package

Before the OWNER is asked to accept the Foundation Readiness Gate, the repository must contain:

1. Updated implementation status and blocker register with no contradictory bootstrap-era status.
2. Physical ERD and data dictionary reconciled to migrations.
3. Requirement-to-test traceability for all mandatory foundation requirements.
4. Local clean-checkout verification record.
5. CI run linked to the final commit.
6. Neon migration, tenant-isolation, and restore evidence.
7. Sanitized dedicated WhatsApp test-account trial report.
8. ADR-025 automated and controlled integration test results.
9. Worker/BullMQ integration and metadata-only payload test report.
10. Security threat-model review, negative/adversarial test results, and OWNER risk disposition.
11. Live Alibaba provider contract and data-processing review.
12. Hostless non-production deployment and rollback evidence.
13. Operational runbooks, monitoring/alert definitions, and approved reliability/cost targets.
14. Explicit OWNER Foundation Readiness Gate acceptance record.

## 7. Stop conditions

Stop and request OWNER review rather than improvising if:

- a fix changes an approved ADR or product decision;
- an FK/cascade change changes account deletion or ownership policy;
- the ADR-025 freshness boundary cannot be proven from available Baileys metadata;
- reliable processing appears to require inbound persistence, replay, or a message-body handoff;
- a second provider, queue architecture, secret manager, or deployment authority is proposed;
- a material residual security risk remains;
- a live test would require production credentials;
- a recovery, retention, cost, or availability target has not been approved.

## 8. Final gate status

**As of 2026-12-29: FOUNDATION READINESS GATE NOT PASSED.**

The correct next stage is foundation completion and verification only. Do not begin additional product-feature development until the closure package is complete and the OWNER explicitly accepts the gate.

## 9. Source records

- [Project Foundation Status — 2026-12-29](project-foundation-status-2026-12-29.md)
- [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md)
- [Pre-Implementation Blocker Register](pre-implementation-blocker-register.md)
- [OWNER Decision Register](owner-decision-register.md)
- [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md)
- [Foundation Security Threat Model](../security/foundation-threat-model.md)
- [Data Inventory and Retention Proposal](data-inventory-and-retention-proposal.md)
- [Traceability Matrix](traceability-matrix.md)
- [Real WhatsApp Trial Runbook](real-whatsapp-trial-runbook.md)
