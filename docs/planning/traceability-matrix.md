> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This work-package record is retained for its detailed findings and implementation rationale. Its older branch/commit and pre-latest-CI status statements are historical. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status and remaining gates. Do not repeat source implementation already recorded as complete.

> **TRACEABILITY GOVERNANCE UPDATE (2026-12-30):** This matrix must be read with [Decision Reconciliation and Reporting Baseline](decision-reconciliation-and-reporting-baseline-2026-12-30.md) and the [OWNER Decision Register](owner-decision-register.md). The Owner decision inventory extends beyond PD-001–PD-020: OD-018–OD-023 are active decisions and must be represented in traceability. OD-007, OD-009, OD-018–OD-022, PD-008, PD-018, and PD-020 are not pending policy decisions. Map each to implementation and evidence; do not duplicate policy questions. OD-009 backup/PITR/restore must not be a blocker. Evidence from other branches/SHAs must not be attributed to this branch without verification.

# Decision and Requirement Traceability Matrix

**Status:** Updated for approved product decisions PD-001 through PD-020  
**Last updated:** 2027-01-01 (status reconciliation)

This matrix ensures approved decisions are represented in the canonical specifications and that later requirements connect to tests and implementation.

## Approved product decision coverage

| Decision ID | Decision summary | Canonical record | Related specification / ADR | Remaining traceability work |
|---|---|---|---|---|
| PD-001 | WhatsApp is the product channel. | Product Decisions | Product Overview, Architecture Overview | Validate the OWNER-selected Baileys linked-device integration and production security/technical readiness; do not reopen transport selection. |
| PD-002 | Earlier model: OWNER's WhatsApp number was the shared sender. | Product Decisions / Decision Log | Historical decision; superseded by PD-011 | Retained for history only. |
| PD-003 | Virtual bots are Bot Cloud configurations, not separate WhatsApp accounts. | Product Decisions | Product Overview, Glossary | Define bot ownership, configuration, routing, and isolation after feature discovery. |
| PD-004 | Earlier model: OWNER's normal WhatsApp sender was the platform sender. | Product Decisions / Decision Log | Historical decision; superseded by PD-011 | Retained for history only. |
| PD-005 | Product roles are OWNER and USER only. | Product Decisions | Product Overview, Glossary | Define and test role permissions and ownership boundaries. |
| PD-006 | Initial USER onboarding prompt is fixed. | Product Decisions | Onboarding | Test exact first-time non-OWNER response. |
| PD-007 | Initial USER choices are BOT Private and BOT Grup. | Product Decisions | Onboarding | Define selection and follow-up behavior after Foundation Readiness Gate; validate BOT Grup feasibility separately. |
| PD-008 | Do not persist WhatsApp message bodies or full conversation transcripts. | Product Decisions | Architecture Overview, ADR-012 | Verify no message content leaks into database, queues, logs, traces, backups, or error reporting. |
| PD-009 | BOT Private is for personal use by the USER who configures it. | Product Decisions | BOT Private Specification, Glossary | Defer feature discovery until after Foundation Readiness Gate. |
| PD-010 | Bot Cloud is not an AI chatbot; no internal conversation archive or persistent conversational memory. | Product Decisions | Product Overview, Architecture Overview, ADR-012 | Test transient message handling and content-free operational records. |
| PD-011 | Dedicated Master Bot sender plus separate OWNER personal WhatsApp identity. | Product Decisions | Product Overview, Glossary, ADR-013 | Validate the Master Bot primary phone, linked-device setup, deployment-configured OWNER and Master Bot numbers, and sender-to-account mapping. |
| PD-012 | A recognized OWNER is routed into a dedicated OWNER path. | Product Decisions | Onboarding, ADR-013 / ADR-016 | Test OWNER recognition and isolation from USER onboarding; detailed OWNER commands remain TBD. |
| PD-013 | A non-OWNER becomes a USER through first valid interaction; no manual website signup. | Product Decisions | Onboarding | Test automatic account provisioning only for an eligible event received while READY; stale/offline events must not enroll a sender or create records. |
| PD-014 | Earlier Meta webhook / BSUID identity mapping. | Product Decisions | Historical decision; superseded by PD-020 / ADR-018 | Retained for history only; validate Baileys JID/LID mapping under PD-020. |
| PD-015 | Earlier Meta Business App + Cloud API Coexistence direction. | Product Decisions | Historical decision; superseded by PD-020 / ADR-018 | Retained for history only. |
| PD-016 | AI only reasons about current input and selects/operates authorized tools. | Product Decisions | Product Overview, ADR-016, ADR-010 | Test structured tool selection, schema validation, authorization, idempotency, and no persistent prompt/response storage. |
| PD-017 | Public informational website only; no website backend or dashboard. | Product Decisions | Product Overview, ADR-015 | Test Next.js static export and Hostless static deployment; approve website content before public release. |
| PD-018 | Automated paid plans, subscriptions, payments, billing, usage charging, and in-platform monetization are excluded from the current scope; OWNER handles commercial arrangements manually/off-platform. | Product Decisions | Product Overview, Pre-Implementation Blocker Register | Verify no payment/billing/monetization modules or requirements are introduced without a separate OWNER-approved scope change. Manual arrangements do not imply a free product or free tier. |
| PD-019 | A sender without a saved locale selects ID/EN before role-specific onboarding; save and reuse the preference. | Product Decisions | Onboarding Specification (FLOW-001), Product Overview | Test the bilingual selector for new OWNER/USER identities, saved-locale reuse, role-specific routing after selection, and localized onboarding controls. Finalize EN copy and locale-change behavior separately. |
| PD-020 | Use OWNER-selected Baileys linked-device transport with exact initial baseline @whiskeysockets/baileys@7.2.4; implementation proceeds and provider selection is closed. | Product Decisions | ADR-018, ADR-013, Product Overview | Test pairing, auth-state security, reconnect, JID/LID mapping, group behavior, ADR-025 online-only freshness rejection, group prefix filtering, and Node.js 26/Hostless compatibility. Inbound duplicate suppression, if used, is memory-only while READY; no durable inbound receipt or replay is allowed. |

