> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This security review remains **NOT SECURITY APPROVED**, but its old pending-CI and “tests not executed” statements are historical. The configured CI passed for reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338), including unit/integration tests, type checks, lint, formatting, and builds. This does not close independent security review, complete tenant-boundary coverage, IANA review, authorized DNS-rebinding evidence, or OWNER risk acceptance. Do not re-open source work already recorded as implemented in the current backlog.

# WP-05 — AI Boundary & Security Engineering Review

**Review date:** 2027-01-01  
**Branch:** `sanjidewe/audit-worklog-2026-12-31`  
**Scope:** AI provider gateway and Alibaba Model Studio adapter, tool registry/orchestrator, role and tenant boundaries, Master Bot mention detection, link-fetch SSRF controls, provider failures/timeouts, and secret redaction.  
**Status:** **ENGINEERING REVIEW IN PROGRESS — NOT SECURITY APPROVED**

## Executive result

The existing foundation has meaningful fail-closed controls: provider routing is explicit; tools must be registered; role checks and Zod parsing happen before tool execution; the Alibaba adapter does not include provider response bodies in HTTP error messages; Master Bot AI is restricted to `master-bot`; group role checks use live group metadata; and link fetching rejects redirects and checks DNS results.

The review did **not** establish that all security requirements are satisfied. The findings below remain open until their remediation and verification evidence are available. This document does not approve a product-contract change, residual-risk acceptance, or production exposure.

## Confirmed findings

### WP05-F-001 — Group mention contract differs from the documented behavior

**Priority:** P1 — High (user-visible activation and abuse boundary)  
**Evidence:**
- `apps/api/src/ai/master-bot-ai.service.ts`: `detectMasterBotGroupMention` only returns `mentioned: true` when one of the supported message context fields contains a `mentionedJid` matching a normalized configured bot identity.
- Literal text such as `@bot` or `@628...` without matching WhatsApp mention metadata is rejected.
- `apps/api/src/ai/master-bot-ai.service.spec.ts` explicitly asserts that literal `@bot` text is rejected and a JID mention is accepted.
- `docs/architecture/master-bot-ai-capability.md` currently says both a WhatsApp JID/LID mention and explicit `@bot` / `@<botNumber>` text mention activate AI. The second statement is not implemented.

**Conclusion:** Typing only a username or number as ordinary text does **not** activate the current group mention detector. Activation requires the actual WhatsApp mention metadata to match the configured bot identity. Private chat is different: the private-chat path does not require mention metadata.

**Required action:** Documentation is aligned to the implementation. Any change to make literal text sufficient is a product/abuse-boundary change and is **not implemented** in this review; it requires explicit OWNER approval.

### WP05-F-002 — SSRF test-injection fetch path does not pin the validated DNS address

**Priority:** P1 — High  
**Evidence:** `fetchSafeLinkSummary` resolves and validates DNS records, but when `options.fetchImpl` is supplied it calls that fetch implementation with the URL. It does not force the request to use the validated `pinned.address`. The production default path uses `pinnedHttpGet` and supplies a custom DNS lookup that pins the selected validated address.

**Impact:** The injected-fetch path can resolve the hostname independently after the validation lookup. If this option is used outside controlled tests, DNS rebinding protection is not guaranteed by the preflight lookup. Existing tests use this path for redirect and streaming checks, so those tests do not prove that the actual network connection is pinned.

**Engineering change:** The arbitrary `fetchImpl` seam was removed. The only injectable seam is now the pinned transport signature, which receives the exact validated address and address family. Production requests use `pinnedHttpGet` with a custom DNS lookup that returns only that address. Regression tests assert the validated address is passed to the transport and mixed public/private DNS answers are rejected before transport invocation. This closes the previously identified fetch-injection bypass in the application interface. A real network-level rebinding test is still required for full closure.

### WP05-F-003 — SSRF address classification is incomplete for some special-use IP ranges

**Priority:** P1 — High  
**Evidence:** `isPrivateOrReservedHostname` blocks common IPv4 private, loopback, link-local, carrier-grade NAT, and multicast/reserved ranges, and blocks common IPv6 loopback, unspecified, unique-local, link-local, multicast, and dotted IPv4-mapped private addresses. The IPv4 checks do not comprehensively cover all special-purpose/reserved ranges. IPv4-mapped IPv6 values expressed in hexadecimal form are not normalized into an IPv4 address before classification.

**Impact:** Some non-public/special-use destinations may not be rejected by the current hand-written classifier.

**Engineering change:** Added CIDR-based IPv4 and IPv6 classification, including private, loopback, link-local, carrier-grade NAT, documentation, benchmarking, multicast, reserved, IPv6 transition/special-use, and IPv4-mapped IPv6 handling. Added deny vectors and public IPv4/IPv6 controls. The range table still requires independent security review against the current IANA special-purpose registries before calling coverage exhaustive.

