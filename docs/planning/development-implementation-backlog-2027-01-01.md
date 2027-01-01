# Development Implementation Backlog — 2027-01-01

**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/continue-01012027`  
**Baseline branch:** `main`  
**Baseline commit:** `41a34e3ecdfd30abc6ba64bbbda7416bb11a151a`  
**Purpose:** Reconcile stale implementation-status documentation and provide an evidence-based backlog for work that can be completed in the Development Engineering environment.  
**Scope:** Documentation and implementation planning only. This document does not authorize source-code implementation, live WhatsApp testing, production database changes, or deployment.

## 1. How to use this backlog

This is the current engineering work reference for the next Development Engineering implementation cycle. It supersedes older status snapshots where their implementation claims conflict with source and exact-HEAD CI evidence at the baseline commit above. Historical documents remain available for rationale and chronology; they must not be used as current status without revalidation.

Keep these states separate:

- **SOURCE IMPLEMENTED:** the implementation exists in the baseline source.
- **CI CONFIRMED:** the configured GitHub Actions checks passed for the exact baseline commit. This proves only the behaviors exercised by those checks.
- **IMPLEMENTATION OPEN:** a source change or integration is still required.
- **VERIFICATION OPEN:** source exists, but the required evidence is not yet available.
- **OWNER / EXTERNAL GATE:** requires an OWNER decision, external account/provider, environment, or authorized operational activity; it is not silently converted into a Development Engineering task.
- **DEFERRED / NOT IN SCOPE:** not part of the currently approved implementation scope.

Do not reopen an implemented component merely because an older plan still says it is absent. Do not mark a component complete merely because a file, test, or CI workflow exists.

## 2. Baseline facts

At baseline commit `41a34e3ecdfd30abc6ba64bbbda7416bb11a151a`:

- The repository has a monorepo workspace containing API, Worker, Website, shared packages, database, contracts, and server-core components.
- Database canonical identity relationships, foreign keys, supporting indexes, MASTER identity deletion protection, and corresponding Drizzle declarations are present in source.
- WhatsApp transport/runtime includes Baileys integration, encrypted auth-state persistence, pairing/reconnect lifecycle paths, READY/freshness guards, and PostgreSQL advisory runtime leases for OWN BOT.
- The Worker has a BullMQ PostgreSQL backend and a registered retention-cleanup job. This does not mean all future product job categories exist.
- AI provider abstraction, Alibaba adapter, registered tool execution, and security controls exist. Security review is not approved.
- GitHub Actions CI run [53019878567](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53019878567) completed successfully for this exact `main` HEAD.
- The working branch named above existed at the same baseline commit when this document was prepared. No implementation branch changes are assumed from another branch.

## 3. Development Engineering backlog

### DE-01 — Master Bot cross-process ownership verification

**Priority:** P1 — High  
**State:** SOURCE IMPLEMENTED / RUNTIME VERIFICATION OPEN  
**Area:** API WhatsApp runtime

**Current evidence:** `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts` creates a `PostgresOwnedBotRuntimeLease` for the canonical `master-bot` identity, acquires it before starting the socket, handles lease loss by marking the runtime not-ready and stopping the local transport, and releases it during shutdown or startup failure. The earlier WP-02 finding that this lease was absent is stale relative to baseline commit `41a34e3ecdfd30abc6ba64bbbda7416bb11a151a`.

**Work to complete:**
1. Review existing tests and identify uncovered lease lifecycle branches.
2. Add deterministic two-runtime contention coverage using isolated PostgreSQL.
3. Cover lease loss while the socket is active, startup failure after acquisition, reconnect after contention, and graceful shutdown ordering.
4. Ensure the lease remains held until socket shutdown has completed.

**Development acceptance evidence:**
- Unit/integration tests for acquire success, contention, lease loss, startup failure, and release ordering.
- Two-runtime integration test proving only one Master Bot socket owner can start.
- No production credentials or production database are used.

### DE-02 — Tool execution trust boundary and strict schemas

**Priority:** P1 — High  
**State:** PARTIAL IMPLEMENTATION / REVIEW OPEN  
**Area:** AI tool registry and application boundary

**Current evidence:** Tool registry performs registration, role checks, and schema parsing. It does not authenticate actor identity itself; it relies on the caller to provide trusted account and role context. Strict-object rejection depends on each registered schema unless enforced centrally.

**Work to complete:**
1. Trace every call site constructing `ToolExecutionContext`.
2. Ensure account and role values originate only from trusted server-side identity resolution, never directly from untrusted request/message fields.
3. Make the strict-object schema policy explicit and consistently enforced for registered tools, without weakening intentional schema contracts.
4. Add negative tests for forged role/account context and unexpected object keys.
5. Document the trust boundary and the responsibility of the caller.

**Development acceptance evidence:** call-site inventory, source changes if required, and tests proving untrusted input cannot self-assert account or role. Security approval remains a separate gate.

### DE-03 — Complete tenant-isolation repository inventory

**Priority:** P1 — High  
**State:** VERIFICATION OPEN / targeted implementation may be required  
**Area:** Database repositories and tools

**Current evidence:** Account-scoped OWN BOT lookup/status and lifecycle predicates exist. Existing evidence does not establish tenant isolation for every repository read, update, disconnect, recovery, and delete path.

**Work to complete:**
1. Inventory every repository method that reads or mutates USER-owned data.
2. Record required account scope for each method.
3. Inspect all tool and service call paths to ensure account scope is preserved end-to-end.
4. Add two-account positive/negative tests for read, update, disconnect, recover, and revoke/delete operations.
5. Correct any unscoped query found; do not redesign approved ownership semantics.

**Development acceptance evidence:** repository-method matrix, source references, and automated negative tests.

### DE-04 — Database migration preflight and upgrade fixtures

**Priority:** P1 — High  
**State:** VERIFICATION OPEN  
**Area:** Database

**Current evidence:** WP-01 schema/FK implementation and matching Drizzle declarations are source-confirmed; exact-HEAD CI passed. Isolated migration-upgrade/preflight fixtures for T18–T22 remain open.

**Work to complete:**
1. Build disposable PostgreSQL fixtures for malformed canonical MASTER identity, orphan source references, wrong-owner revoke targets, and non-OWN target identities.
2. Verify fail-closed preflight behavior for each documented T18–T22 case.
3. Apply the active migration chain to a disposable PostgreSQL instance and inspect physical FK/check/index names and delete actions.
4. Keep legacy migration artifacts outside the active migration path clearly identified.
5. Do not run these fixtures against a shared or production database.

**Development acceptance evidence:** repeatable fixture definitions, automated test output, and physical-schema assertions.

### DE-05 — Worker receipt cleanup partial-failure and overlap coverage

**Priority:** P1 — High  
**State:** VERIFICATION OPEN  
**Area:** Worker / retention

**Current evidence:** bounded receipt cleanup is implemented (maximum 1,000 rows per pass), status/cutoff eligibility is rechecked during deletion, and the registered retention job is present. Cross-instance overlap and a specific provider-success-then-delete-failure path remain open.

**Work to complete:**
1. Add a test where provider-confirmed success persistence succeeds but subsequent receipt deletion fails.
2. Verify a later cleanup pass safely converges without deleting ineligible rows.
3. Assess concurrent cleanup overlap across worker instances and choose a safe approach consistent with the existing approved design.
4. Verify retry/failure classification does not log job payloads or message content.

**Development acceptance evidence:** deterministic unit/integration tests against isolated PostgreSQL. Do not introduce new job categories or message-dependent deferred processing.

### DE-06 — Hostless logging and security-event contract

**Priority:** P1 — High  
**State:** IMPLEMENTATION / VERIFICATION OPEN  
**Area:** API, Worker, operational logging

**Current evidence:** Hostless stdout/stderr is the documented log destination and 14-day platform history is the approved retention boundary. A complete source inventory of emitted security events, redaction, and deployment configuration evidence is not closed.

**Work to complete in Development Engineering:**
1. Inventory API and Worker log emission sites.
2. Define the minimal sanitized security-event set needed by approved requirements.
3. Ensure structured events exclude message bodies, credentials, auth-state material, tokens, and unnecessary personal data.
4. Add tests for redaction and required event emission at the application boundary.
5. Document the expected Hostless configuration and the evidence that must be collected later.

**External gate:** actual Hostless configuration, log availability, and 14-day retention confirmation require authorized environment access; do not claim these from source tests alone.

### DE-07 — AI/SSRF security regression coverage

**Priority:** P1 — High  
**State:** PARTIAL IMPLEMENTATION / VERIFICATION OPEN  
**Area:** AI link-fetch boundary

**Current evidence:** pinned transport, address classification, and bounded DNS/request deadlines have been added. Independent security review of special-use IP coverage and a real network-level DNS rebinding/slow-drip test remain open in the WP-05 review.

**Work to complete:**
1. Add deterministic tests for all maintained IPv4/IPv6 special-use deny vectors and public-address controls.
2. Add controlled local-network integration tests for pinned address behavior, DNS edge cases, redirect rejection, and absolute request deadline.
3. Verify the tests exercise the production pinned transport path, not an arbitrary fetch seam.
4. Record the IANA registry review as a separate security-review item.

**External gate:** independent security review and any live-network test authorization remain separate from routine implementation.

### DE-08 — Onboarding and OWNER flow completion

**Priority:** P2 — Medium  
**State:** PRODUCT FLOW / IMPLEMENTATION OPEN  
**Area:** WhatsApp onboarding

**Current evidence:** initial click-first navigation and onboarding integration exist. Product documentation still lists OWNER actions, subsequent USER flows, language-change behavior, final English copy, and menu-state lifecycle as remaining scope.

**Work to complete only where an approved flow already defines behavior:**
1. Inventory existing OWNER and USER menu handlers against approved onboarding scope.
2. Complete missing handler/state transitions that are already specified.
3. Add unit tests for role-specific menu paths, language persistence/change, and expired/stale menu state.
4. Do not invent new OWNER commands, user-facing copy, or feature behavior; unresolved product details remain OWNER decisions.

### DE-09 — OWN BOT shared-capability execution integration

**Priority:** P1 — High for the approved SHARED GRUP initial capability  
**State:** PARTIAL / FEATURE CONTRACT DEPENDENCY  
**Area:** OWN BOT runtime and capability execution

**Current evidence:** OWN BOT pairing/session lifecycle and capability model exist. SHARED GRUP is the initial enabled capability by approved direction; SHARED PRIVATE remains disabled. The presence of a capability catalog is not proof of a complete execution path.

**Work to complete:**
1. Trace inbound OWN BOT events through identity, owner, capability, group-context, and execution authorization.
2. Identify which SHARED GRUP capability has an approved complete specification and acceptance criteria.
3. Implement only that approved capability path and bind it to the OWN BOT runtime.
4. Ensure sender/session isolation, group role authorization, and outbound sender correctness.
5. Add unit and isolated integration tests for allowed and denied paths.

**Blocker:** if no specific SHARED GRUP capability has approved requirements and acceptance criteria, stop at the traceability/specification gap and request OWNER approval. Do not invent a feature.

### DE-10 — BOT PRIVATE / BOT GRUP feature readiness

**Priority:** P2 — Medium  
**State:** NOT READY FOR BROAD IMPLEMENTATION  
**Area:** Product feature contracts

**Current evidence:** product options and foundational routing/security components exist, but complete approved feature catalogues and per-feature acceptance contracts are not established.

**Development Engineering work that can proceed now:**
1. Inventory existing handlers, registries, and tool implementations.
2. Map each existing implementation to an approved product specification and requirement.
3. Identify orphaned, placeholder, or undocumented behavior.
4. Produce a gap list without adding new user-facing behavior.

**Blocked until OWNER-approved specifications:** new BOT PRIVATE and BOT GRUP feature implementation, new commands, and behavior not already defined by approved product requirements.

## 4. Separate gates — not Development Engineering implementation tasks

The following must not be reported as completed by local code changes or ordinary CI:

- Real WhatsApp pairing, receive/send, reconnect, group behavior, and multi-process validation against a dedicated non-production account.
- Hostless deployment, service sizing, secret injection, actual logs/retention, and rollback.
- Production database access, production migration, or production data verification.
- Baileys policy/compliance and external provider eligibility decisions.
- Final security approval and OWNER acceptance of P0/P1 residual risks.
- Product-feature scope decisions and acceptance of new BOT PRIVATE/BOT GRUP behavior.

These activities require their own explicit authorization and controlled environment.

## 5. Explicitly deferred or excluded scope

Do not create implementation tasks for the following under the current approved baseline:

- Automated billing, subscriptions, payment gateway, quota charging, refunds, or self-service monetization.
- Persistent chat history, transcript archive, inbound-message queue/replay/catch-up, or persistent conversational memory.
- SHARED PRIVATE activation.
- Website dashboard, login, private user data, or website backend.
- Any new provider, transport, datastore, or architecture change without the required OWNER decision.

## 6. Recommended execution order

1. DE-01 Master Bot cross-process ownership.
2. DE-02 trusted tool context and strict schemas.
3. DE-03 tenant-isolation repository inventory.
4. DE-04 database migration preflight/upgrade fixtures.
5. DE-05 Worker partial-failure and overlap coverage.
6. DE-06 logging/security-event source contract.
7. DE-07 SSRF regression and security evidence.
8. DE-08 onboarding gaps already covered by approved flows.
9. DE-09 approved SHARED GRUP execution integration.
10. DE-10 feature readiness inventory for BOT PRIVATE/BOT GRUP.

This order is a proposed engineering sequence, not a change to product priority or OWNER approval.

## 7. Change-control and closure rules

- Source implementation, automated verification, live integration, deployment, and OWNER approval must be reported as separate facts.
- Every task closure must include exact branch/commit, changed source paths, tests added or affected, and the actual verification result.
- Never report tests as passed unless their execution output exists for the commit being reported.
- Never copy test totals or runtime claims from a different branch/commit without revalidation.
- A code change must not silently alter approved product behavior, data retention, identity semantics, authorization, or deployment boundaries.
- Do not edit this backlog to mark work complete based only on a plan or intention. Update the state only with source and evidence.

## 8. Baseline references

- [Branch Implementation Audit and Documentation Reconciliation — 2027-01-01](branch-implementation-audit-reconciliation-2027-01-01.md)
- [WP-02 WhatsApp Transport and Runtime Lifecycle Audit](wp-02-whatsapp-transport-runtime-lifecycle-audit-2026-12-31.md)
- [WP-03 Worker, Queue, and Retention Audit](wp-03-worker-queue-retention-audit-2026-12-31.md)
- [WP-05 AI Boundary and Security Engineering Review](../security/wp-05-ai-boundary-security-engineering-review-2027-01-01.md)
- [Approved product decisions](../product/decisions.md)
- [Approved architecture decisions](../architecture/decisions/)

## 9. Implementation execution update — 2027-01-01

This section records the Development Engineering implementation pass on branch `sanjidewe/continue-01012027`. It does not replace test, CI, live-integration, deployment, or OWNER approval evidence.

| Work package | Source implementation status | Verification / gate |
|---|---|---|
| DE-01 | Implemented socket shutdown acknowledgement and keep Master Bot lease held until shutdown completes, including reconnect ordering. | Runtime/two-process verification not run. |
| DE-02 | Enforced Zod Object schemas and strict unknown-key rejection centrally in the tool registry. Documented trusted account/role provenance at the current application call site. | Full call-site negative-test review and test execution not run. |
| DE-03 | Scoped OWN BOT revoke/abandon deletion to the owner account and moved recover/cancel ownership checks before runtime lease acquisition, with recheck after lease acquisition. | Full repository matrix and two-account test execution remain open. |
| DE-04 | Existing migration/preflight implementation retained; no additional source gap was established in this pass. | Disposable PostgreSQL T18–T22 upgrade fixtures and physical-schema checks not run. |
| DE-05 | Expanded receipt retention cleanup to include terminal success statuses so a failed immediate delete can converge on a later cleanup pass. | Partial-failure and multi-worker overlap tests not run. |
| DE-06 | Added a bounded safe error formatter, content-free structured security-event record builder, and non-throwing event emitter. API startup/runtime and Worker failure paths use the safe formatter/event contract. Four API runtime event types and Worker job failure are emitted. | OWNER supplied eight concrete event codes while describing nine as approved. The missing ninth code must be specified before the taxonomy is locked. Hostless configuration/retention remains external. |
| DE-07 | Extended IPv6 special-use deny ranges; expanded deterministic deny/public vectors; added a local slow-drip test against the actual pinned HTTP transport and URL rejection tests. | Tests have been authored but not executed. Independent IANA registry review and live DNS-rebinding evidence remain separate security gates. |
| DE-08 | Reconciled the current onboarding implementation against FLOW-001 and PD-006/007/012/013/019/021. The approved locale-selection, identity-role routing, initial USER prompt, and click-first three-choice main menu are already implemented; no source change was justified. | Detailed OWNER actions, locale changes, final EN wording, returning-user behavior, and general menu-state lifecycle remain unspecified OWNER/product decisions and were not invented. |
| DE-09 | Completed a source inventory of the capability catalog, admin-only `.gc open` / `.gc close` commands, live group authorization, and JOIN GRUP flow. | No exact initial SHARED GRUP capability contract is specified; implementation is blocked until OWNER confirms the intended capability set and acceptance criteria. |
| DE-10 | Completed source inventory of BOT PRIVATE Image Tools, BOT GRUP menu/commands/join flow, and the Master Bot AI path. Updated product/architecture documentation to distinguish source presence from approved product scope. | BOT PRIVATE catalogue/MVP and BOT GRUP detailed feature contracts remain unapproved. Existing AI conversational behavior also needs resolution against PD-016. No new features were added. |

**No tests, builds, CI runs, WhatsApp live checks, production database operations, or deployment were performed as part of this implementation pass.** Test files added or updated are source changes, not test results.

### DE-06 event-code clarification

The event codes explicitly present in the preceding OWNER-approved proposal are:

1. `RUNTIME_LEASE_LOST`
2. `IDENTITY_MISMATCH`
3. `AUTH_STATE_PERSISTENCE_FAILED`
4. `OUTBOUND_RECEIPT_PERSISTENCE_FAILED`
5. `TENANT_ACCESS_DENIED`
6. `TOOL_EXECUTION_REJECTED`
7. `AI_LINK_FETCH_REJECTED`
8. `WORKER_JOB_FAILED`

The proposal says nine codes, but only these eight are named. No ninth code has been invented. The structured event contract currently contains these eight until OWNER supplies the missing code.

### Current implementation commits

The following commit sequence records the implementation work. The latest branch HEAD must be checked before using this list as a final commit range:

- DE-01: `d27956a2c94d72d70848acfb86b63f1f86d53569`
- DE-02: `16738026a70630c22bb156e068c5edc6f77f617c`
- DE-03: `0dcd19fa5b6e6b8ea06bd48ee64761f214f21936`
- DE-05: `0914f236e17cb3437d1fb99f6ed74fc373124878`
- DE-06 / DE-07: subsequent commits on this branch; see the branch history for exact HEAD and changed paths.
