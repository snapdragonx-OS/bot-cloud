> **HISTORICAL DECISION-RECONCILIATION BASELINE — 2026-12-30:** This document records governance rules and decisions as of its named date. Its general rules remain useful, but its current engineering work list is superseded by the [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) and [Documentation Reconciliation](documentation-reconciliation-2027-01-01.md). Do not treat any older implementation/CI-pending statement here as current status.

# BOT CLOUD — Decision Reconciliation and Reporting Baseline

**Date:** 2026-12-30  
**Scope:** Documentation governance and status reconciliation on `docs/owner-decision-reconciliation-2026-12-30`  
**Base:** `sanjidewe/continue-development`  
**Status:** Reconciliation baseline; implementation evidence is not implied by this document.

## 1. Purpose and authority

This document prevents already-settled OWNER decisions from being repeatedly presented as undecided, reopened as blockers, or silently changed by engineering reports.

The current `docs/planning/owner-decision-register.md` is the authoritative policy source. Decision IDs and their latest approved wording control over older planning snapshots, draft proposals, historical progress reports, and stale blocker descriptions.

A decision being approved does **not** mean its implementation is complete. Reports must distinguish policy status from engineering status and evidence.

## 2. Settled decisions — do not ask again or reopen as policy blockers

| Decision | Settled OWNER direction | Reporting rule |
|---|---|---|
| OD-007 | One shared `BOT_AUTH_ENCRYPTION_KEY` across environments. Manual Developer-operated rotation only. Fail closed on missing/invalid/corrupt key; preserve encrypted auth state; never auto-generate/rotate/replace key. Rotation runbook requires user notification, old WhatsApp-linked session revocation, and fresh pairing. | Do not describe key strategy or rotation mode as undecided. Track only concrete implementation/runbook/test gaps. |
| OD-009 | No database backup or PITR in the current phase. Catastrophic loss means fresh PostgreSQL provisioning + current schema/migrations; old data is permanently lost and users re-register/reconnect/re-authenticate. | Backup/PITR/restore is not a foundation blocker. Do not recommend or implement hidden backup, snapshot, export, or recovery storage without a new explicit OWNER decision. Bootstrap verification is OWNER-REPORTED/OWNER-VERIFIED where recorded; do not claim independent verification. |
| OD-018 / ADR-025 | Accept inbound messages only when server and relevant bot runtime are fully ONLINE/READY and the event is demonstrably new within the active socket generation. Reject pre-ready, offline/history-sync/backlog, stale, old-generation, or ambiguous events; no replay. | Do not reopen the policy. Track whether code enforces it at the earliest callback and whether required tests/evidence exist. |
| OD-019 | Canonical bot identity and one USER–OWN BOT relationship; revocation/deletion is irreversible and bot-scoped as specified. | Do not re-propose identity/cardinality policy. Track implementation, schema, isolation and evidence gaps only. |
| OD-020 | Logical OWN BOT session survives temporary transport interruption and server restart; only REVOKED is terminal. Preserve encrypted auth state and reconnect the same logical bot. | Do not classify restart/disconnect as automatic revocation or expiry. |
| OD-021 | Reuse of a WhatsApp number after REVOKED requires fresh pairing as a new bot lifecycle; old bot data is not reused. | Do not ask whether old lifecycle data should be reused. |
| OD-022 | Retention: application logs 7 days; security events 7 days; completed BullMQ jobs 24 hours; failed BullMQ jobs 7 days; outbound delivery receipts 7 days. Zero-retention items are not retained after operational use completes. Revocation takes precedence over ordinary TTL. | Numeric durations are approved. Only inventory-to-schema reconciliation, cleanup implementation, and verification remain open. |
| PD-008 | Do not persist WhatsApp message bodies or full transcripts. | Do not propose message archive/transcript persistence as a foundation fix. |
| PD-018 | No automated paid plans, subscriptions, payments, billing, usage charging, or in-platform monetization in current scope. Manual/off-platform arrangements do not imply the product is free. | Do not add billing/quota/monetization as foundation work or assume a free product. |
| PD-020 | Baileys 7.2.4 selected. | Do not reopen the library selection absent a new explicit OWNER decision. |

## 3. Status vocabulary — mandatory in every report

Every item must carry two separate dimensions:

