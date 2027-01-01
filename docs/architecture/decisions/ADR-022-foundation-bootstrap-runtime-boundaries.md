> **IMPLEMENTATION STATUS RECONCILIATION — 2027-01-01:** This ADR records the OWNER's foundation authorization and runtime boundaries. Its original conditional G0 bootstrap wording is historical: the approved foundation has since been implemented in the repository and configured CI passed at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). The Foundation Readiness Gate, live runtime, external operations, and OWNER acceptance remain distinct and are not declared passed by this note. Product-feature and production authorization exclusions remain in force.

# ADR-022: OWNER Identity and Runtime Boundaries

- **Status:** APPROVED
- **Date:** 2026-12-26
- **Decision owner:** OWNER
- **Decision type:** Foundation architecture and implementation authorization
- **Related:** ADR-008, ADR-012, ADR-018, ADR-019, ADR-020, ADR-021; G0-01, G0-10, G0-14, G0-15, G0-16, G1-13, G2-02, G2-04

## Context

The repository audit identified unresolved foundation choices that affected OWNER identity configuration, WhatsApp event processing, test isolation, CI/CD responsibility, and readiness sequencing. The OWNER supplied explicit decisions on 2026-12-26. This ADR records those decisions so the implementation and all dependent documentation use one consistent baseline.

## Decisions

### 1. Foundation bootstrap authorization

The OWNER grants conditional authorization for foundation bootstrap. The authorization becomes executable only after documentation reconciliation is complete and all G0 pre-bootstrap blockers are closed with evidence or explicitly accepted by the OWNER. Until then, no application source-code bootstrap may begin. When the condition is met, the authorization is limited to:

- the approved repository/workspace bootstrap;
- application and shared-package shells;
- foundational configuration, database, security, and observability boundaries;
- test harnesses and technical compatibility spikes;
- CI verification and non-production foundation deployment work.

This authorization does **not** authorize BOT Private, BOT Grup, production WhatsApp rollout, automated monetization, or other deferred product features. The Foundation Readiness Gate remains mandatory. Baileys transport selection is final and foundation implementation proceeds; production use must still respect applicable platform terms and legal obligations and pass security and technical readiness checks. Those production considerations are not a provider-selection gate and must not be used to reopen transport evaluation or block foundation engineering.

### 2. OWNER and Master Bot identity configuration

Configure both WhatsApp numbers through deployment environment variables:

- `OWNER_WHATSAPP_NUMBER` — the single configured WhatsApp number recognized as OWNER.
- `MASTER_BOT_WHATSAPP_NUMBER` — the dedicated WhatsApp Business number used by the Master Bot.

These values are authoritative for the deployed environment. The OWNER number is not claimed by the first sender and cannot be changed through WhatsApp commands or a user-facing admin interface. A number change is made by the OWNER through deployment configuration and takes effect after redeployment. Validate both values at startup, normalize them to the agreed international number format, and fail fast if either is missing or invalid. Never log secret configuration or auth state.

Only the configured OWNER number may access the OWNER interaction path or authorize an OWNER-level recovery action. Operators and developers cannot independently authorize recovery. No separate recovery portal, passkey, recovery code, or out-of-band identity system is required for this WhatsApp-only product.

Do not add a separate one-time OWNER bootstrap-secret flow; the deployment configuration is the source of truth for OWNER identity.

### 3. WhatsApp message processing and queue boundary

Process current WhatsApp message content **synchronously in process memory** for the initial implementation.

- Do not persist message content in PostgreSQL or any durable datastore.
- Do not put message bodies, media payloads, transcripts, prompts/responses, or complete provider event objects into BullMQ job data.
- BullMQ is limited to durable background work that requires only identifiers and justified operational metadata.
- Do not introduce a separate ephemeral message-content store or TTL handoff under this decision.
- Keep only justified content-free operational telemetry. **Inbound message receipts/idempotency records are not authorized.** ADR-025 (2026-12-29) supersedes this earlier wording and requires ready-only inbound acceptance with no durable inbound deduplication or replay.