### WP05-F-004 — DNS resolution has no explicit deadline

**Priority:** P2 — Medium  
**Evidence:** `fetchSafeLinkSummary` awaits `dns.lookup(hostname, { all: true })` (or injected equivalent) before entering the HTTP request timeout. The five-second timeout is applied to the HTTP request, not the DNS lookup.

**Impact:** A slow or stalled resolver can hold a request beyond the documented link-fetch timeout.

**Engineering change:** DNS resolution is now bounded by a five-second deadline using a helper that clears its timer on either outcome. The OS resolver operation itself is not cancellable through Node's `dns.lookup`; the caller is bounded, but an underlying resolver request may complete after the deadline.

### WP05-F-005 — HTTP socket timeout is an inactivity timeout, not a total request deadline

**Priority:** P2 — Medium  
**Evidence:** `pinnedHttpGet` uses `req.setTimeout(timeoutMs)`. Node request timeout behavior is an inactivity timeout; a peer that continues to send data slowly can extend total elapsed time. The fetch-injection path uses `AbortSignal.timeout`, but the production pinned transport does not have an independent absolute deadline around the full DNS-plus-connect-plus-response lifecycle.

**Impact:** The stated five-second timeout is not proven as a strict wall-clock upper bound for the full link fetch.

**Engineering change:** The pinned HTTP transport now has an absolute five-second request deadline and destroys the request on expiry. DNS is separately deadline-bounded. A slow-drip integration test against a local controlled server remains outstanding.

### WP05-F-006 — Tool registry does not itself establish trusted actor context or universal strict-object schemas

**Priority:** P1 — High  
**Evidence:**
- `ToolExecutionContext` contains `accountId`, `actorRole`, and `correlationId`; `ToolExecutionRegistry.execute` trusts these supplied values and checks the role against the registered tool.
- The registry does not authenticate the context or resolve the account/role itself. The trusted application boundary must supply those values.
- Zod validation uses each registered schema's own semantics. A normal `z.object(...)` schema may strip unknown keys; strict rejection is only guaranteed when the tool schema uses `.strict()`.
- The current OWN BOT status tool uses `z.object({}).strict()`, but registry-wide strictness is not enforced.

**Impact:** A future caller that constructs context from untrusted request fields could undermine role/tenant authorization. Future tool authors may unintentionally accept or silently strip unexpected fields.

**Engineering change:** Registry execution now rejects blank account IDs and correlation IDs before role/schema checks. Strict Zod schema behavior is covered by a regression test. This is fail-closed input hardening, not proof of identity authentication: the registry still relies on the application caller to supply account and role from a trusted server-side authentication/identity-resolution boundary. Full provenance proof remains open; do not describe the registry itself as authenticating the actor.

### WP05-F-007 — Tenant isolation evidence is narrow and incomplete

**Priority:** P1 — High  
**Evidence:** The current registered OWN BOT status tool calls `findByUserAccountId(context.accountId)` and then `getBotStatus(context.accountId, bot.id)`. Its unit test verifies that a second account does not receive the first account's bot. This is positive evidence for this one read-only tool. The AI registry and orchestrator do not independently enforce ownership for arbitrary future tool implementations, and this test does not cover all repository read/write/disconnect/delete paths.

**Impact:** Tenant isolation cannot be generalized from one tool to the whole application or repository layer.

**Engineering change:** OWN BOT lifecycle updates now include `userAccountId` in the SQL predicate. Added `deleteByUserAccountId(userAccountId, botId)`, which deletes only the canonical bot identity matching both values, preserving the existing cascade path. Existing account-scoped lookup/status checks remain in place. Full repository inventory and two-account negative tests for all read/update/disconnect/delete paths remain outstanding.

### WP05-F-008 — Secret redaction evidence is incomplete

**Priority:** P1 — High  
**Evidence:** Alibaba adapter deliberately omits provider response bodies from non-2xx errors. However, no evidence in the reviewed AI boundary proves a central sanitizer for arbitrary provider/network exceptions, nested causes, URL query values, authorization headers, prompts, images, or identifiers at all logging/error boundaries. Master Bot request context temporarily holds message content in RAM by design; this review does not establish that all callers/loggers avoid serializing it.

**Impact:** A later caller or logger could expose secrets or private request content even though the Alibaba HTTP status error is sanitized.

**Required action:** Introduce/verify a central safe error mapping and structured redaction policy at log boundaries. Add canary tests that inject API keys, bearer tokens, phone/JID values, message text, image markers, and provider response fragments, then assert they do not appear in logs, thrown public errors, traces, or test artifacts.