## Architecture decision and technical validation coverage

| ADR | Topic | Status | Required evidence |
|---|---|---|---|
| ADR-013 | Separate Master Bot sender and OWNER identity | Approved — identity model retained; transport superseded | Deployment-configured OWNER identity, JID/LID mapping, linked-device ownership, and session recovery tests. |
| ADR-014 | WhatsApp Business App + Cloud API Coexistence | Superseded by ADR-018 | Historical record only; no active implementation requirements. |
| ADR-015 | Static public informational website | Approved | Static export and Hostless Site deployment without website backend. |
| ADR-016 | AI reasoning and tool execution only | Approved | Structured reasoning/tool-selection contract, backend authorization, and provider substitution tests. |
| ADR-017 | Meta webhook processing and idempotency | Superseded by ADR-018 | Historical record only. Do not carry forward its webhook retry, receipt, or durable idempotency mechanisms into Baileys; inbound acceptance and freshness are governed exclusively by ADR-025. |
| ADR-018 | Baileys linked-device transport and version baseline | Approved — OWNER-confirmed; implementation proceeds | Verify exact v7.2.4 installation, QR/pairing, encrypted auth state, reconnect, JID/LID mapping, group behavior, and runtime compatibility. ADR-025 governs online-only inbound freshness; no durable inbound receipts, queueing, replay, or catch-up. Any idempotency testing for other operations or durable jobs is separate. Before production, verify applicable platform terms/legal obligations and complete security/technical readiness; this does not reopen provider selection. |
| ADR-019 | npm Workspaces package manager | Approved | Verify clean Windows installation with npm install/npm ci, a single root package-lock.json, workspace dependency resolution, workspace scripts, and deterministic CI installation. Workspace layout is approved by ADR-021; dependency/build order must be implemented and verified. |
| ADR-020 | npm scripts for initial build/task orchestration; no Turborepo initially | Approved | Verify root/workspace scripts expose required workflows, enforce explicit task order, and propagate failures. |
| ADR-021 | Workspace structure and package responsibilities | Approved | Verify the seven approved workspace members, dependency direction, package ownership, and no circular dependencies. |
| ADR-022 | Foundation bootstrap and runtime boundaries | Approved | Verify deployment-configured OWNER and Master Bot numbers, OWNER-only recovery authorization, synchronous message processing, metadata-only BullMQ, test-account isolation, and CI/CD responsibility split. |
| ADR-023 | Initial HTTP adapter and engineering quality toolchain | Approved — compatibility validation pending | NodeAdapter compatibility spike; pinned Vitest/ESLint/Prettier versions and repeatable CI checks. |