**Decision status:** APPROVED / PENDING / SUPERSEDED.  
**Implementation status:** NOT STARTED / IN PROGRESS / IMPLEMENTED / VERIFIED / BLOCKED / NOT APPLICABLE.

Use evidence level explicitly:
- **CODE-OBSERVED:** code path or schema inspected at a recorded commit.
- **CI-VERIFIED:** named CI run passed at the exact commit; state which checks it actually ran.
- **LOCAL-OWNER-REPORTED:** Owner reports local verification; do not relabel as independently reproduced.
- **INTEGRATION-VERIFIED:** controlled non-production external integration test completed with evidence.
- **PRODUCTION-VERIFIED:** production evidence, only when explicitly authorized and actually collected.
- **NOT VERIFIED:** no sufficient evidence.

Never convert APPROVED into VERIFIED. Never carry evidence from another branch/commit without confirming the same implementation exists at the target SHA.

## 4. Historical documents and stale-status corrections

The following old statements are superseded by the decision register:
1. Any statement that OD-009 backup/PITR policy is undecided, that backup/restore is mandatory, or that a restore exercise is required for foundation acceptance.
2. Any statement that OD-007 key strategy/rotation mode is undecided.
3. Any statement that OD-022 numeric retention durations are undecided.
4. Any statement that OD-018/ADR-025 inbound acceptance policy is undecided.
5. Any statement that OD-019/020/021 identity and lifecycle policy still needs Owner selection.
6. Any statement that Alibaba is an undecided provider direction. Alibaba is selected by OD-011; specific capability/model/endpoint/region availability and data-processing verification are engineering work, subject to the decision's boundaries.

Historical reports may remain for audit history, but must be labeled **HISTORICAL SNAPSHOT — NOT CURRENT STATUS** and must link here and to the Owner Decision Register. They must not be used as the current blocker list.

## 5. Current engineering work is not the same as unresolved Owner policy

The following can remain engineering blockers only when supported by current evidence:
- implementation and tests for ADR-025 earliest-callback freshness enforcement;
- physical schema, foreign keys, uniqueness, lifecycle and tenant-isolation reconciliation for OD-019–021;
- actual Worker lifecycle, registered job consumers, strict metadata-only payloads and failure/shutdown tests;
- OD-007 manual rotation runbook, secret access boundaries, fail-closed tests and controlled re-pairing procedure;
- OD-022 data inventory, TTL cleanup implementation, revocation precedence and deletion verification;
- threat model and security negative tests;
- Master Bot and OWN BOT controlled transport/session validation;
- Alibaba live contract and regional/data-processing verification;
- Hostless deployment, secret injection, health, restart and rollback validation;
- operational runbooks and exact-commit traceability.

Do not state any item is complete merely because it appears in a document or a mock/test fixture. Conversely, do not keep a settled policy in a pending list merely because its implementation remains incomplete.

## 6. Required report format

Every subsequent audit/status report must:
1. State repository, branch and exact HEAD SHA.
2. State the comparison/base SHA and whether evidence is from this exact branch.
3. List only newly discovered findings, changed statuses, or still-open engineering work.
4. For each finding, provide one stable Finding ID, priority, decision/requirement ID, exact file/symbol or schema object, evidence, impact, next action, owner, and verification criteria.
5. Reference prior Finding IDs for unchanged issues; do not create duplicate findings or restate unchanged background.
6. Explicitly say **NO CHANGE** for reviewed settled decisions when no policy change occurred, instead of repeating their rationale.
7. Never re-ask the Owner to decide OD-007, OD-009, OD-018–022, PD-008, PD-018, or PD-020 unless the Owner explicitly reopens them.
8. Separate facts, Owner-reported evidence, CI evidence, and unverified assumptions.
9. Do not claim a full source/runtime/live integration audit unless the corresponding work was actually performed.

## 7. Foundation gate handling

OD-009 must not appear as a backup/restore blocker. Fresh-database bootstrap is the approved loss-recovery model; its evidence is recorded separately and must not be confused with data restoration.

The Foundation Readiness Gate remains a distinct acceptance decision. It can remain NOT PASSED because engineering verification is incomplete, but reports must name the exact remaining criteria. Do not use stale historical blockers as substitutes for current evidence.

## 8. Change control

Only an explicit new OWNER decision can change an approved policy. Engineering may propose alternatives, but must label them as proposals and must not implement them before approval. Update the Owner Decision Register first, then synchronize traceability and status documents.