## Existing controls observed

- `AiProviderGateway` routes only to explicitly registered provider IDs and rejects blank model identifiers.
- `AiToolOrchestrator` bounds tool rounds and calls per round, validates call identifiers, and routes each tool call through the registry.
- `ToolExecutionRegistry` rejects unknown tools, unauthorized roles, and Zod-invalid inputs before calling tool code.
- Alibaba adapter validates HTTPS base URL shape, applies an AbortSignal timeout, rejects malformed provider responses, and does not expose non-success response bodies.
- Group authorization resolves the participant against live provider metadata and denies missing/unmatched identities; metadata-provider failure prevents feature execution.
- Master Bot AI rejects non-Master-Bot IDs; request-level timeout aborts the provider signal and clears temporary request context in `finally`.
- Link reader rejects redirects, limits response bodies to 256 KB, and uses a pinned-address HTTP transport by default.

These controls are not substitutes for the open findings or end-to-end evidence.

## Verification gaps

The following evidence is still required before closing WP-05:
1. Full tool registration inventory, strict-schema review, role matrix, and prompt-injection regression tests.
2. Authenticated context provenance tests and complete two-tenant repository ownership matrix.
3. DNS deadline, absolute network deadline, full IPv4/IPv6 special-use test matrix, redirect, and DNS-rebinding tests using the actual pinned transport.
4. Provider timeout, abort, network failure, malformed payload, oversized response, and caller-visible sanitized-error tests.
5. Log/error/trace canary scan for secrets, identifiers, prompts, and provider payload fragments.
6. Full workspace build and relevant Vitest suites with recorded results. No test or CI pass is claimed by this review document.

## OWNER change control

- No product behavior or permission model is changed by this review.
- The existing group mention contract remains WhatsApp metadata-based until OWNER explicitly approves literal text mention activation.
- No new tool, permission, tenant behavior, data retention, provider, or public capability is authorized here.
- P0/P1 risks remain open pending OWNER review. Engineering documentation is not risk acceptance.
- No merge, deployment, or production security approval is implied.

## Status

- Source review: **PARTIAL — findings recorded**.
- Mention behavior/documentation alignment: **DOCUMENTATION CORRECTION REQUIRED**.
- Tool/role boundary: **PARTIAL — caller provenance and strict schema policy open**.
- Tenant isolation: **PARTIAL — one tool tested; full repository inventory open**.
- SSRF: **OPEN — address coverage and timeout/pinning evidence gaps**.
- Secret redaction: **OPEN — centralized evidence missing**.
- Runtime/build/test verification: **PENDING**.
- OWNER residual-risk acceptance: **PENDING**.
- Production security approval: **NOT GRANTED**.


## Follow-up engineering evidence (2027-01-01)

Commits on this branch after the initial review:
- `ab3545ac855237a1b000ac4e61302a7768b54cc` — initial ownership mutation scoping (superseded by corrected cascade-safe implementation).
- `3cbe05462c50eb1690ce271f3deaf23439eeac9c` — owner-scoped bot deletion and update predicate.
- `3f154296ed5daad691d6e191a3b4c8b1a34058a8`, `3ea1bb67ef7975315ae3cc3e86d0348d33854c34`, `106ff27b28a2ae0835be04963ad99e87e72a578a`, `1aa4be61c4b71b89078ed1ce9ae5d557344dc8a4` — SSRF transport, address classification, deadline, and hostname normalization changes.
- `51da891acb44ae711ea9179457acfbd86901a1c3` — SSRF regression tests.
- `8200e5d78e2c58caf96a5713e50c54afe44f2b41`, `f4cc12b465c3fb4c74cf420b0600ed59ced79945` — tool context and strict-schema regression coverage/hardening.