## Requirement-to-test traceability

Initial foundation requirement records FR-001–FR-014, NFR-001–NFR-005, DATA-001–DATA-002, SEC-001–SEC-005, and INT-001–INT-002 are registered in the Requirements Register. Several are IN REVIEW and are not considered approved until the required OWNER decisions and implementation evidence exist. Detailed test IDs remain to be added as foundation work proceeds.

When requirements are approved, add one row per requirement:

| Requirement ID | Source decision(s) | Canonical specification | Acceptance test ID(s) | Implementation reference | Status |
|---|---|---|---|---|---|
| TBD | TBD | TBD | TBD | TBD | DRAFT |

## Consistency review

Before approving a specification or implementation change, check:

- Does it preserve all related approved PD decisions?
- Does it use glossary terms consistently?
- Does every new requirement have a source and stable ID?
- Are alternate and failure paths covered?
- Are data and security implications documented?
- Are external API claims verified against current primary documentation?
- Are acceptance criteria linked to requirements?
- Are all affected documents updated together?


## OWNER foundation decision traceability (2026-12-26)

| Decision | Canonical record | Requirement IDs | Verification |
|---|---|---|---|
| Deployment-configured OWNER and Master Bot identities | ADR-022 | FR-001, SEC-001 | Startup validation, OWNER routing enforcement, deployment-only number changes, and configuration redaction |
| Online-only synchronous inbound processing; metadata-only queue for unrelated background jobs | ADR-022, ADR-025, ADR-008 | FR-002, NFR-001, DATA-001, INT-002 | Prove offline/stale events are rejected before side effects; no inbound queue/receipt/replay; inspect database/queue/logs; test memory-only duplicate suppression while READY. Test durable-job idempotency separately. |
| Metadata minimization and approved operational retention schedule (OD-022) | Owner Decision Register OD-022; Data Inventory and Retention Proposal | DATA-002 | Verify cleanup windows: logs 7 days, security events 7 days, completed BullMQ jobs 24 hours, failed BullMQ jobs 7 days, outbound delivery receipts 7 days; verify zero-retention semantics, legal-hold handling, and bot-revocation precedence. |
| Dedicated WhatsApp test account | ADR-022 | FR-003, SEC-002, INT-001 | Environment isolation and OWNER-run test pairing evidence |
| Non-production database selection | G0-09; G1-13 | FR-012 | TEST_DATABASE_URL-only API runtime, matching direct migration endpoint, and OWNER local preflight |
| Connected Master Bot identity gate | ADR-018; G1-02; G1-06 | FR-013, FR-001 | Connected number matches MASTER_BOT_WHATSAPP_NUMBER before readiness; OWNER confirms in live pairing |
| Unsupported inbound message outcome | OD-002; G1-10 | FR-014 | Automated unsupported-media test and OWNER-run WhatsApp message-type matrix |
| GitHub Actions CI; Hostless CD | ADR-022 | FR-004 | PR checks and single deployment authority evidence |
| OD-009 — No database backup/PITR for current phase; catastrophic loss is handled by fresh PostgreSQL bootstrap and user re-registration/reconnection | Owner Decision Register, OD-009 | G2-02 | Verify fresh-database schema/migration bootstrap, application DB reconfiguration, readiness checks, and documented user re-onboarding. No restore test is applicable because restoration is intentionally out of scope. |
| OD-023 — Private Bot Click First response states; Group Bot silent-by-default behavior; internal actionable diagnostics remain required | Owner Decision Register, OD-023; OD-005; OD-022 | Product response contract / operational logging | Verify Private Bot PROCESSING/SUCCESS/ERROR/USAGE_LIMIT outcomes; verify Group Bot sends no routine processing/success/error reply; verify actionable internal diagnostics respect OD-022 retention and content minimization. No automatic retry/manual resend for failed or UNKNOWN outbound messages. |
| Approved repository layout | ADR-021 | NFR-002 | Workspace graph and dependency checks |


