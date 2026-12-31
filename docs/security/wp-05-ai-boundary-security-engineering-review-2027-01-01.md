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

**Required action:** Replace the ambiguous fetch injection seam with a transport abstraction that can prove the connected address is the validated address, or make the injectable fetch path explicitly test-only and impossible to enable in production. Add a rebinding regression test against the real transport path. Do not treat current fetch-injection tests as proof of DNS pinning.

### WP05-F-003 — SSRF address classification is incomplete for some special-use IP ranges

**Priority:** P1 — High  
**Evidence:** `isPrivateOrReservedHostname` blocks common IPv4 private, loopback, link-local, carrier-grade NAT, and multicast/reserved ranges, and blocks common IPv6 loopback, unspecified, unique-local, link-local, multicast, and dotted IPv4-mapped private addresses. The IPv4 checks do not comprehensively cover all special-purpose/reserved ranges. IPv4-mapped IPv6 values expressed in hexadecimal form are not normalized into an IPv4 address before classification.

**Impact:** Some non-public/special-use destinations may not be rejected by the current hand-written classifier.

**Required action:** Use a maintained IP address classification implementation or a complete, reviewed CIDR policy covering IPv4 and IPv6 special-purpose ranges. Normalize IPv4-mapped IPv6 forms before classification. Add test vectors for all denied ranges and public control addresses.

### WP05-F-004 — DNS resolution has no explicit deadline

**Priority:** P2 — Medium  
**Evidence:** `fetchSafeLinkSummary` awaits `dns.lookup(hostname, { all: true })` (or injected equivalent) before entering the HTTP request timeout. The five-second timeout is applied to the HTTP request, not the DNS lookup.

**Impact:** A slow or stalled resolver can hold a request beyond the documented link-fetch timeout.

**Required action:** Bound DNS resolution with a deadline and ensure timeout cleanup does not leave an unobserved resolver rejection. Test delayed and failed DNS resolution.

### WP05-F-005 — HTTP socket timeout is an inactivity timeout, not a total request deadline

**Priority:** P2 — Medium  
**Evidence:** `pinnedHttpGet` uses `req.setTimeout(timeoutMs)`. Node request timeout behavior is an inactivity timeout; a peer that continues to send data slowly can extend total elapsed time. The fetch-injection path uses `AbortSignal.timeout`, but the production pinned transport does not have an independent absolute deadline around the full DNS-plus-connect-plus-response lifecycle.

**Impact:** The stated five-second timeout is not proven as a strict wall-clock upper bound for the full link fetch.

**Required action:** Add an absolute deadline covering DNS, connection, headers, and body consumption; destroy the request/response on expiry. Test a slow-drip response and stalled DNS.

### WP05-F-006 — Tool registry does not itself establish trusted actor context or universal strict-object schemas

**Priority:** P1 — High  
**Evidence:**
- `ToolExecutionContext` contains `accountId`, `actorRole`, and `correlationId`; `ToolExecutionRegistry.execute` trusts these supplied values and checks the role against the registered tool.
- The registry does not authenticate the context or resolve the account/role itself. The trusted application boundary must supply those values.
- Zod validation uses each registered schema's own semantics. A normal `z.object(...)` schema may strip unknown keys; strict rejection is only guaranteed when the tool schema uses `.strict()`.
- The current OWN BOT status tool uses `z.object({}).strict()`, but registry-wide strictness is not enforced.

**Impact:** A future caller that constructs context from untrusted request fields could undermine role/tenant authorization. Future tool authors may unintentionally accept or silently strip unexpected fields.

**Required action:** Ensure every entry point builds context from authenticated server-side identity only. Add a trusted-context construction boundary and tests proving caller-supplied role/account fields cannot override it. Establish an explicit registry policy for strict schemas (or require each tool to declare and test its input policy). Do not claim registry-level authentication that is not present.

### WP05-F-007 — Tenant isolation evidence is narrow and incomplete

**Priority:** P1 — High  
**Evidence:** The current registered OWN BOT status tool calls `findByUserAccountId(context.accountId)` and then `getBotStatus(context.accountId, bot.id)`. Its unit test verifies that a second account does not receive the first account's bot. This is positive evidence for this one read-only tool. The AI registry and orchestrator do not independently enforce ownership for arbitrary future tool implementations, and this test does not cover all repository read/write/disconnect/delete paths.

**Impact:** Tenant isolation cannot be generalized from one tool to the whole application or repository layer.

**Required action:** Inventory every user-owned repository method and side-effecting tool; require account scope in query predicates and mutation predicates; add two-account negative tests for read, update, disconnect, and delete. Verify database constraints and ownership joins against migrations.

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