The CI run was pending at the time of this historical review. It is superseded by the later successful configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338) for reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f`. Remaining closure blockers include live-network SSRF tests, complete repository ownership coverage, and a trusted identity provenance boundary that cannot be established solely by the generic tool registry.


---

## Current-HEAD verification reconciliation — 2027-01-01

This section supersedes the older statement that current-branch runtime/build/test verification is wholly pending.

At HEAD `73873a484c3627ec6ab007a0ce466ccd66d5cc69`, the source contains the provider/tool boundary, registered-tool requirement, role checks, Zod input parsing, bounded orchestration, Master Bot identity restriction, authentic WhatsApp mention-metadata check, provider error handling, and SSRF-oriented DNS/address/pinned-transport/redirect/size/deadline controls.

**CI-CONFIRMED:** GitHub Actions runs [53016900997](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016900997) and [53016908407](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53016908407) both passed for the exact HEAD, including tests, type checks, lint, formatting, and builds.

This does not change the review disposition: **ENGINEERING REVIEW IN PROGRESS — NOT SECURITY APPROVED.**

The following remain OPEN:
- trusted provenance of actor identity at the tool-execution boundary;
- complete tenant-isolation review across all repositories/tools;
- consistent strict-schema enforcement for all registered tools;
- end-to-end secret and diagnostic redaction coverage;
- independent live-network SSRF verification for special-use IPv4/IPv6 ranges, DNS edge cases, and timeout/pinning behavior; and
- OWNER review/acceptance of P0/P1 residual risks where required.

Do not describe the controls already present in source as absent. Do not treat green CI as security approval, penetration-test evidence, or production authorization.

---

## Working-branch implementation update — 2027-01-01

**Working branch:** `sanjidewe/continue-01012027`

The following source changes were made after the review snapshot above. They update implementation evidence only; they do not grant security approval.

### Tool and tenant boundary follow-up

- `packages/server-core/src/tool-execution-registry.ts` now requires each registered input schema to be a Zod Object and applies `.strict()` centrally before execution. This closes the registry's prior silent unknown-key stripping behavior for registered tools.
- `apps/api/src/whatsapp/onboarding/onboarding.service.ts` now documents that the account and role passed to the AI workflow are sourced from the verified provider-identity/account resolution and configured OWNER-identity resolution paths, not message text or model output. This documents the present caller provenance; it is not a general authentication mechanism inside the registry.
- OWN BOT request deletion now includes owner-account scope in the database delete predicate. Recover and cancel operations verify ownership before acquiring the runtime lease and recheck after acquisition.

### SSRF follow-up

- The production transport remains a pinned HTTP(S) request with a custom lookup that returns only the validated address.
- The special-use deny list now additionally rejects IPv4-mapped NAT64 prefix `64:ff9b::/96`, local-use NAT64 `64:ff9b:1::/48`, IPv6 ORCHIDv2 `2001:20::/28`, 6to4 `2002::/16`, and IPv6 documentation `3fff::/20`. Existing IPv4 `192.88.99.0/24` deny coverage now has an explicit regression vector.
- Regression coverage now includes these ranges, a public IPv6 control, invalid URL scheme/credentials, and a slow-drip response against the actual pinned HTTP transport to exercise its absolute deadline.
- These were implementation and test-source changes in the original review pass. The later reference HEAD CI has executed the configured test suite successfully; independent security evidence remains open. The independent IANA registry review and any separately authorized live DNS-rebinding exercise remain open.

### Safe logging and security-event follow-up

- `packages/server-core/src/security/redact-sensitive-values.ts` now provides bounded safe formatting for unknown thrown values, circular causes, nested causes, AggregateError, Buffer, Headers, URL, and URLSearchParams. Arbitrary error messages are excluded from operational log text because they may contain prompts, message bodies, URLs, provider payloads, or identifiers.
- API startup and WhatsApp runtime error logging now use this formatter.
- `packages/server-core/src/security/security-event.ts` defines an allowlisted structured record with UTC ISO-8601 timestamp, service, env, event_code, severity, optional error_code, categorical reason_code for tool/link rejection, job_id, correlation_id, and opaque tenant_ref. Its emitter is non-throwing so a logging failure cannot mask the original application error.
- The OWNER-approved proposal names eight event codes while describing nine. The ninth event code is not specified and has not been invented; the event taxonomy remains provisional until OWNER clarification.

### Verification disposition

- No tests/builds/CI were executed during the original implementation pass. Later configured CI passed at the reference HEAD; live network checks and deployment were not performed.
- Authenticated tool-context provenance, full repository tenant isolation, live DNS rebinding, independent IANA special-use review, and OWNER residual-risk acceptance remain separate open items.
- **Status remains: ENGINEERING REVIEW IN PROGRESS — NOT SECURITY APPROVED.**


---

## OWNER security-review clarification — 2027-01-02

The OWNER selected **AI-DEC-10 option B — Internal Engineering Review**.

- Security testing and review may be performed by the internal Engineering team.
- An independent security reviewer is not required by the OWNER decision.
- Engineering must provide the OWNER with the security test-results report and retain reproducible evidence.
- The existing WP-05 findings and verification gaps remain open until Engineering completes the applicable tests, records evidence, and documents remediation or residual risk.
- This decision does not constitute security approval, production authorization, or automatic acceptance of P0/P1 risks.
- The independent-reviewer requirement in earlier planning language is superseded by this OWNER clarification. The technical requirements for testing SSRF, DNS rebinding, tenant isolation, prompt injection, provenance, redaction, timeout and cancellation remain applicable as internal Engineering work.