Synchronous processing is a selected architecture constraint, not a claim that reliability is already proven. For inbound events, ADR-025 requires a ready-runtime/freshness gate: messages received while unavailable and stale events delivered after recovery are ignored, never queued or replayed. Any in-memory duplicate suppression is scoped to the active process/socket generation. Engineering must validate process crashes, reconnects, history-sync behavior, stale-event rejection, and ambiguous outbound outcomes. If measured acceptance criteria cannot be met, stop and submit evidence and a new design for OWNER review. Do not silently switch to a persisted or ephemeral message-body queue.

### 4. Metadata inventory and retention

Engineering must prepare a field-level metadata inventory using data minimization as the governing principle. For every field, record purpose, source, sensitivity, access boundary, proposed retention, deletion behavior, and operational dependency.

The OWNER selected the **recommended design approach**, not any specific retention period. The inventory and proposed schedule require separate OWNER approval before retention periods are treated as approved or production enforcement is enabled.

### 5. WhatsApp test account isolation

Use a dedicated test WhatsApp Business account/number for integration testing.

- Test and production account identities, credentials, Baileys auth state, configuration, and storage must be isolated.
- Production session credentials must never be loaded by local development or test workloads.
- Do not use the production Master Bot number for routine integration testing.
- The test account does not authorize production usage. Production use remains subject to applicable platform terms, legal obligations, and the production readiness checks; this does not reopen Baileys transport selection.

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

- G0-01 was a conditional authorization at the time of the original decision. The foundation implementation has since proceeded under subsequent OWNER handover and implementation work; remaining readiness criteria are tracked separately and must not be used to describe existing source as absent. G0-10 is resolved at policy level: the configured OWNER WhatsApp number is the sole OWNER identity and only that identity may authorize recovery. Deployment configuration and runtime validation remain implementation tasks.
- G0-14 remains open for metadata inventory and separate retention approval.
- G0-15 and G0-16 are resolved at policy level; technical reliability and job taxonomy remain validation tasks.
- G1-13 is resolved at decision level; the test account must still be provisioned and isolation verified.
- G2-02 remains open because backup/recovery was deferred.
- G2-04 is resolved at responsibility level; CI/CD workflows and protections must still be implemented and tested.
- Foundation implementation may begin only after documentation reconciliation and G0 closure are verified. Product-feature implementation may not begin until the Foundation Readiness Gate is passed and the OWNER accepts it.

## Validation checklist

- [ ] `OWNER_WHATSAPP_NUMBER` and `MASTER_BOT_WHATSAPP_NUMBER` are validated at startup and are never logged.
- [ ] Only the configured OWNER number reaches the OWNER interaction and recovery authorization path.
- [ ] Changing either number requires deployment configuration update and redeployment.
- [ ] Current message content remains transient in the synchronous path.
- [ ] BullMQ persisted job payloads contain metadata only.
- [ ] Duplicate/reconnected socket events do not repeat side effects.
- [ ] Test and production WhatsApp credentials/auth state are isolated.
- [ ] Metadata inventory and proposed retention schedule are submitted for OWNER approval.
- [ ] GitHub Actions required checks pass on pull requests.
- [ ] Hostless is the only deployment/CD authority.
- [ ] Database backup/disaster-recovery design and restore evidence are completed before G2 closure. Baileys auth-state protection is a separate mandatory security control: encrypt persisted auth state, restrict runtime access, and provide session revocation/re-pairing. Do not treat deferred database backup policy as permission to expose or leave auth-state unprotected.

### Later OWNER decision — inbound availability gate (ADR-025)

The OWNER's final 2026-12-29 decision rejects durable PostgreSQL inbound message receipts and any deferred inbound processing. Only new events received after the server and bot runtime are fully ready may be processed. Events received while unavailable, or delivered later from history-sync/offline backlog/old socket generations, must be ignored. This later decision controls wherever earlier wording in ADR-022 suggests metadata-only inbound idempotency.
