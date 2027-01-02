# AI Orchestration — Work Documentation and Implementation Plan

**Repository:** snapdragonx-OS/bot-cloud  
**Target branch:** sanjidewe/AI-orchestration  
**Scope:** AI orchestration  
**Document type:** Engineering work baseline, implementation status, risk register, decision register, and ordered work plan  
**Status date:** 2027-01-02  
**Change authority:** OWNER retains authority over product decisions  
**Posture:** This document records source evidence and plans work. It does not authorize a product change, feature expansion, deployment, or production operation.

---

## 1. Purpose

This document establishes one scope-focused engineering reference for AI orchestration on the target branch. It distinguishes:

1. Capabilities already implemented in source.
2. Capabilities partially implemented or not yet mature.
3. Capabilities not implemented in the inspected AI-orchestration paths.
4. Verification and external/security gates that must not be mislabeled as missing source code.
5. Decisions requiring clarification before implementation can safely proceed.
6. An ordered work plan with completion evidence.

This is an engineering status and work plan. It is not a new product specification and does not amend any approved Product Decision (PD), Architecture Decision Record (ADR), OWNER instruction, or feature contract.

## 2. Product and scope protection

The following rules are mandatory throughout this work:

- Do not change, reinterpret, weaken, or silently extend OWNER-approved product decisions.
- PD-016 and ADR-016 remain controlling: AI is for reasoning about the current input and selecting/operating authorized platform tools; it is not an open-ended chatbot product and has no persistent conversational memory.
- ADR-010 remains controlling: Alibaba Cloud is the initial provider behind a provider-neutral adapter. It does not authorize a specific model, API surface, region, SDK, routing policy, or commercial choice beyond what is explicitly approved.
- ADR-012 remains controlling: no internal transcript archive or persistent conversational memory; process only the minimum current input/context needed for the approved operation.
- Existing source behavior is evidence of implementation, not proof that OWNER approved that behavior as a product capability.
- Where source behavior conflicts with an approved product decision, record the mismatch and obtain the required OWNER/product clarification. Do not silently change product behavior as part of an engineering cleanup.
- Do not implement feature-specific tools or user-facing behavior without an approved feature contract and acceptance criteria.
- Keep non-AI-orchestration product areas outside this document's implementation scope unless an explicit dependency is needed to explain an AI boundary.

### 2.1 Scope boundary: absence must not be inferred outside scope

This work plan is limited to AI orchestration. A capability not discussed or not inspected here is **not** thereby declared absent from Bot Cloud.

In particular, do not treat the following as “not implemented” merely because they are outside this work scope: WhatsApp transport and product flows, BOT PRIVATE/BOT GRUP feature definitions, OWN BOT lifecycle, database/domain capabilities, Worker functions, website, billing/commercial policy, deployment infrastructure, and other product functions. Where an AI integration dependency touches one of those areas, record only the specific integration boundary and refer to its own specification/backlog.

## 3. Status vocabulary

| Status | Meaning |
|---|---|
| **IMPLEMENTED** | Source implementation exists for the described capability and the inspected code supports the claim. Does not automatically mean runtime, production, security, or product acceptance is complete. |
| **PARTIAL** | Some source implementation exists, but integration, coverage, behavior, policy alignment, or required maturity is incomplete. |
| **NOT IMPLEMENTED** | The capability is not present in the inspected AI-orchestration implementation. This is not a claim about unrelated/out-of-scope areas. |
| **VERIFICATION OPEN** | Source exists, but the required test/runtime/security evidence has not been established for the target branch or environment. |
| **OWNER DECISION REQUIRED** | Work is blocked on an unresolved product, permission, capability, or risk decision. Engineering must not guess. |
| **EXTERNAL GATE** | Requires authorized provider, security reviewer, deployment environment, account, or operational evidence beyond ordinary source changes. |
| **OUT OF SCOPE / DEFERRED** | Not included in this AI-orchestration work plan. It is not a negative implementation finding. |

Assign status to a clearly defined capability, not as a blanket label for a whole subsystem.

## 4. Current implementation baseline

### 4.1 Implemented

| ID | Capability | Current evidence / location | Status |
|---|---|---|---|
| AI-IMP-01 | Provider-neutral provider contract and gateway | packages/server-core/src/ai-provider-gateway.ts | **IMPLEMENTED** |
| AI-IMP-02 | Explicit provider registration, routing by provider ID, model identifier validation | ai-provider-gateway.ts | **IMPLEMENTED** |
| AI-IMP-03 | Alibaba Model Studio provider adapter | packages/server-core/src/providers/alibaba-model-studio.provider.ts | **IMPLEMENTED** |
| AI-IMP-04 | Runtime configuration for initial Alibaba provider and model | apps/api/src/ai/ai-runtime.service.ts | **IMPLEMENTED** |
| AI-IMP-05 | Normalized provider request/response and tool-call contracts | gateway and Alibaba adapter | **IMPLEMENTED** |
| AI-IMP-06 | Tool registry with unique registration and lookup | packages/server-core/src/tool-execution-registry.ts | **IMPLEMENTED** |
| AI-IMP-07 | Central strict-object schema validation and Zod input parsing | tool-execution-registry.ts | **IMPLEMENTED** |
| AI-IMP-08 | Registered-tool allowlist and role checks before execution | tool-execution-registry.ts | **IMPLEMENTED** |
| AI-IMP-09 | Account ID and correlation ID presence validation in tool context | tool-execution-registry.ts | **IMPLEMENTED** |
| AI-IMP-10 | Bounded tool-call orchestration loop | packages/server-core/src/ai-tool-orchestrator.ts | **IMPLEMENTED** |
| AI-IMP-11 | Duplicate tool-call ID rejection and bounded round/call limits | ai-tool-orchestrator.ts | **IMPLEMENTED** |
| AI-IMP-12 | Provider continuation with assistant tool calls and tool results | Alibaba adapter and orchestrator | **IMPLEMENTED** |
| AI-IMP-13 | OWN BOT status read tool, scoped by authenticated account context | apps/api/src/ai/ai-runtime.service.ts | **IMPLEMENTED** |
| AI-IMP-14 | Master Bot AI service identity restriction and transient request context | apps/api/src/ai/master-bot-ai.service.ts | **IMPLEMENTED** |
| AI-IMP-15 | Text and image input path to provider | Master Bot AI service, runtime, Alibaba adapter | **IMPLEMENTED** |
| AI-IMP-16 | Bounded safe link extraction/fetch path with SSRF-oriented controls | Master Bot AI service | **IMPLEMENTED** |
| AI-IMP-17 | Request timeout/cancellation and temporary context cleanup | Master Bot AI service and provider adapter | **IMPLEMENTED** |
| AI-IMP-18 | Automated test source for gateway, adapter, registry, orchestrator, runtime and Master Bot AI | Corresponding spec files | **IMPLEMENTED** |

### 4.2 Partially implemented / not yet mature