## Foundation engineering proposal traceability

| Topic | Canonical specification | Blocker | Verification / approval |
|---|---|---|---|
| ESM + NodeNext server module baseline | [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-05 | Node.js 26 clean build/runtime compatibility evidence |
| NestJS NodeAdapter | ADR-023; [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-06 | OWNER approval recorded; adapter compatibility spike and exact version pinning |
| Vitest + ESLint + Prettier toolchain | ADR-023; [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-07 | OWNER approval recorded; compatible versions pinned and repeatable CI checks |
| API/worker lifecycle and configuration | [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-08 / G0-09 | Startup, readiness, shutdown, config validation tests |
| OWNER identity and minimum data model | ADR-022; [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-10 / G0-12 / G0-13 | Deployment-variable validation, OWNER-only routing, Baileys fixtures, ERD and tenant-isolation tests |
| Metadata inventory and synchronous message reliability | [Data Inventory and Retention Proposal](data-inventory-and-retention-proposal.md); [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-14 / G0-15 | Owner-approved retention schedule recorded in OD-022; reconcile all data stores, complete engineering/security review, implement/test cleanup and zero-retention semantics; crash/reconnect/outbound tests and risk review |
| Metadata-only queue and security baseline | [Foundation Security Threat Model](../security/foundation-threat-model.md); [Foundation Engineering Baseline](../architecture/foundation-engineering-baseline.md) | G0-16 / G0-17 | Threat model draft exists; complete security review, strict payload schema tests, adversarial/negative security tests, and OWNER residual-risk acceptance |
| Atomic requirements and acceptance evidence | Requirements Register | G0-18 | Each requirement traced to automated/manual verification |


## Local WhatsApp integration verification traceability

| Work item | Canonical implementation / procedure | Requirement IDs | Evidence boundary |
|---|---|---|---|
| Local environment preflight and safe database selection | npm run preflight:whatsapp; npm run db:migrate:local | FR-003, FR-012, SEC-002 | CI verifies code; OWNER supplies private .env values and verifies against the dedicated non-production database. |
| Master Bot pairing and identity check | npm run pair:whatsapp -w @bot-cloud/api -- --mode qr | FR-013, INT-001 | Harness masks the configured test number and refuses mismatched/unverifiable connected identities; OWNER performs pairing. |
| Encrypted auth-state migration and API readiness | Real WhatsApp Integration Test Runbook | FR-013, SEC-004 | OWNER verifies encrypted migration, ready/not-ready, restart, and reconnect behavior. |
| Unsupported inbound message outcomes | WhatsAppOnboardingService and OWNER-run message-type matrix | FR-014 | CI tests explicit unsupported-media response; OWNER validates actual WhatsApp event types. |

## Physical database schema review traceability

| Work item | Canonical review | Blocker | Evidence / disposition |
|---|---|---|---|
| Physical schema and migration reconciliation | [Physical Schema Integrity Review — 2026-12-29](physical-schema-integrity-review-2026-12-29.md) | FND-03 / G0-13 | Source-level inventory and confirmed relationship/migration gaps recorded. Live Neon schema inspection, OWNER-approved deletion semantics, canonical bot identity model, forward-only migrations, and PostgreSQL negative tests remain open. |

## Historical remediation evidence — 2026-12-29

> Earlier CI run IDs in this matrix are historical and must not be used as current branch evidence. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). See the Development Implementation Backlog for the exact current source/verification split.

| Requirement / blocker | Implementation evidence | Automated verification | Remaining gate evidence |
|---|---|---|---|
| FR-015 / NFR-006 / OD-018 — ready-only inbound | Shared freshness and generation gates reject offline/history/backlog/old-generation/ambiguous events. Accepted event IDs are remembered in bounded memory even when dispatch fails; Group Bot commands use separate bounded in-memory duplicate suppression. | Existing freshness tests plus new no-replay, bounded-capacity, and Group Bot duplicate tests are present. CI-VERIFIED: run 52723717975 on SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f (38 files / 229 tests). | Controlled live WhatsApp E2E remains unauthorized without explicit OWNER approval. No durable inbound receipt or replay is introduced. |
| FND-01 / OD-019 / OD-020 / OD-021 — OWN BOT lifecycle and canonical identity | Canonical identity, explicit ownership/cardinality, cascade deletion, persistent logical lifecycle, verified phone separate from JID/LID identity, bounded reconnect retry bursts, typed auth-integrity failure handling, QR-linked recovery, and same-number fresh pairing remain implemented in the current branch. | Regression tests for LID/phone separation, transient reconnect failure and retry, auth integrity preservation, QR recovery, active-session idempotency, recovery-menu eligibility, and fail-closed revocation passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | Verify the current branch against PostgreSQL and actual Hostless single-owner topology; document cross-process session ownership and complete future bot-scoped artifact inventory. |
| FND-04 / OD-007 — encrypted auth state | Shared BOT_AUTH_ENCRYPTION_KEY is required in every runtime environment; no runtime key generation/rotation fallback; key ID/version and ciphertext integrity failures fail closed; existing encrypted state is preserved; Master Bot reloads durable encrypted state before reconnect; credential persistence failure revokes READY and closes the socket. | Unit/regression tests for key mismatch, corrupt/wrong-key ciphertext preservation, and transport close on persistence failure passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | Verify deployment secret-manager configuration and complete the manual Developer-operated key-rotation runbook before any rotation. OD-007 policy is APPROVED; do not describe it as undecided. |
| FND-02 / OD-004 — Worker | Registered Job Registry validates job names/payloads, enforces timeouts and idempotency keys, and maps unrecoverable failures to BullMQ's unrecoverable error path. Queue retention remains metadata-only. | Worker registry, PostgreSQL retention integration, and sanitized worker failure-diagnostic tests passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | Verify worker lifecycle against the current branch and Hostless deployment; no inbound message or message-dependent work may enter the queue. |




## Current implementation evidence — 2026-12-30

| Decision / requirement | Current code evidence | Test evidence | Remaining implementation / verification |
|---|---|---|---|
| OD-003 — active-session context | Active session lifetime is approved with no inactivity expiry; process restart must restore operation without storing prohibited message bodies. | `private_bot_sessions` persists sender-bot/USER/tool metadata; `pending_own_bot_interactions` persists pairing-code and revocation-confirmation state. Composite keys prevent duplicate logical rows; USER deletion cascades; OWN BOT revocation clears bot-scoped sessions. Restored Image Tools sessions require fresh input because prompts/media are intentionally not persisted. | PostgreSQL integration and service-restart regression tests cover tool restoration, pairing-code restoration, revocation-confirmation restoration, and account-deletion cascade. No prompt, message body, media, or transcript is persisted. Hostless multi-instance ownership remains separately tracked under OD-008. |
| OD-008 — single-region deployment | Singapore single-region direction is approved. | Current deployment topology and cross-process session ownership are not verified against Hostless. | Verify actual Hostless instance count, placement, secret injection, and one-owner-per-bot coordination before enabling multi-instance runtime ownership. |
| OD-011 — Alibaba AI provider direction | Alibaba provider gateway direction is implemented as an optional adapter; deterministic tools remain independent of AI. | Provider gateway/config tests exist; specific per-capability service integration and regional data-processing verification are NOT VERIFIED. | Select and verify each Alibaba capability (LLM/image/etc.) before wiring it into a feature; do not block non-AI core workflows. |
| OD-016 — permanent account deletion | Immediate permanent deletion policy is APPROVED. A permanent user-account repository delete primitive now relies on FK cascades for identities, OWN BOT identity/connection, encrypted auth state, and group configuration. | PostgreSQL integration test verifying cascade deletion of dependent rows passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | End-to-end orchestration must revoke/stop the OWN BOT runtime before invoking the repository delete primitive; the authorized user-facing deletion/confirmation flow is not implemented. No Trash/Archive. |
| OD-005 — failed outbound delivery | Baileys outbound methods make a single attempt; failures propagate to sanitized diagnostics; no automatic retry or manual resend. | `outbound_delivery_receipts` records every attempt before send; status starts `UNKNOWN`, provider ACK/DELIVERY/READ/PLAYED/ERROR updates it, ambiguous exceptions remain `UNKNOWN`, and late acknowledgements update receipts after restart. Receipts contain no recipient identifier or message body; direct-user receipts cascade on account deletion and OWN BOT receipts are removed on revocation. Seven-day cleanup is part of the hourly Worker retention job. | Transport tests cover acknowledgement, late receipt, and no-retry behavior; PostgreSQL tests cover status monotonicity, account deletion, and Worker tests cover the seven-day boundary. Live WhatsApp delivery verification remains OWNER-controlled. |
| OD-006 — consent, opt-out, and anti-spam | Policy is APPROVED; no complete consent/suppression/risk-scoring implementation is claimed. | No complete acceptance suite claimed. | Implement a fail-closed consent, opt-out, suppression, rate-limit, audit, and risk-scoring contract without inventing unspecified thresholds or bypass behavior. |
| OD-007 — shared auth key | Mandatory shared key, no automatic generation/rotation, fail-closed integrity errors, ciphertext preservation, durable Master Bot reload, and socket closure on credential persistence failure. | Config, auth-store, and transport regression tests passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | Secret-manager evidence and manual rotation runbook. |
| OD-018 / ADR-025 — inbound readiness | Strict freshness/generation gates, no durable replay, bounded in-memory dedupe after both successful and failed accepted processing. | Freshness, no-replay, and capacity tests passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | No live WhatsApp E2E without explicit OWNER authorization. |
| OD-019 / OD-020 / OD-021 — OWN BOT lifecycle | Canonical identity and ownership constraints, irreversible revocation, preserved auth state, retry/recovery handling, and fresh lifecycle after revocation. Socket-close failure now aborts permanent deletion; transport/session state is retained for a retry until close succeeds. | Runtime and database integration, reconnect/recovery, and fail-closed revocation tests passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | Hostless multi-process ownership proof and complete future bot-scoped artifact inventory. |
| OD-022 — retention | BullMQ completed/failed job retention is configured at 24 hours/7 days; outbound delivery receipts are retained for 7 days from attempt time. | PostgreSQL Worker integration verifies completed/failed job cleanup and outbound receipt expiry at the seven-day boundary. OWN BOT revocation and USER account deletion remove associated receipts immediately. | Application-log and security-event seven-day retention still require verification against the actual configured log sink/storage contract. |
| OD-023 — Private Bot and Group Bot responses | Private Bot PROCESSING/SUCCESS/ERROR behavior, safe error text with diagnostic propagation, Group Bot silence, and silent authorization denial with internal diagnostics. | Private, Group, and menu behavior regression tests passed in CI run 52723717975 (SHA 2816ff68a3814ae8502be741e84fb4cfa7cfd22f). | Verify live transport behavior only under existing OWNER authorization. |

## OD-009 — database loss and fresh-start recovery decision (2026-12-29)

| Decision | Owner-approved behavior | Engineering verification |
|---|---|---|
| No backup/PITR in current phase | Do not provision scheduled PostgreSQL backups, PITR, independent backup storage, or hidden substitute recovery copies. OWNER accepts permanent loss of the old database contents. | Verify the service can be configured against a newly provisioned PostgreSQL database, apply the authoritative schema/migrations, and pass readiness checks. |
| Catastrophic database loss | Treat the prior database contents as unrecoverable. Users must register again and reconnect/re-authenticate their bot sessions as required. | Document the operational runbook and verify fresh database bootstrap and user re-onboarding. Reconnection must not be represented as automatic restoration of old account/configuration data. |

## OD-019 — canonical bot identity and irreversible OWN BOT revocation

| Owner decision | Canonical record | Engineering requirements | Verification / remaining work |
|---|---|---|---|
| Master Bot and every OWN BOT have unique canonical bot identities; USER WhatsApp identity and OWN BOT WhatsApp identity are distinct; final 1:1 ownership cardinality (one USER to at most one OWN BOT); explicit `user_id → own_bot_id` ownership | Owner Decision Register, OD-019 | FND-03 / G0-13 | Canonical registry, ownership/type constraints, and forward-only migrations 0005–0007 are implemented. CI verifies clean PostgreSQL migration and negative/positive integrity tests. Remaining: ERD/data dictionary, representative upgrade path, and read-only live non-production Neon reconciliation. |
| `REVOKED` means permanent deletion of all OWN BOT-scoped data and runtime artifacts; USER account and separate USER identity remain unless separately deleted | Owner Decision Register, OD-019 | FND-03 / OD-016 | CI verifies deletion of canonical identity, connection, auth state, and group configuration; runtime/cache disposal, idempotency, and transport-close failure handling have tests. Inventory any future Worker job/artifact stores before enabling them and obtain OWNER local verification. |





## OD-020 — persistent OWN BOT session and REVOKED-only termination

| Owner decision | Canonical record | Engineering requirements | Verification / remaining work |
|---|---|---|---|
| Temporary transport interruption and server restart do not terminate the logical OWN BOT session; encrypted auth state is retained; reconnect reuses the same canonical bot identity; no user-facing DISCONNECTED state or ordinary disconnect action exists; REVOKED is the only terminal action | Owner Decision Register, OD-020; ADR-024 | FR-010; FND-01 / OD-019 | Runtime reconnect and auth-preservation tests, startup restoration, stale pairing cleanup, and revocation tests pass CI run [52561822610](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/52561822610). OWNER local runtime verification and non-production upgrade-path validation remain pending. |

## OD-021 — same-number reuse after permanent revocation

| Owner decision | Canonical record | Engineering requirements | Verification / remaining work |
|---|---|---|---|
| A WhatsApp number previously used by a REVOKED OWN BOT may be registered again only through fresh pairing as a new bot lifecycle; no old bot data may be restored or reused | Owner Decision Register, OD-021 | FND-03 / G0-13; OD-019 / OD-020 | Migration 0006 removes the old lifecycle state and active phone-number uniqueness applies only to existing bot rows; revocation cascades remove the old assignment. CI runtime tests verify the same number can be paired again under a different bot ID with no old auth state. OWNER local verification and future job/cache inventory remain pending. |


## OD-022 — approved operational metadata retention traceability

| Owner decision | Canonical record | Requirement / blocker | Verification / remaining work |
|---|---|---|---|
| Application Logs: 7 days; Security Events: 7 days; Completed BullMQ Jobs: 24 hours; Failed BullMQ Jobs: 7 days; Outbound Delivery Receipts: 7 days | Owner Decision Register OD-022; [Data Inventory and Retention Proposal](data-inventory-and-retention-proposal.md) | DATA-002; G0-14 | Implement TTL/cleanup for each actual storage location; test exact expiry boundaries, cleanup idempotency, active-job protection, content minimization, and operational visibility. Verify `0` means discard after event/completion and immediate operational use. |
| No inbound receipt retention; bot revocation overrides normal TTL | OD-018 / ADR-025; OD-019 / OD-020; OD-022 | DATA-001, DATA-002; FND-03 / G0-13 / G0-14 | Verify inbound receipts/message bodies never persist; verify REVOKED removes all bot-scoped records immediately and does not wait for ordinary retention. Apply only specifically documented lawful holds under OD-016. |
| Owner approval recorded; outbound receipt implementation verified | OD-022 | G0-14 | Seven-day outbound receipt cleanup and boundary tests are implemented. Application-log/security-event retention and production deployment evidence remain required; no production rollout is authorized by this record alone. |
