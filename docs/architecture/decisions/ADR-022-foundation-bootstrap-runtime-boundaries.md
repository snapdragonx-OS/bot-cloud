# ADR-022: Foundation Bootstrap and Runtime Boundaries

- **Status:** APPROVED
- **Date:** 2026-12-26
- **Decision owner:** OWNER
- **Decision type:** Foundation architecture and implementation authorization
- **Related:** ADR-008, ADR-012, ADR-018, ADR-019, ADR-020, ADR-021; G0-01, G0-10, G0-14, G0-15, G0-16, G1-13, G2-02, G2-04

## Context

The repository audit identified unresolved foundation choices that affected secure bootstrap, WhatsApp event processing, test isolation, CI/CD responsibility, and readiness sequencing. The OWNER supplied explicit decisions on 2026-12-26. This ADR records those decisions so the implementation and all dependent documentation use one consistent baseline.

## Decisions

### 1. Foundation bootstrap authorization

The OWNER grants conditional authorization for foundation bootstrap. The authorization becomes executable only after documentation reconciliation is complete and all G0 pre-bootstrap blockers are closed with evidence or explicitly accepted by the OWNER. Until then, no application source-code bootstrap may begin. When the condition is met, the authorization is limited to:

- the approved repository/workspace bootstrap;
- application and shared-package shells;
- foundational configuration, database, security, and observability boundaries;
- test harnesses and technical compatibility spikes;
- CI verification and non-production foundation deployment work.

This authorization does **not** authorize BOT Private, BOT Grup, production WhatsApp rollout, automated monetization, or other deferred product features. The Foundation Readiness Gate and the Baileys policy/compliance gate remain mandatory.

### 2. OWNER bootstrap mechanism

Use a **one-time secret** injected through server-side environment configuration.

- The secret MUST NOT be committed to source control, exposed to clients, returned in API responses, or written to logs/traces/error reports.
- Bootstrap MUST be restricted to the intended setup path and protected by rate limiting and strict input validation.
- Successful OWNER enrollment MUST atomically consume and disable the secret. Concurrent and replayed attempts must fail.
- Do not allow an arbitrary first WhatsApp sender to claim OWNER.
- Break-glass recovery may be authorized **only by the OWNER**. No operator, developer, support person, or other actor may independently authorize recovery.
- The recovery procedure must verify the OWNER's authority through an out-of-band proof, be limited to the specific recovery operation, and create an auditable record. The acceptable proof method and detailed operator execution steps remain to be specified.
- The original consumed bootstrap secret must never be reactivated or reused.

### 3. WhatsApp message processing and queue boundary

Process current WhatsApp message content **synchronously in process memory** for the initial implementation.

- Do not persist message content in PostgreSQL or any durable datastore.
- Do not put message bodies, media payloads, transcripts, prompts/responses, or complete provider event objects into BullMQ job data.
- BullMQ is limited to durable background work that requires only identifiers and justified operational metadata.
- Do not introduce a separate ephemeral message-content store or TTL handoff under this decision.
- Keep metadata-only idempotency records and content-free operational telemetry.

Synchronous processing is a selected architecture constraint, not a claim that reliability is already proven. Engineering must validate event latency, process crashes, reconnects, duplicate events, idempotency, and ambiguous outbound outcomes. If measured acceptance criteria cannot be met, stop and submit evidence and a new design for OWNER review. Do not silently switch to a persisted or ephemeral message-body queue.

### 4. Metadata inventory and retention

Engineering must prepare a field-level metadata inventory using data minimization as the governing principle. For every field, record purpose, source, sensitivity, access boundary, proposed retention, deletion behavior, and operational dependency.

The OWNER selected the **recommended design approach**, not any specific retention period. The inventory and proposed schedule require separate OWNER approval before retention periods are treated as approved or production enforcement is enabled.

### 5. WhatsApp test account isolation

Use a dedicated test WhatsApp Business account/number for integration testing.

- Test and production account identities, credentials, Baileys auth state, configuration, and storage must be isolated.
- Production session credentials must never be loaded by local development or test workloads.
- Do not use the production Master Bot number for routine integration testing.
- The test account does not waive the policy/compliance gate or authorize production usage.

### 6. Backup and recovery

Backup and disaster-recovery design is **deferred**. No RPO, RTO, PITR window, backup frequency, or backup-retention period is approved by this ADR.

G2-02 remains open and must be resolved before Foundation Readiness Gate acceptance. Engineering must later evaluate provider capabilities, independent backup options, cost, recovery needs, and perform a restore test before proposing targets to the OWNER.

### 7. CI/CD responsibility

- **GitHub Actions** is the CI authority for pull-request verification.
- **Hostless** is the deployment/CD authority for the approved application resources.
- Hostless PR preview environments may be used if the platform supports them.
- Do not create a second competing deployment pipeline.
- Required CI checks, branch protection, deployment triggers, and rollback behavior are engineering implementation tasks and must be verified.

## Repository organization

The workspace structure and package responsibilities are governed by ADR-021. All implementation must follow that layout. Do not introduce additional workspace members, move responsibilities between packages, or add unrelated root-level documents without an explicit OWNER-approved decision.

Documentation ownership is grouped by purpose:

- `docs/product/`: product scope, user flows, product decisions, and glossary.
- `docs/requirements/`: atomic testable requirements and acceptance criteria.
- `docs/architecture/`: architecture overview, ADRs, and technical specifications.
- `docs/planning/`: roadmaps, gates, blocker registers, and traceability.
- `docs/security/`: threat model and security design.
- `docs/operations/`: deployment, recovery, and operational runbooks.

Do not duplicate canonical decisions across files. Other documents summarize and link to the canonical ADR or register.

## Consequences

- G0-01 is resolved as a conditional authorization; execution remains blocked until all G0 blockers are closed. G0-10 is resolved at OWNER-authority decision level: only the OWNER may authorize recovery; proof and implementation evidence remain to be specified.
- G0-14 remains open for metadata inventory and separate retention approval.
- G0-15 and G0-16 are resolved at policy level; technical reliability and job taxonomy remain validation tasks.
- G1-13 is resolved at decision level; the test account must still be provisioned and isolation verified.
- G2-02 remains open because backup/recovery was deferred.
- G2-04 is resolved at responsibility level; CI/CD workflows and protections must still be implemented and tested.
- Foundation implementation may begin only after documentation reconciliation and G0 closure are verified. Product-feature implementation may not begin until the Foundation Readiness Gate is passed and the OWNER accepts it.

## Validation checklist

- [ ] One-time OWNER bootstrap secret is never exposed and cannot be reused.
- [ ] Concurrent bootstrap attempts cannot create multiple OWNER identities.
- [ ] Current message content remains transient in the synchronous path.
- [ ] BullMQ persisted job payloads contain metadata only.
- [ ] Duplicate/reconnected socket events do not repeat side effects.
- [ ] Test and production WhatsApp credentials/auth state are isolated.
- [ ] Metadata inventory and proposed retention schedule are submitted for OWNER approval.
- [ ] GitHub Actions required checks pass on pull requests.
- [ ] Hostless is the only deployment/CD authority.
- [ ] Backup/recovery decision and restore evidence are completed before G2 closure.