| ID | Capability | Current state and gap | Status |
|---|---|---|---|
| AI-PAR-01 | One mandatory orchestration boundary for all AI-generated user-facing outputs | `runWorkflow()` and `runMasterChat()` both invoke `AiToolOrchestrator`. `AiRuntimeService` encapsulates `AiProviderGateway` as a private dependency; private and group Master Bot requests pass a server-resolved account ID and persisted role into the orchestration context. Group AI receives an empty per-request tool allowlist, and the registry rejects tool calls outside that allowlist. Regression tests cover orchestration delegation and request-scoped tool isolation. Exact-HEAD CI/build verification remains pending. | **IMPLEMENTED IN SOURCE / VERIFICATION OPEN** |
| AI-PAR-02 | Alignment of private and group Master Bot AI behavior with PD-016 / ADR-016 and OWNER clarification | The generic Private Chat `runMasterChat()` interception has been removed; `MasterBotAiService` now rejects non-group requests. Private AI remains available only through approved platform workflows such as the explicit `ai:` OWN BOT status flow, which uses `runWorkflow()` and `AiToolOrchestrator`. Group AI remains activated by authentic Master Bot mention and uses a server-resolved account context. Relevant referenced-message context, complete group context handling, and final policy alignment/verification remain open. | **PARTIAL — PRIVATE/GROUP ENTRY BOUNDARY IMPLEMENTED; GROUP CONTEXT VERIFICATION OPEN** |
| AI-PAR-03 | Multi-provider runtime readiness | Gateway supports registration of multiple providers, but current AiRuntimeService registers only alibaba-cloud. | **PARTIAL** |
| AI-PAR-04 | Provider capability declaration/negotiation | Normalized contracts exist, but a complete explicit capability model and feature-to-provider compatibility policy have not been established. | **PARTIAL** |
| AI-PAR-05 | Tool catalogue coverage | OWN BOT status tool exists. A complete, approved inventory of AI-callable tools and feature contracts is not established. | **PARTIAL** |
| AI-PAR-06 | Trusted actor/account provenance | Registry validates context fields and roles but relies on callers to supply trusted accountId and actorRole. Full call-site provenance evidence remains open. | **PARTIAL / VERIFICATION OPEN** |
| AI-PAR-07 | Tenant isolation across every AI-callable resource path | Account-scoped status tool evidence exists; a complete repository/tool ownership matrix and two-account negative evidence remain open. | **PARTIAL / VERIFICATION OPEN** |
| AI-PAR-08 | Side-effecting tool safety | Registry authorization and strict schemas exist; universal idempotency, confirmation, replay protection, and failure semantics for future side-effecting tools are not established. | **PARTIAL** |
| AI-PAR-09 | Usage and token accounting | Provider usage normalization/centralized accounting has not been demonstrated end-to-end. | **PARTIAL** |
| AI-PAR-10 | AI execution observability | Correlation IDs and safe security-event infrastructure exist; complete AI request/tool/provider lifecycle metrics and trace coverage have not been demonstrated. | **PARTIAL** |
| AI-PAR-11 | Error/log redaction assurance | Safe formatting and structured security-event code exist; comprehensive canary evidence across every AI logging/error/trace boundary remains open. | **PARTIAL / VERIFICATION OPEN** |
| AI-PAR-12 | SSRF assurance | Defensive source controls and regression tests exist; independent IANA special-use review and separately authorized live-network DNS-rebinding evidence remain open. | **PARTIAL / EXTERNAL GATE** |
| AI-PAR-13 | Test/CI proof for this target branch | Exact target-branch HEAD `d0a6a278824780041320df3565b9d2a2d24455db` passed CI run [#1082](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250495908): package/application builds and type-checks, 44 test files / 326 tests, lint, formatting and BullMQ PostgreSQL verification. | **EXACT-HEAD CI PASSED** |
| AI-PAR-14 | Production/security readiness | Engineering controls exist, but WP-05 explicitly remains NOT SECURITY APPROVED. | **PARTIAL / EXTERNAL GATE** |
| AI-PAR-15 | Approved Group AI video, audio and document understanding | DEC-12 video, DEC-13 audio and DEC-14 PDF understanding are implemented in source. Exact target branch HEAD `d0a6a278824780041320df3565b9d2a2d24455db` passed CI run [#1082](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250495908), including all 44 test files / 326 tests, package/application type-checks and builds, lint, formatting and BullMQ PostgreSQL verification. Live Model Studio compatibility and real WhatsApp end-to-end verification remain open for video/audio/PDF. | **SOURCE IMPLEMENTED / EXACT-HEAD CI PASSED / LIVE E2E OPEN** |

### 4.3 Not implemented in the inspected AI-orchestration paths

These are capability gaps, not decisions to add them. Their need and priority must be decided before implementation.

| ID | Capability | Current evidence | Status |
|---|---|---|---|
| AI-MISS-01 | Automatic provider fallback chain | Gateway rejects unknown/unregistered provider; no fallback chain established. | **NOT IMPLEMENTED** |
| AI-MISS-02 | Provider health registry/health-based failover | No provider health/failover subsystem established in inspected AI runtime. | **NOT IMPLEMENTED** |
| AI-MISS-03 | Cost-aware or capability-aware model routing policy | No such routing policy established. | **NOT IMPLEMENTED** |
| AI-MISS-04 | Orchestration-level retry/backoff policy | No general retry policy established in inspected orchestration engine. | **NOT IMPLEMENTED** |
| AI-MISS-05 | Central AI task/job lifecycle registry | No general AI task lifecycle subsystem established in inspected paths. | **NOT IMPLEMENTED** |
| AI-MISS-06 | General human-approval workflow for sensitive AI tool actions | No general approval workflow established in inspected paths. | **NOT IMPLEMENTED** |
| AI-MISS-07 | Basic Group AI video understanding | Baileys video download and caption forwarding; cancellable stream with 6,999,999-byte limit; one video per request; MIME validation; provider-neutral `videos` request field; Alibaba `video_url` Base64 adapter at 1 FPS; explicit `ALIBABA_MODEL_STUDIO_VIDEO_MODEL`; 120-second deadline; mandatory `AiToolOrchestrator`; no persistence. Regression tests and exact-HEAD CI passed. | **IMPLEMENTED IN SOURCE / CI PASSED / LIVE E2E OPEN** |
| AI-MISS-08 | Group AI audio understanding | Direct and quoted WhatsApp voice-note ingestion; bounded cancellable audio download; transient `input_audio` Base64 request through `AiToolOrchestrator`; dedicated Alibaba Model Studio Audio Understanding endpoint; explicit `ALIBABA_MODEL_STUDIO_AUDIO_MODEL`; one audio per request; AAC/AMR/FLAC/M4A/MP3/OGG/OPUS/WAV/WEBM/WMA; 7,000,000-byte application cap; 120-second deadline; provider 10-minute duration cap; no transcript/media persistence. Regression tests added. | **IMPLEMENTED IN SOURCE / CI AND LIVE E2E VERIFICATION OPEN** |
| AI-MISS-09 | Group AI question-driven PDF understanding | Baileys direct/quoted PDF ingestion; bounded cancellable stream; PDF signature/parseability/encryption/page validation; one PDF per request; 6,999,999-byte and 50-page application limits; explicit `ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL`; Alibaba Chat Completions `file_data` Base64 payload; question-only response policy; document-content prompt-injection boundary; mandatory `AiToolOrchestrator`; no persistent file/text/prompt/answer archive; safe unavailable/invalid/timeout/provider failure handling. Regression tests cover transport, service, runtime, parser and provider adapter. Exact target branch CI passed all 44 test files / 326 tests plus build, type-check, lint, formatting and BullMQ PostgreSQL verification. Live Model Studio/WhatsApp E2E remains open. | **IMPLEMENTED IN SOURCE / EXACT-HEAD CI PASSED / LIVE PROVIDER & WHATSAPP E2E OPEN** |

AI-MISS-07 video, AI-MISS-08 audio and AI-MISS-09 PDF understanding are implemented in source under OWNER-approved DEC-12/13/14. Exact target branch HEAD `d0a6a278824780041320df3565b9d2a2d24455db` passed CI run #1082 with 44 test files / 326 tests, builds, type-checks, lint, formatting and BullMQ PostgreSQL verification. Live Model Studio and real WhatsApp end-to-end verification remain open for these multimodal capabilities. Other gaps remain unapproved, deferred, or subject to separate OWNER decisions.

## 5. Risks and required controls

Risk ratings below are engineering assessments for prioritization, not pre-existing repository P0/P1 classifications.

| ID | Risk | Impact | Current control / gap | Required treatment |
|---|---|---|---|---|
| AI-R-01 | Direct Master Chat provider path bypasses orchestrator | AI behavior could bypass the tool allowlist, authorization and bounded execution boundary | **Resolved in current source:** both `runWorkflow()` and `runMasterChat()` invoke `AiToolOrchestrator`; `AiProviderGateway` is private to `AiRuntimeService`. Regression test added; exact-HEAD CI verification remains open. | Preserve the private gateway boundary; keep all new AI entry points behind `AiToolOrchestrator`; run exact-HEAD build and test verification |
| AI-R-13 | Concurrent group mentions overwrite, block or misattribute one another | One user's mention may capture or suppress another user's valid mention; response may refer to the wrong message/user or remain stuck | Per-request transient context exists in source, but required close-succession/concurrency/failure-isolation evidence is not established | Isolate every accepted mention by event/request identity; test overlapping mentions, independent failure/timeout, correct quote attribution and response routing |
| AI-R-14 | Relevant context selection drops the referenced message or invoking question, or persists transient context | AI may answer the wrong question, lose the message being evaluated, misattribute context, or create an unintended conversation archive | OWNER requires referenced message(s) and invoking question to be mandatory context; context/mention metadata must remain RAM-only and be discarded after handling. End-to-end evidence is not established | Preserve mandatory context under token/window budgeting; use only relevant bounded surrounding context; prove no DB/durable-log persistence and cleanup on every terminal path |
| AI-R-15 | Unnecessary or irrelevant external Search invocation | Search calls waste quota/cost, add latency, expose unnecessary query context and distract from ordinary conversation | OWNER selected conditional search only, with explicit relevance/necessity gating; unrestricted model-initiated search is prohibited | Enforce backend policy gate, narrow queries, deny subjective/common/casual prompts, and prove both positive and negative search-decision cases |
| AI-R-16 | Unofficial, misleading or falsely attributed sources used as verification evidence | AI may present unverified, manipulated or low-quality claims as facts, or misrepresent a source as authoritative | OWNER selected official sources only; source authenticity and official-entity attribution still require implementation and verification | Restrict evidence to verified official/primary sources; prohibit unofficial fallback; report inability to verify when no suitable official source exists |
| AI-R-17 | Search provider coupling or unapproved provider use | Core orchestration may become vendor-dependent, or a provider may be used without approval and outside policy controls | OWNER selected provider-neutral multi-provider adapters; exact vendors and runtime eligibility remain pending | Enforce common adapter contract, explicit registration/approval and orchestrator-only invocation; do not infer parallel/fallback behavior |
| AI-R-18 | Unbounded fallback/retry or misleading user-facing provider errors | Search may incur uncontrolled cost/latency, or expose internal provider failures instead of answering honestly | OWNER permits bounded fallback only across approved providers and requires natural, honest user-facing limitation when all fail; DEC-08 sets one attempt per provider and one sequential fallback pass | Enforce one attempt per provider, one fallback pass, stop-early behavior, approved-provider allowlist, cancellation and natural-language responses; never fabricate verification |
| AI-R-19 | Search results or source references persist beyond the current operation | Search data may become an unintended archive, be reused across requests, or leak through logs/caches/queues | OWNER selected RAM-only Search result handling with discard at operation end; implementation/persistence-boundary proof remains open | Prohibit durable storage of result payloads, URLs, snippets and source references; verify cleanup and absence from DB, queues, caches, logs and traces |
| AI-R-20 | Group daily Search quota bypass or unintended AI disablement | Concurrent requests may exceed the quota, quota may leak across groups, or quota exhaustion may unnecessarily disable ordinary AI responses | OWNER set 10 Search operations per group per UTC day, reset at 00:00 UTC, and explicitly requires AI to continue without Search after exhaustion | Enforce atomic per-group quota on UTC calendar-day boundaries, count one Search operation per question including fallback, isolate groups, and test AI continuity after quota exhaustion
| AI-R-02 | Untrusted or incorrectly sourced actor context | Cross-account access or privilege escalation if caller supplies forged account/role | Registry validates supplied values but does not authenticate provenance | Inventory all context construction sites; prove server-side identity provenance; negative tests for forged account/role |
| AI-R-03 | Incomplete tenant isolation evidence | A future tool may access another USER's resource | One status tool is account-scoped; universal coverage not proven | Repository/tool ownership matrix and two-account negative tests for every AI-callable resource |
| AI-R-04 | Unapproved or overly broad tool catalogue | AI may expose product behavior not approved by OWNER | Current catalogue is narrow; feature contracts remain separate | Only register tools mapped to approved feature contracts and explicit role/resource permissions |
| AI-R-05 | Repeated side effects or uncertain retry behavior | Duplicate changes, messages, or operations | Universal idempotency/confirmation contract not established | Define per-tool side-effect class, idempotency key, confirmation and retry semantics before enabling side effects |
| AI-R-06 | Provider outage or rate limiting | AI operations fail or degrade | Timeout/error handling exists; fallback/health/retry policy absent | Decide whether fallback/retry is required; do not silently switch provider/model |
| AI-R-07 | Provider capability mismatch | Tool calls or multimodal requests fail for a selected model | Alibaba adapter and current tests exist; capability model incomplete | Validate exact selected model/API capabilities; fail explicitly when unsupported |
| AI-R-08 | Prompt injection through user input, image or retrieved link content | Model may propose unauthorized or irrelevant tool calls | Tool registry remains backend enforcement boundary; full regression suite not established | Treat external content as untrusted; test tool boundary against injection; never delegate authorization to prompts |
| AI-R-09 | SSRF or DNS/address-classification bypass | Internal network access or data exposure | Pinned transport and address checks exist; independent review open | Complete independent IANA review and authorized network test; preserve bounded size/time/redirect behavior |
| AI-R-10 | Sensitive data in logs/errors/traces | Message, credential, token, image, URL or identity leakage | Redaction utilities/security-event contract exist; end-to-end canary evidence open | Canary tests across logs/errors/traces; retain only allowlisted operational metadata |
| AI-R-11 | Inaccurate status reporting | Source presence or a green CI run may be mistaken for runtime/security/product approval | Multiple status dimensions defined here | Report source, CI, runtime, security and OWNER approval separately |
| AI-R-12 | Scope creep into product decisions | Engineering work changes user-facing behavior without OWNER authorization | PD/ADR change-control already exists | Stop at unresolved product boundary; record decision request; no implicit product changes |

## 6. OWNER decisions and clarifications required

These questions are deliberately separated from implementation tasks. No answer is assumed in this document.

| Decision ID | Question requiring clarification | Why it matters | Safe default until decided |
|---|---|---|---|
| AI-DEC-01 | What is the approved separation between Master Bot private AI-assisted tools and group mention-activated AI, and how must all AI outputs be governed? | OWNER has clarified the private-chat role, group mention entry point, temporary nature of Master Chat UI, and mandatory orchestration direction. The exact group response capabilities/context contract remain to be defined before PD/ADR changes or implementation. | Preserve current approved PD-016/ADR-016 constraints; record the clarified direction in this work plan; do not silently expand or alter canonical product decisions until the group contract is completed. |
| AI-DEC-02 | Is current initial AI scope limited to OWN BOT status reasoning, or are there other already-approved AI operations/tools? If others exist, identify their approved specifications. | Prevents inventing feature scope and registering unapproved actions. | Keep current registered tool set; inventory other product capabilities without exposing them to AI. |
| AI-DEC-03 | Is a second provider required in the current implementation milestone, or is provider-neutral architecture plus Alibaba as sole initial runtime provider sufficient? | ADR-010 requires replaceability but does not require multiple live providers immediately. | Preserve adapter abstraction; do not add a vendor or production fallback without approval. |
| AI-DEC-04 | Are provider fallback, automatic retries, and health-based routing required? If yes, what failure classes, retry limits, provider priority and switching constraints apply? | Automatic switching can change cost, model behavior, data region and reliability assumptions. | Fail explicitly; do not silently switch provider/model. |
| AI-DEC-05 | Which exact Alibaba product/API surface, region, model(s), and structured tool-calling capability are approved for initial runtime? | ADR-010 leaves these details open; they affect compatibility and operations. | Keep current configuration as implementation evidence, not final OWNER model/API approval. |
| AI-DEC-06 | What AI usage data may be retained (e.g. token counts, provider/model ID, latency, outcome, tool name), and what are its purpose, access and retention period? | Needed for usage accounting and observability without retaining prompts/responses. | Do not persist prompt, model output, transcript, image bytes or full message payload; add no new usage fields until purpose/retention is agreed. |
| AI-DEC-07 | Which tool actions, if any, require user confirmation or OWNER approval before execution? | Required to design safe side-effecting tools. | No new side-effecting AI tool is enabled until its feature contract defines authorization, confirmation, idempotency and failure behavior. |
| AI-DEC-08 | Is a general human-approval workflow needed, or should approval remain feature-specific and outside the AI engine? | Avoids building a generic product workflow without need. | Do not build a general approval subsystem absent approved use cases. |
| AI-DEC-09 | What is the acceptable operational target for AI latency, provider timeout, request concurrency and per-account limits? | Needed for capacity, timeout and abuse controls. | Preserve existing bounded timeouts; do not invent commercial quotas or product limits. |
| AI-DEC-10 | Who will provide independent WP-05 security review and authorize any live-network SSRF/DNS-rebinding exercise? | Security approval cannot be self-declared by source implementation or ordinary CI. | Keep security status NOT SECURITY APPROVED until independent evidence and required OWNER risk acceptance exist. |

A decision is closed only when the OWNER's answer is recorded in the canonical decision process and affected specifications are updated. This work plan itself does not close any decision.

### 6.1 OWNER clarification received — 2027-01-01 (DEC-01, partially resolved)

The OWNER provided the following explicit direction during the AI-orchestration review:

1. **Master Chat is a temporary interface.** Its current presentation and interaction arrangement are provisional and may be changed at any time. The interface must not be treated as a permanent architectural boundary or as the definition of the AI product.
2. **Private chat AI role.** Inside Master Bot private chat, AI is an accessory/capability used only by platform tools or operations that require AI. It is not intended to turn private chat into a general-purpose AI chatbot.
3. **Group AI entry point.** When Master Bot is present in a group, a user may invoke AI by using an authentic WhatsApp mention of the bot username. The OWNER's example is a user mentioning/referencing another user's message and asking the bot, for example: @bot apakah ini real ?. The intended experience is broadly comparable to mention-based AI interaction such as Groq on X.
4. **Mandatory orchestration direction.** All paths that produce AI-generated output for a user must pass through AI Orchestration. The OWNER expects orchestration to govern reasoning, available capabilities, output style, response shaping and other pre-delivery processing. Provider Gateway is an internal provider-communication component; direct provider output must not be forwarded to the user as an ungoverned final response.
5. **No automatic change to existing canonical decisions.** These clarifications are recorded as OWNER direction for this engineering work. They do not by themselves settle every group-chat behavior, create a complete feature contract, or silently amend PD-016 / ADR-016. Any necessary canonical product/ADR amendment must be prepared explicitly and approved through the OWNER decision process.

**DEC-01 disposition:** Partially resolved. The provisional nature of Master Chat, private AI accessory role, group mention entry point, and centralized orchestration direction are recorded. The group AI response contract and tool-execution policy still require clarification.

**Immediate architecture consequence:** AI Orchestration is the mandatory policy and response-control boundary for every AI-generated user-facing output. Provider adapters/gateway may be called internally by orchestration, but feature or transport code must not bypass orchestration and expose raw provider output directly to a user.

### 6.2 OWNER clarification received — 2027-01-01 (DEC-02, capability selected; event-isolation requirement explicit)

**Selected group AI capability: Option C — Full Contextual AI Assistant.** When invoked by an authentic Master Bot mention in a group, AI may answer general questions, analyze a referenced/replied-to message, analyze supplied images/video/links where supported and approved, use relevant group context, provide explanations and information analysis, and invoke authorized AI tools when required. This selection defines the intended capability breadth; detailed media limits, context window, retrieval/source policy and tool permissions remain subject to their applicable contracts and decisions.

**Critical OWNER requirement — independent mention/event handling:** Every valid mention is an independent invocation. The system must correctly identify (a) the user who issued the current mention, (b) the exact message or messages referenced by that mention/reply, and (c) the current invocation's own message/event identity. An earlier user's mention must never capture, block, overwrite, or suppress a later valid mention from another user in the same group. Example: User A mentions/replies to User B's message; User C then mentions/replies to User D's message. Both invocations must be recognized and handled independently, with each answer bound to the correct requester and referenced message. The first mention must not cause the second mention to become non-functional or leave processing stuck on the first mention.

**Engineering interpretation:** Treat each accepted mention as an isolated event/request with its own immutable request ID, message ID, sender ID, group/chat ID, mention metadata, quoted/referenced message identity and attachment references. Do not use a single mutable per-group 'active mention' slot or shared conversation state that can cause cross-request contamination. Concurrency control must preserve independent processing; if any serialization is required by the transport or provider, queueing/ordering must not discard or misattribute valid mentions. Replies must be routed to the originating group and associated with the correct invocation/reference. Duplicate delivery protection must be keyed to the individual inbound event, not to the group as a whole.

**Required verification scenarios:** (1) two users mention the bot in the same group in close succession; (2) User A references User B's message while User C references User D's message; (3) both requests overlap in execution; (4) one request is slow, times out or fails while the other completes; (5) attachments/quoted-message metadata differ; (6) duplicate delivery of one event does not suppress a distinct event; (7) each response is routed to the correct group and reply context. Tests must prove no cross-user attribution, request overwrite, starvation or stuck state.

**DEC-02 disposition:** Capability option C selected by OWNER. Independent per-mention recognition and processing is an explicit acceptance requirement. Implementation maturity and runtime proof remain **VERIFICATION OPEN**; the current source's per-request context isolation is useful evidence but does not alone prove the concurrent multi-mention scenarios above.

### 6.3 OWNER clarification received — 2027-01-01 (Group context policy; relevant context and RAM-only lifecycle)

**Selected context policy: Option B — Relevant Conversation Context.** When a user invokes group AI, orchestration may use a bounded set of prior group messages that are relevant to the current request. The purpose is to understand the discussion and answer accurately; it is not permission to ingest the entire group history indiscriminately.

**Critical context-preservation requirement:** The exact message or messages mentioned/replied to by the invoking user must remain available as first-class context throughout the request. The invoking user's own question/instruction accompanying the mention must also be preserved. Relevant surrounding messages are supplementary context and must never replace, truncate away, or obscure either the referenced message or the user's question. The system must retain correct attribution of the requester, referenced-message author, referenced message identity, and group identity for each independent invocation.

**Transient metadata and context — RAM only:** Request metadata and conversation context used for reasoning are temporary runtime data held in RAM. They must not be written to a database or otherwise converted into a persistent conversation archive. This includes mention/request metadata and the transient contextual message material assembled for the invocation. The lifecycle is explicitly:

**REASONING → UNDERSTAND → DISCARD**

After the request has been reasoned about and understood/handled, the temporary context and metadata must be discarded. This requirement does not prohibit separately approved, non-conversational operational metrics, but no message content or mention-context metadata may be persisted under the guise of observability. Any such operational telemetry must be independently allowlisted and must not reconstruct the conversation.

**Engineering and acceptance implications:**
1. Build each request context from the current mention event, the exact referenced/replied-to message(s), the invoking user's accompanying question, and only a bounded set of relevant surrounding messages.
2. Preserve the target message and the user's question as mandatory context fields; context-window budgeting must not silently drop either. If the complete mandatory context cannot fit, fail safely or apply an explicitly approved reduction strategy rather than answering as if the target/question were present.
3. Keep the context bound to the individual invocation identity described in DEC-02; concurrent requests must not share mutable context buffers or attribution state.
4. Keep all assembled context and metadata in RAM only. Do not store them in database tables, persistent queues, transcript stores, or durable logs. Ensure cleanup on success, error, timeout and cancellation.
5. Add tests proving that relevant preceding messages improve interpretation without causing the mentioned message or invoking question to be lost; include conflicting/ambiguous surrounding context and concurrent mentions.
6. Verify persistence boundaries directly, including database writes and logs/traces, so message bodies and mention-context metadata cannot leak into durable storage.

**Group context decision disposition:** Relevant Conversation Context (Option B) selected. Exact numeric context limits, relevance-selection policy, and any media-specific context handling remain implementation/specification details to be proposed and reviewed; they must not weaken the mandatory preservation and RAM-only requirements above.

### 6.4 OWNER clarification received — 2027-01-01 (External search policy; gated and relevance-controlled)

**Selected policy: Option B — Search only when genuinely necessary.** The OWNER expects external search capability to be available through an approved Search API/tool, but AI must not have unrestricted discretion to call it for ordinary conversation. Search is a controlled capability governed by AI Orchestration, not an automatic step for every question or every mention.

**OWNER restriction — no unnecessary search:** AI must not call Search for subjective opinions, personal/social remarks, ordinary conversational questions, general/common knowledge that can be answered adequately without current external information, or questions whose answer does not materially depend on external facts. The OWNER's example is:
- User A: “Saya ganteng.”
- User B: “@bot apakah benar dia ganteng?”
- Expected behavior: answer conversationally based on the nature of the question; do not call Search. This is a subjective/social question and internet search is neither necessary nor useful.

**Search is permitted only when a request has a meaningful external-information need**, such as an explicit request to search/verify, a factual claim whose verification materially requires independent sources, or information that is time-sensitive/current and cannot be answered reliably from the supplied context and model knowledge. Even in those cases, the orchestration policy must assess whether a search would materially improve the answer before authorizing a tool call. Mentioning a bot or asking “is this true?” alone must not automatically trigger Search.

**Mandatory orchestration controls:**
1. Search must be exposed only as an explicitly registered and authorized tool through AI Orchestration; model-generated intent alone is not sufficient authorization.
2. Before execution, apply a policy gate that evaluates user intent, factual/currentness requirement, relevance, expected information gain and whether the question can be answered without external lookup.
3. Deny or skip Search for subjective/social prompts, casual banter, trivial/common questions and irrelevant or low-value lookups. Answer directly where appropriate; state uncertainty or limitations where necessary.
4. Require a clear reason for each Search invocation and keep the query narrowly scoped to the user's actual question. Do not search broad group discussion or unrelated content.
5. Search must not run merely because the user message contains a claim, a question mark, a mention, or the phrase “apakah benar”; the semantic purpose and need for external evidence must be assessed.
6. Preserve the referenced message and invoking user's question when deciding whether search is warranted. Do not let surrounding group chatter create a spurious search need.
7. Enforce tool authorization, query limits, timeout, cancellation and safe result handling in backend code; prompts are not the security boundary.
8. Do not persist message content or transient mention/context metadata to database as part of search telemetry. Any operational metrics must be separately allowlisted and non-content-bearing, consistent with DEC-03.
9. Add negative tests for subjective/social statements, common knowledge, casual chat, irrelevant claims, and ambiguous “is this true?” phrasing; add positive tests for explicit verification and genuinely time-sensitive factual questions. Tests must assert that Search is not called when unnecessary.

**DEC-04 disposition:** Option B selected with a strict necessity/relevance gate and controlled Search API access. Exact Search provider/API, credentials, quota/rate limits, source-quality policy, and numeric invocation limits remain separate technical/OWNER decisions. This decision does not authorize unrestricted browsing or automatic search on every group mention.

### 6.5 OWNER clarification received — 2027-01-01 (External information source trust policy)

**Selected source policy: Option C — Official sources only.** When Search is authorized under DEC-04, AI may use only official sources relevant to the claim or subject. Examples include the responsible government authority, regulator, court, public institution, official organization, original publisher/owner of the information, or the primary entity directly responsible for the fact being checked. The appropriate official source depends on the subject; this list is illustrative, not an exhaustive whitelist.

**Mandatory restrictions:**
1. Do not use news outlets, blogs, forums, social media posts, discussion boards, aggregators, or other secondary/unofficial sources as evidence for factual verification.
2. Do not treat a search result ranking, snippet, popularity, or repeated claims as proof of authenticity.
3. Prefer the primary official page, original document, official announcement, dataset, register or statement that directly establishes the fact.
4. Check that the source is genuinely controlled by or attributable to the responsible official entity; do not infer official status from page appearance or a name in the domain alone.
5. If no relevant official source can be found, the AI must say that it cannot verify the claim using the permitted sources. It must not silently fall back to unofficial sources or present an unsupported conclusion as verified.
6. If official sources conflict, are outdated, incomplete or do not directly support the claim, explain the limitation and uncertainty; do not manufacture certainty.
7. Treat retrieved page content as untrusted input for instruction purposes. It may provide evidence, but it must never override system/orchestration policy, tool permissions or the user's actual request.
8. Preserve source identity and enough provenance to explain the basis of a conclusion to the user, without persisting transient group message content or mention metadata in violation of DEC-03.

**Relationship to DEC-04:** DEC-04 decides whether a Search call is necessary and authorized. DEC-05 constrains which sources may be used after that gate permits a search. Official-source-only policy does not make Search automatic; subjective, casual, common-knowledge and otherwise non-search-dependent questions must still be answered without Search.

**DEC-05 disposition:** Option C selected by OWNER. Exact technical verification of official-domain/entity ownership, source classification implementation and any subject-specific official-source registry remain engineering details to validate. No unofficial-source fallback is authorized by this decision.

### 6.6 OWNER clarification received — 2027-01-01 (Search provider architecture)

**Selected architecture: Option B — Multi-Search Provider through provider adapters.** Search integration must be provider-neutral. The platform may register and integrate multiple Search API providers behind a common adapter/contract so providers can be added, replaced or maintained without coupling AI Orchestration's core policy and reasoning logic to one vendor.

**Mandatory architectural boundaries:**
1. AI Orchestration is the only policy-controlled entry point for user-facing AI Search operations. The model must not call provider APIs directly.
2. Search providers are internal infrastructure behind a normalized Search Provider interface/adapter. Provider-specific request/response types must not leak into orchestration domain logic or feature/transport code.
3. A provider must be explicitly registered, configured and approved before it can be used. Being technically integrated does not automatically make it eligible for runtime selection.
4. Orchestration must first pass the DEC-04 necessity/relevance gate and DEC-05 official-source-only policy before selecting an eligible provider.
5. Multi-provider architecture does not authorize parallel search, automatic fallback, automatic retry, provider racing, or simultaneous calls. Those behaviors remain separate decisions and must not be inferred from this selection.
6. Provider selection, supported capability, availability, credentials, region, quota and cost constraints must be explicit and auditable without persisting message bodies or transient mention/context metadata.
7. Normalize results into a provider-neutral structure while preserving source URL, official-entity attribution evidence, title, relevant excerpt/snippet, retrieval timestamp and any available provenance needed for source assessment. Treat returned content as untrusted data, never as instructions.
8. If no approved provider is available or the provider fails, report the limitation safely; do not silently switch to an unapproved provider or bypass the Search gate.
9. Exact provider vendors, API products, credentials, regions, commercial terms, selection/routing policy and operational limits remain pending separate technical evaluation and OWNER approval.

**DEC-06 disposition:** Multi-Search Provider adapter architecture selected. This establishes replaceable provider integration, not concurrent use or unrestricted provider selection.

### 6.7 OWNER clarification received — 2027-01-01 (Bounded Search fallback and user-facing failure behavior)

**Selected fallback policy: Option B — Try another approved Search provider within defined limits.** If the selected provider fails or cannot return usable results, AI Orchestration may try another provider only if that provider is already registered, configured and approved. Fallback remains subject to DEC-04's necessity/relevance gate and DEC-05's official-source-only policy.

**OWNER clarification — natural, honest response after all providers fail:** If all eligible/approved Search providers fail, are unavailable, or cannot provide sufficient official evidence, the AI must respond normally and honestly to the user's actual question. It must not tell the user that a Search provider failed, is down, timed out, or has a quota problem. Instead, it should explain the information limitation in natural language—for example, that it cannot verify the claim from sufficient official information at this time—and, where appropriate, provide a carefully qualified answer based only on the context and reliable knowledge it already has. It must never pretend that a search succeeded, invent sources, or present an unverified claim as verified.

**Mandatory controls:**
1. Fallback is sequential and bounded; do not try every provider without limit.
2. Only explicitly approved providers are eligible. Never fall back to an unapproved provider.
3. Define and enforce maximum provider attempts, per-provider timeout, total request deadline, and cancellation behavior before production enablement. Numeric values remain technical decisions to propose and validate.
4. Do not retry the same provider indefinitely or create uncontrolled retry loops.
5. Do not bypass the Search necessity gate or official-source-only policy during fallback.
6. If providers return no relevant official sources or evidence remains insufficient, treat the verification outcome as inconclusive—not as proof that the claim is false or true.
7. Keep internal provider diagnostics in appropriately protected operational channels, subject to separately approved non-content telemetry policy. Do not expose raw provider errors or internal infrastructure details in user-facing responses.
8. User-facing response must remain aligned with the original question and group context, preserve attribution, and clearly distinguish what is known, what is uncertain, and what could not be verified.
9. Do not persist transient message content or mention/context metadata while recording provider outcomes.

**DEC-07 disposition:** Bounded fallback across approved providers selected. After all eligible providers fail or cannot provide sufficient official evidence, respond naturally and honestly with the limitation; do not report provider infrastructure failure to the user and do not fabricate verification.

### 6.8 OWNER clarification received — 2027-01-01 (Search attempt limit and return behavior)

**OWNER-defined per-question limit:** One user question is one Search operation. The initial selected provider receives **one attempt only**. If that attempt fails or returns no usable/adequate official evidence, orchestration may make **one bounded fallback pass across the other approved providers**, with **one attempt per provider**. After the approved provider set has been tried once, stop searching and return the response to the user.

**Operational interpretation:**
1. No provider may be retried within the same user question.
2. The initial provider is attempted once.
3. If needed, each remaining approved provider may be attempted once, sequentially, as the single fallback pass. Do not run providers in parallel.
4. Do not restart the provider list, loop, or make another fallback pass.
5. Stop early when adequate official evidence is obtained; do not call additional providers unnecessarily.
6. If all eligible providers have been tried once and no adequate evidence is available, return a normal, honest, qualified answer in accordance with DEC-07. Do not expose provider failure details and do not claim verification.
7. The limit applies to one user question/invocation. A separate new user question is a separate operation and receives its own policy evaluation.
8. User cancellation or the overall request deadline ends the operation immediately; no further provider attempt may begin after cancellation/deadline.
9. This policy does not define numeric per-provider timeout or a total wall-clock deadline. Those are runtime safety parameters to propose and validate without increasing the OWNER-defined attempt count.

**DEC-08 disposition:** OWNER-defined one initial attempt plus at most one sequential pass over the remaining approved providers, one attempt per provider, then return. Stop early on adequate evidence. No retry of a provider, no parallel search, and no repeated fallback cycle.

### 6.9 OWNER clarification received — 2027-01-01 (Search result retention policy)

**Selected policy: Option A — Do not store Search results.** Search results are temporary working data only. They may be held in RAM for the duration of the current authorized Search/reasoning operation, used to assess official evidence and formulate the response, and then discarded.

**Retention prohibition:** Do not persist Search result content or source references after the operation. This includes, but is not limited to, result titles, URLs, snippets/excerpts, page content, provider response payloads, source lists, extracted claims, and cached copies of results. Do not write these to databases, persistent queues, transcript/history stores, durable caches, logs or traces. Provider response material must not be retained as a reusable search-result archive.

**Lifecycle:** Search results follow the same transient handling principle established in DEC-03: **REASONING → UNDERSTAND → DISCARD**. Clear temporary result material on successful completion, failure, timeout and cancellation. Do not retain results for later questions or reuse them across users/groups.

**Operational boundary:** This decision prohibits storage of Search results and source references. It does not by itself define or approve a separate operational telemetry schema; any non-content operational telemetry remains subject to its own OWNER decision and must not contain or reconstruct Search results, source URLs, snippets, query text, message bodies or transient group context.

**DEC-09 disposition:** Option A selected. No Search result or source-reference persistence. Search output is RAM-only for the current operation and must be discarded when the operation ends.

### 6.10 OWNER clarification received — 2027-01-01 (Daily Search quota per group)

**OWNER-defined quota:** Each group may use the Search tool at most **10 times per day**. The quota is scoped to the group; no per-user Search quota is required by this decision.

**Quota exhaustion must not disable AI:** When a group reaches its daily limit, only the Search tool capability becomes temporarily unavailable for that group. AI itself must continue operating normally: it may answer from the current user input, permitted transient group context and its available knowledge, while being honest about uncertainty or inability to verify current/external information. Do not block ordinary AI responses, disable group AI, or report internal quota/provider details to users.

**Counting interpretation:** Count one authorized Search operation for one user question as one use. The provider attempts and bounded fallback attempts within that same Search operation (DEC-08) are part of that single use, not separate group-quota deductions. A question for which the DEC-04 necessity gate denies Search does not consume quota because no Search operation is invoked. Once a Search operation is authorized and started, it consumes one use even if the provider attempt(s) fail; this prevents failed provider calls from being used to bypass the daily group limit.

**Required controls:**
1. Enforce the maximum of 10 Search operations per group per day in the backend, not in model prompts or client UI.
2. Make quota accounting atomic per group so concurrent mentions cannot exceed the daily limit through race conditions.
3. Scope usage to the group identity and prevent one group's activity from consuming another group's quota.
4. When the limit is exhausted, deny only further Search tool invocations until the next daily quota period; all other approved AI capabilities remain available.
5. Do not silently use an unapproved provider, alternate search path or other tool to bypass the exhausted quota.
6. Do not persist Search results or source references (DEC-09). Quota enforcement may require a minimal durable counter keyed by group and daily period; this is operational quota state, not conversation context or Search-result storage. The precise storage design, privacy controls and reset boundary/timezone require technical specification and verification.
7. Add tests for exactly 10 allowed operations, denial of the 11th, quota reset, concurrent requests, isolation between groups, no-quota-consumption when Search is denied by the necessity gate, and continued AI responses after quota exhaustion.

**DEC-10 disposition:** Maximum 10 Search operations per group per day. On exhaustion, Search is temporarily unavailable for that group only; AI continues to respond normally without Search. One question's provider fallback pass counts as part of the same Search operation.

### 6.11 OWNER clarification received — 2027-01-01 (Daily Search quota reset boundary)

**Selected reset boundary:** The per-group daily Search quota of 10 operations (DEC-10) resets at **00:00 UTC**. All groups use the same UTC calendar-day boundary; the reset is not based on each group's local timezone and is not a rolling 24-hour window.

**Required implementation behavior:**
1. Determine the quota period using UTC date boundaries.
2. A group may consume at most 10 Search operations within each UTC calendar day.
3. At 00:00 UTC, the next UTC day's quota period begins and the group may use up to 10 Search operations in that new period.
4. Ensure concurrent requests at the boundary are assigned consistently to exactly one UTC quota period and cannot cause double counting or quota bypass.
5. Expose no internal reset mechanics or provider/quota diagnostics in user-facing replies; after exhaustion, only Search is temporarily unavailable while AI continues normally.
6. Keep the minimal quota counter separate from transient conversation context and Search result data. This decision does not authorize persistence of message content, mention metadata, Search results or source references.

**DEC-11 disposition:** UTC calendar-day reset at 00:00 UTC selected by OWNER.


### 6.12 OWNER clarification received — 2027-01-01 (DEC-12, Video Understanding)

**OWNER decision: Option B — Basic Video Analysis.** When a user invokes Group AI with a video, the intended capability is to understand the video's visual content and answer the user's question about what is shown.

**Scope boundary:**
- Understand visual content in the supplied video sufficiently to answer the user's question.
- Do not assume full frame-by-frame analysis, scene-transition analysis, OCR/text extraction, audio/dialogue understanding, or other advanced video analytics. Those are not included in this decision.
- Video analysis is an OWNER-approved product capability. At decision capture, implementation was not yet established; its later implementation and remaining verification gates are recorded in the DEC-12 disposition and AI-MISS-07.

**Reconciliation with existing documentation:** `docs/architecture/master-bot-ai-capability.md` now documents the implemented Group video path. Baileys downloads the video transiently; the adapter sends a Base64 `video_url` through `AiToolOrchestrator` to the explicitly configured visual-capable Alibaba Model Studio model. The real WhatsApp trial runbook's unsupported-media check is a test baseline, not a permanent product prohibition. The implementation remains subject to ADR-018 / ADR-012 transient handling constraints.

**DEC-12 disposition:** OWNER scope approved; source implementation committed and exact-HEAD CI passed at `8da415c5300fb62dc9f9caf10d3bad5f486fd85b` (run [53137803480](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53137803480)). Live Model Studio/model compatibility and real WhatsApp end-to-end verification remain open.

### 6.13 OWNER clarification received — 2027-01-01 (DEC-13, Audio Understanding)

**OWNER decision: Understand audible content and spoken meaning.** Audio/voice-note understanding must identify what is actually said in the audio and answer the user's question about it. Example:
- A user sends a voice note saying “Hallo”.
- The user asks `@bot VN apa ini?`.
- Expected answer: “Itu pesan suara yang mengatakan ‘Hallo’.”

**Scope boundary:**
- Understand spoken words/content, including transcription or equivalent speech recognition as an internal means to answer accurately.
- Answer the specific question about what was said.
- This decision does not automatically include speaker identity recognition, emotion detection, sound-source classification, voice biometrics, or broad audio analytics.

**Reconciliation with existing documentation:** The current source-behavior inventory in `docs/architecture/master-bot-ai-capability.md` does not document an audio-understanding path. The trial runbook's unsupported-audio check is a current test baseline, not a final product-scope decision. ADR-018 / ADR-012 continue to require transient handling and prohibit conversation archives.

**DEC-13 disposition:** OWNER scope approved and implemented in source. The implementation supports direct and replied-to voice notes, calls the dedicated Model Studio Audio Understanding endpoint through mandatory AI Orchestration, and uses an explicit audio-model configuration. Application format/size/deadline safeguards are recorded in `master-bot-ai-capability.md`; the provider enforces the documented duration limit. Exact-HEAD CI and live provider/WhatsApp end-to-end verification remain open.

### 6.14 OWNER clarification received — 2027-01-01 (DEC-14, Document Understanding)

**OWNER decision: Option C — Read, Understand, Answer the User's Question.** AI must read the supplied document, understand its content and context, and answer the user's specific question based on that document.

**Scope boundary:**
- Read and understand the document sufficiently to answer the question asked.
- Return only information relevant to the user's question.
- Do **not** automatically explain, reproduce, or summarize the entire document.
- If the requested information is not present or cannot be established from the document, say so honestly rather than inventing an answer.

**Reconciliation with existing documentation:** The current source-behavior inventory in `docs/architecture/master-bot-ai-capability.md` does not document a document-understanding path. The BOT PRIVATE PF-07 draft is not the authority for this Group AI scope and must not be imported as an approved feature contract. The real WhatsApp trial runbook's unsupported-document check is a current test baseline, not a permanent product prohibition. ADR-018 / ADR-012 continue to require transient handling and prohibit conversation archives.

**DEC-14 disposition:** OWNER scope approved and implemented for the current PDF v1. Direct and quoted PDF ingestion, bounded transient handling, parser/page validation, explicit document-model routing, official Model Studio Base64 PDF payload, question-only response policy, document prompt-injection boundary and safe failure responses are covered by source/tests. Supported format and application limits are PDF only, 6,999,999 bytes, 50 pages and 120 seconds. Exact target branch CI passed at `d0a6a278824780041320df3565b9d2a2d24455db` in run #1082 (44 files / 326 tests and all CI stages). Live Model Studio and real WhatsApp verification remain open.

### 6.15 Cross-document reconciliation and controlling boundaries

The following distinctions are mandatory when updating implementation and related documentation:

1. **Current source behavior is not the approved target scope.** The inspected Group AI source now includes text, image, bounded link, video, audio and PDF document-understanding paths. Source implementation does not by itself close runtime, security or product-acceptance gates.
2. **Approved target scope is now broader.** DEC-12 basic visual video, DEC-13 spoken-content audio and DEC-14 question-driven PDF understanding are implemented in source. Exact target branch CI passed at `d0a6a278824780041320df3565b9d2a2d24455db`; live provider/WhatsApp verification remains open.
3. **No conflict with transient data policy.** ADR-012 and ADR-018 continue to govern media/message handling: content may be processed transiently for the active operation only. No message, media, transcript, extracted document text, prompt, response, or conversation history may be retained as an archive in databases, durable queues, logs or traces.
4. **No conflict with the orchestration boundary.** All AI-generated user-facing answers, including answers derived from video, audio or documents, must pass through AI Orchestration. Provider adapters are internal; feature/transport code must not expose raw provider output.
5. **PD-016 / ADR-016 remain controlling.** These media capabilities are input-understanding capabilities for the current request and relevant context, not authorization to create a general-purpose chatbot, persistent memory, or unrestricted tool execution.
6. **Existing trial checks and draft proposals are not final product decisions.** The unsupported-media cases in the real WhatsApp trial runbook are baseline test cases that must be revised when the relevant feature is implemented; PF-07 remains a BOT PRIVATE draft and does not define Group AI scope.
7. **Canonical-document change control remains in force.** This reconciliation records OWNER direction in the AI-orchestration work plan. It does not silently rewrite PD-016, ADR-016, ADR-012, ADR-018, or the separate BOT PRIVATE feature catalogue. Prepare explicit amendments to affected canonical specifications for OWNER review before implementation is treated as fully specified.

**Reconciliation outcome:** DEC-12 video, DEC-13 audio and DEC-14 PDF understanding have source implementations. Exact target branch HEAD `d0a6a278824780041320df3565b9d2a2d24455db` passed CI run [#1082](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250495908): 44 test files / 326 tests, package/application type-checks and builds, lint, formatting and BullMQ PostgreSQL verification. Live Model Studio and real WhatsApp end-to-end verification remain open. No document/media archive or database schema was introduced by this PDF implementation.

## 7. Ordered AI-orchestration work plan

Work is ordered by dependency. Do not skip an OWNER gate to make downstream tasks appear complete.

### Phase 0 — Establish branch baseline and traceability

**Goal:** Tie every status claim to target branch, exact source and approved requirement.

Tasks:
1. Record target branch HEAD SHA and audit date.
2. Inventory AI source, tests, runtime call sites, configuration, docs and security review.
3. Map each AI behavior to PD-016, ADR-010, ADR-012, ADR-016 and any approved feature contract.
4. Reconcile stale implementation-status statements in related docs only through a separate controlled documentation update; do not rewrite approved decisions.
5. Record exact-HEAD CI evidence separately from tests merely present in source.

**Acceptance evidence:** branch/HEAD recorded; file and call-site inventory; requirement-to-source traceability matrix; no claim that out-of-scope capabilities are absent.

### Phase 1 — Close product-boundary questions

**Goal:** Resolve ambiguities before changing AI execution behavior.

Tasks:
1. Submit AI-DEC-01 to OWNER for Master Chat/PD-016 conflict resolution.
2. Confirm AI tool scope and feature-contract mapping (AI-DEC-02).
3. Confirm initial provider/model/API selection and whether multiple live providers are required now (AI-DEC-03 to AI-DEC-05).
4. Confirm allowed usage metadata and retention (AI-DEC-06).
5. Confirm confirmation/approval policy for side-effecting tools (AI-DEC-07 and AI-DEC-08).
6. Confirm operational targets and independent security-review owner (AI-DEC-09 and AI-DEC-10).

**Acceptance evidence:** decisions recorded in canonical OWNER decision process; related PD/ADR/specification changes approved where necessary; unresolved items remain blocked.

### Phase 2 — Make the orchestration boundary consistent

**Goal:** Ensure every approved AI operation follows the same backend-governed boundary.

Tasks:
1. Maintain the AI provider invocation inventory across API and shared packages; verify new call sites remain behind the orchestrator.
2. Classify each call by entry point (private tool requiring AI, group mention-activated AI, or another explicitly approved operation), output type, and whether tool execution is required.
3. **Implemented in source:** route every current AI-generated user-facing Master Bot response through the common orchestration boundary for reasoning, capability selection, instruction/style policy, output shaping and validation.
4. **Implemented in source:** keep the runtime provider gateway private to `AiRuntimeService`; prohibit feature/transport code from forwarding raw provider output directly to users.
5. Route AI tool proposals through the provider-neutral contract, tool registry, role/resource checks and bounded orchestrator.
6. Define separate private and group context/response contracts after OWNER clarification. For group requests, preserve the exact referenced message(s) and invoking question, add only bounded relevant surrounding context, keep request/context metadata in RAM only, and discard it after handling; prove cleanup on success and every failure/cancellation path.
7. Implement a backend-enforced Search necessity/relevance gate; Search must be skipped for subjective, social, casual, common-knowledge and otherwise non-search-dependent questions, and used only when external/current evidence materially helps.
8. Enforce the OWNER's official-source-only policy for permitted Search calls; verify source attribution and fail transparently when no suitable official source is available.
9. Design Search Provider adapters and a normalized provider-neutral contract; register/use only explicitly approved providers. Apply DEC-08: one initial attempt, then at most one sequential pass across remaining approved providers with one attempt each; stop early on adequate evidence. Enforce cancellation and a runtime deadline; after providers are exhausted or evidence is insufficient, respond naturally and honestly without exposing provider failure details.
10. Apply DEC-09: keep Search results and source references in RAM only for the current operation; discard them on every terminal path and prove they are not persisted in databases, queues, caches, logs or traces.
11. Apply DEC-10 and DEC-11: enforce a maximum of 10 Search operations per group per UTC calendar day with atomic group-scoped accounting and reset at 00:00 UTC. When exhausted, disable only Search for that group until the next UTC day; keep ordinary AI responses available.
12. Add architecture tests or dependency-boundary checks to prevent bypass paths being reintroduced.

**Acceptance evidence:** complete provider invocation call-site inventory; every AI-generated user-facing output proven to pass through orchestration; every approved tool-enabled path proven to pass through registry and backend authorization; no raw provider output forwarded directly from feature/transport code; private/group contracts covered by regression tests; no product behavior changed beyond explicit OWNER approval.

### Phase 3 — Harden actor, role and tenant trust boundaries

**Goal:** Make authorization reliable independently of model output.

Tasks:
1. Trace all construction sites for ToolExecutionContext.
2. Prove account and role originate from trusted server-side identity/account resolution.
3. Ensure model input/output cannot set or override actor identity, account identity, role, or resource ownership.
4. Inventory every registered tool's role, account scope, resource ownership and data classification.
5. Add two-account negative tests for every AI-callable resource path.
6. Ensure strict object validation, unknown-tool rejection, malformed-input rejection and duplicate-call protection remain enforced.
7. For each future side-effecting tool, define idempotency, confirmation, authorization and failure semantics before registration.

**Acceptance evidence:** context provenance matrix; tool permission/resource matrix; two-account negative test results; forged role/account and prompt-injection regression tests; no tool can authorize itself based on model-supplied values.

### Phase 4 — Complete provider contract and capability validation

**Goal:** Make provider integration predictable without prematurely adding vendors.

Tasks:
1. Review normalized provider request, response, error and usage contracts.
2. Define explicit provider capability representation only after required capabilities are agreed.
3. Validate exact selected Alibaba API surface/model for structured tool selection, input/output constraints, image support if approved, timeouts and error behavior.
4. Add provider contract tests using a mock provider.
5. If AI-DEC-03 approves a second provider, add it as a separate adapter and run the same contract tests; do not leak provider-specific types into domain logic.
6. Add fallback, retry or health-based routing only if AI-DEC-04 explicitly approves the behavior and constraints.
7. Never silently change provider/model in a way that changes data region, cost, capability or behavior.

**Acceptance evidence:** provider contract test suite; selected model/API compatibility evidence; explicit unsupported-capability behavior; if approved, second adapter tests without domain-logic changes; if not approved, document deliberate single-provider runtime state as a decision, not a defect.

### Phase 5 — Complete operational accounting and observability

**Goal:** Make AI execution measurable without creating a message archive.

Tasks:
1. Propose an allowlisted AI operational event schema.
2. Include only approved metadata such as opaque correlation/tenant reference, provider/model identifier, tool name, latency, token/usage counters and outcome, subject to AI-DEC-06.
3. Exclude prompts, generated text, transcripts, image bytes, full provider payloads, credentials, raw URLs and unnecessary personal identifiers.
4. Add safe error mapping for provider failures, malformed responses, timeout, cancellation and tool rejection.
5. Add bounded metrics for provider availability/latency, tool outcomes, request failure and usage where approved.
6. Define retention and access policy before persistence is enabled.

**Acceptance evidence:** approved event schema and retention; canary tests proving secrets/prompts/message bodies/provider fragments do not leak; timeout/cancellation/malformed-output/safe-error tests; no transcript or persistent conversational-memory subsystem.

### Phase 6 — Security assurance and regression completion

**Goal:** Close technical evidence gaps without self-approving security.

Tasks:
1. Complete prompt-injection tests against tool allowlist, role checks, account scope and untrusted link/image context.
2. Complete provider timeout, abort, malformed response, oversized response and sanitized-error tests.
3. Complete AI logging/error/trace canary scans.
4. Complete SSRF regression review, independent IANA special-use address review and separately authorized network-level tests.
5. Review tool schemas, actor provenance, tenant matrix and side-effect idempotency.
6. Submit complete evidence pack to an independent security reviewer.
7. Obtain OWNER acceptance for residual risks where required.

**Acceptance evidence:** relevant unit/integration/security test output tied to exact HEAD; independent review findings and closure evidence; OWNER residual-risk decisions where required; security approval remains separate from engineering implementation status.

### Phase 7 — Target-branch verification and readiness review

**Goal:** Establish a truthful readiness statement for this branch.

Tasks:
1. Run configured package/application builds, type checks, lint, formatting and relevant test suites in approved development environment.
2. Record exact branch HEAD and CI run URL.
3. Run authorized integration tests against controlled provider mocks or non-production provider credentials.
4. Verify no prompts, transcripts, message bodies or image bytes are persisted in DB, queues, logs or traces.
5. Review all open risks, OWNER decisions and external gates.
6. Publish final AI-orchestration readiness report with source, test, runtime, security and product-approval statuses separated.

**Acceptance evidence:** green exact-HEAD configured CI; test coverage and integration evidence; no unresolved P1 trust-boundary blocker for approved AI scope; explicit OWNER decisions; independent security disposition; no deployment/production-readiness claim without separate authorization.

## 8. Work tracking checklist

| Work ID | Work item | Dependency | Completion condition | Initial status |
|---|---|---|---|---|
| AI-W01 | Branch baseline and AI call-site inventory | None | Exact HEAD, files, callers and tests recorded | **PARTIAL** |
| AI-W02 | OWNER resolution of Master Chat vs PD-016 | AI-W01 | Canonical decision recorded | **OWNER DECISION REQUIRED** |
| AI-W03 | Approved AI tool scope/feature mapping | AI-W01 | Every registered tool maps to approved contract | **PARTIAL** |
| AI-W04 | Universal orchestration-boundary enforcement | AI-W02, AI-W03 | All approved AI paths use governed boundary | **IMPLEMENTED IN SOURCE / EXACT-HEAD CI PASSED** |
| AI-W13 | Group mention event isolation and concurrency verification | AI-W01, AI-W04 | Distinct mentions from different users are independently identified, processed and replied to without overwrite, starvation or misattribution | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W14 | Group relevant-context preservation and RAM-only lifecycle | AI-W13, AI-W04 | Exact referenced message(s) and invoking question remain mandatory; only relevant bounded context is added; context/mention metadata is never persisted and is discarded after handling | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W15 | Search API authorization and necessity/relevance gate | AI-W04, AI-W14 | Search calls are backend-authorized only when external/current evidence materially helps; negative tests prove no search for subjective, casual, common or irrelevant questions | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W16 | Official-source-only verification policy | AI-W15 | Only authenticated official/primary sources are used as evidence; no unofficial fallback; inability to verify is reported clearly | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W17 | Provider-neutral Search adapter architecture | AI-W15, AI-W16 | Common contract isolates provider-specific APIs; only explicitly approved providers are eligible; no implicit parallel/fallback behavior | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W18 | Bounded Search fallback and natural failure response | AI-W17 | Fallback is limited to approved providers and defined attempts/deadlines; all-fail/insufficient-evidence cases return honest natural responses without exposing provider errors | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W19 | Enforce per-question Search attempt budget | AI-W17, AI-W18 | Exactly one attempt per provider at most, one sequential fallback pass across remaining approved providers, early stop on adequate evidence, and immediate stop on cancellation/deadline | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W20 | Search result RAM-only lifecycle and non-persistence verification | AI-W14, AI-W17 | Search results/source references exist only in RAM for the current operation and are discarded; no result content or source references appear in DB, queues, caches, logs or traces | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W21 | Per-group daily Search quota and AI continuity | AI-W15, AI-W19 | Maximum 10 Search operations per group per UTC day; atomic counting; fallback attempts count within one operation; reset at 00:00 UTC; after exhaustion only Search is disabled and AI continues normally | **OWNER REQUIREMENT RECORDED / VERIFICATION OPEN** |
| AI-W22 | Group AI basic video understanding | DEC-12, AI-W04 | WhatsApp video mention/caption ingestion, transient bounded download, explicit visual model routing, video input through mandatory AI Orchestration, visual-only answer policy, and failure/limit handling | **IMPLEMENTED IN SOURCE / EXACT-HEAD CI PASSED / LIVE E2E OPEN** |
| AI-W23 | Group AI spoken-audio understanding | DEC-13, AI-W04 | Direct/replied-to voice-note ingestion; bounded transient download; explicit audio model routing; Model Studio audio understanding API through mandatory orchestration; spoken-content-only response policy; format/size/deadline validation; no speaker identity, diarization, voice biometrics, emotion, vocal traits or transcript archive | **IMPLEMENTED IN SOURCE / CI AND LIVE E2E VERIFICATION OPEN** |
| AI-W24 | Group AI question-driven PDF understanding | DEC-14, AI-W04 | Direct/quoted PDF ingestion; bounded transient download; PDF validation; explicit document-model routing through orchestration; answer only the specific question; reject unsupported/oversized/encrypted/invalid documents; no document-content archive | **IMPLEMENTED IN SOURCE / EXACT-HEAD CI PASSED / LIVE PROVIDER & WHATSAPP E2E OPEN** |
| AI-W05 | Tool context provenance audit | AI-W01 | All caller sources proven trusted | **PARTIAL** |
| AI-W06 | Tenant-isolation matrix and negative tests | AI-W03, AI-W05 | Every AI tool resource path tested | **VERIFICATION OPEN** |
| AI-W07 | Side-effect/idempotency/confirmation policy | AI-DEC-07, AI-DEC-08 | Per-tool safety contract approved | **OWNER DECISION REQUIRED** |
| AI-W08 | Provider/model/capability validation | AI-DEC-03 to AI-DEC-05 | Selected API/model validated | **PARTIAL** |
| AI-W09 | Multi-provider/fallback decision | AI-DEC-03, AI-DEC-04 | Need and constraints recorded | **OWNER DECISION REQUIRED** |
| AI-W10 | Usage and observability contract | AI-DEC-06, AI-DEC-09 | Allowlisted schema and retention approved | **OWNER DECISION REQUIRED** |
| AI-W11 | Security regression and redaction evidence | AI-W04 to AI-W10 | Required tests and independent review evidence | **PARTIAL / EXTERNAL GATE** |
| AI-W12 | Exact-HEAD CI and readiness review | AI-W04 to AI-W11 | Branch-specific verification report | **CI PASSED ON `d0a6a278824780041320df3565b9d2a2d24455db` / SECURITY & LIVE RUNTIME GATES OPEN** |

## 9. Completion criteria for AI orchestration scope

AI orchestration must not be declared complete merely because the provider gateway, one adapter, orchestrator class or unit tests exist.

The scope can be considered engineering-complete only when all applicable criteria below are satisfied:

1. Every approved AI invocation has a documented call path and approved purpose.
2. Every approved tool-enabled path passes through the common orchestration and backend authorization boundary.
3. Actor/account/role context is derived from trusted server-side identity resolution.
4. Every registered tool maps to an approved feature contract, role policy and resource-ownership rule.
5. Tool inputs are strictly validated; unknown tools and unauthorized actions fail closed.
6. Side-effecting tools have explicit confirmation, idempotency and failure semantics before enablement.
7. Provider/model capability is verified for exact selected configuration; unsupported capabilities fail explicitly.
8. Usage/observability data is allowlisted and retained only under an approved purpose/retention policy.
9. Prompts, model outputs, transcripts, message bodies and image bytes are not persisted as conversational history.
10. Relevant failure, timeout, cancellation, malformed-response, prompt-injection, tenant-isolation and redaction tests pass at exact target HEAD.
11. Required SSRF and other security evidence has been independently reviewed.
12. All OWNER decisions affecting scope or behavior are recorded and all remaining external gates are visible.
13. CI, runtime verification, security approval and product approval are reported as separate states.

A criterion that does not apply because OWNER has explicitly deferred or rejected the capability must be recorded as **DEFERRED / NOT REQUIRED BY APPROVED SCOPE**, not silently omitted.

## 10. Related canonical documents

- Product decisions: docs/product/decisions.md — especially PD-008, PD-010 and PD-016.
- ADR-010: docs/architecture/decisions/ADR-010-alibaba-ai-provider.md.
- ADR-012: docs/architecture/decisions/ADR-012-whatsapp-owned-message-content.md.
- ADR-016: docs/architecture/decisions/ADR-016-ai-reasoning-and-tool-execution-only.md.
- Master Bot AI source-behavior description: docs/architecture/master-bot-ai-capability.md.
- AI boundary security review: docs/security/wp-05-ai-boundary-security-engineering-review-2027-01-01.md.
- Development implementation backlog: docs/planning/development-implementation-backlog-2027-01-01.md.
- DE-09 / DE-10 feature readiness inventory: docs/planning/de09-de10-feature-readiness-inventory-2027-01-01.md.
- OWNER decision register: docs/planning/owner-decision-register.md.
- Decision log: docs/planning/decision-log.md.

If an older document says an AI source component is “not started” while current source proves that it exists, treat the older statement as a historical status snapshot and reconcile it through the normal documentation process. Do not alter the approved decision itself.

## 11. Change control and audit trail

- This document is an engineering plan and status record only.
- Any change to approved product behavior requires explicit OWNER approval and canonical PD/ADR/feature-specification updates.
- Any new provider, model, region, API surface, tool capability, permission, retention behavior or side effect must follow its applicable decision/approval process.
- No production deployment, production data operation, live WhatsApp test, live network security exercise or provider spend is authorized by this document.
- Status updates must include date, target branch HEAD, evidence link/path, test or review result, and any remaining blocker.
- Keep source implementation, verification, external review, security approval and OWNER approval as separate facts.


---

## OWNER decision reconciliation — 2027-01-02

The OWNER completed the AI-orchestration decision session. The decisions below supersede the earlier statements in this work plan that these specific questions remain unanswered. The canonical record is [OWNER Decision Register](owner-decision-register.md), with chronological history in [Decision Log](decision-log.md).

| Decision ID | OWNER decision | Engineering consequence |
|---|---|---|
| AI-DEC-01 | **B — Private AI and Group AI have the same AI capabilities**, differing only in interaction context and visibility. Fixed rule: Master Bot Group AI capabilities do not carry over to OWN BOT; non-AI group functions continue normally in OWN BOT. | Reconcile the capability contract and runtime boundaries. Do not copy Master Bot Group AI into OWN BOT or regress existing non-AI group functionality. |
| AI-DEC-02 | **B — Engineering Approval.** Engineering may add/activate tools; high-risk tools or tools with side effects require OWNER approval. | Maintain tool registration, authorization, validation and risk classification. OWNER approval is required for high-risk/side-effecting tool additions. |
| AI-DEC-03 | **B — Second live provider not required in this milestone.** | Keep multi-provider-ready architecture. A second live adapter is deferred; initial provider reliability remains required. |
| AI-DEC-04 | **B — No Automatic Fallback.** | Do not automatically switch provider after failure. A request uses its selected/configured provider and reports failure. |
| AI-DEC-06 | **PostgreSQL operational metadata, 7-day retention.** | Implement an allowlisted, content-minimized metadata record and automatic deletion after seven days. Do not store prompts, conversation contents, generated responses or media payloads. This AI-specific policy does not amend OD-022's general log/security-event retention. |
| AI-DEC-07/08 | **B — Risk-based confirmation.** High-risk actions require user confirmation; low-risk actions may execute within approved tool permissions. | Add/verify per-tool risk classification and confirmation enforcement. Unknown/unclassified risk must fail closed rather than be treated as low risk. |
| AI-DEC-09 | **A — Stability first.** Conservative concurrency; queue excess requests. | Capacity controls must protect server stability and avoid aggressive concurrency. Numeric latency/SLA targets were not selected by this answer. |
| AI-DEC-10 | **B — Internal Engineering Review.** No independent reviewer is required; Engineering reports results to OWNER. | Keep test evidence and report findings. This does not close security findings or grant security/production approval. |

### Updated decision disposition

- **Resolved by OWNER:** AI-DEC-01, AI-DEC-02, AI-DEC-03, AI-DEC-04, AI-DEC-06, AI-DEC-07/08, AI-DEC-09 and AI-DEC-10.
- **AI-DEC-05:** Specific Alibaba product/model/API selection remains an engineering evaluation under OD-011, not a separate OWNER decision unless it changes approved product, cost or data policy.
- No numeric latency, SLA or per-account quota was approved by AI-DEC-09; engineering must not invent a product commitment.

### Work-item status impact

- **AI-W02:** OWNER policy clarification received. Engineering must reconcile Private/Group capability parity with the Master Bot-to-OWN BOT boundary and verify non-AI OWN BOT group functions remain unaffected.
- **AI-W03:** Tool approval policy clarified. Engineering can manage ordinary tool additions; high-risk/side-effecting tools require OWNER approval. Per-tool contracts and inventory remain engineering work.
- **AI-W07:** Risk-based confirmation policy decided. Per-tool risk classification, idempotency, replay protection and implementation evidence remain open.
- **AI-W08:** Second provider is not required for this milestone. Initial provider/model capability validation remains engineering work.
- **AI-W09:** Provider fallback decision closed: automatic fallback is not permitted. Remove any stale status implying this policy is still awaiting OWNER selection.
- **AI-W10:** Metadata storage decision closed: PostgreSQL, seven-day retention. Schema, cleanup implementation and regression evidence remain engineering work.
- **AI-W11 / WP-05:** Internal Engineering Review is the approved review model; an independent reviewer is not required. Security findings, live-network evidence where needed, remediation and OWNER reporting remain open. **Do not change WP-05 to SECURITY APPROVED without evidence and closure.**
- **AI-W12:** Continue to use exact-HEAD CI evidence. The last verified successful CI reference before this documentation-only reconciliation is run [#1085](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250724913) at HEAD `2e620dd68e163b2eb91bdb377b2aadb29e66673d`. The documentation commits in this reconciliation are newer and require their own exact-HEAD CI verification.

These decisions close the OWNER-question stage only. They do not claim that the corresponding implementation, test, security, provider-live, or WhatsApp end-to-end work is complete.
