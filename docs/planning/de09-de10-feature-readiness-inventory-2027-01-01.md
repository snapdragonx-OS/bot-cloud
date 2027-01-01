# DE-09 / DE-10 Feature Readiness Inventory — 2027-01-01

**Repository:** `snapdragonx-OS/bot-cloud`  
**Working branch:** `sanjidewe/continue-01012027`  
**Purpose:** Record existing source capabilities and distinguish them from OWNER-approved product feature contracts.  
**Scope:** Inventory only. This document does not authorize new BOT PRIVATE, BOT GRUP, or SHARED GRUP behavior.

## DE-09 — SHARED GRUP execution integration

**Status:** INVENTORY COMPLETE / IMPLEMENTATION BLOCKED BY FEATURE-CONTRACT CLARIFICATION

### Existing source evidence

1. `packages/server-core/src/owned-bot.ts`
   - Defines `SharedBotCapability` as `SHARED_PRIVATE | SHARED_GRUP`.
   - `SharedCapabilityCatalog` enables `SHARED_GRUP` by default and can reject disabled capabilities.
   - The catalog is a capability flag model; it does not define individual capability IDs, input/output contracts, or a dispatcher.

2. `apps/api/src/whatsapp/group/commands/group-command.registry.ts`
   - Registers two exact commands: `.gc open` and `.gc close`.
   - Both use `ADMIN_ONLY` access policy and map to `SET_MESSAGING_MODE`.

3. `apps/api/src/whatsapp/group/group.service.ts`
   - `OnboardingGroupService.handleCommand` requires group context, calls live `GroupAuthorizationService.authorize`, and executes the approved command action through `GroupAdministration`.
   - The same group-command handler is constructed per bot runtime. OWN BOT uses its own bot identity/transport when handling the command.

4. `apps/api/src/whatsapp/group/group-join.service.ts`
   - Implements WhatsApp invite-link parsing, session connectivity checks, per-user rate limiting, per-bot overlapping-join protection, join status mapping, and a bounded request timeout.
   - `apps/api/src/whatsapp/onboarding/onboarding.service.ts` routes JOIN GRUP to either Master Bot or the authenticated USER's OWN BOT session.

5. `apps/api/src/whatsapp/runtime/whatsapp-runtime.service.ts`
   - Creates group authorization and administration services bound to the exact bot transport.
   - Constructs separate onboarding services for OWN BOT sessions and the Master Bot.

### Gaps / limits

- The inspected runtime paths do not call `SharedCapabilityCatalog.assertEnabled()` to gate the group-command or group-join execution path.
- No registry maps a named SHARED GRUP capability to an approved capability contract.
- The current source therefore demonstrates group command/join functionality, but does not prove that the entire path is implemented as a formally catalog-gated SHARED GRUP capability.
- The OWN BOT specification says the exact group capability behavior remains to be defined. The current code must not be promoted to a complete feature contract by inference.

### Required OWNER clarification

Identify which exact behavior is the initial OWNER-approved SHARED GRUP capability:
- Are the existing `.gc open` / `.gc close` admin-only commands and JOIN GRUP invite flow the complete initial SHARED GRUP scope?
- Or should SHARED GRUP cover a different/narrower capability set?

Until the exact capability set and acceptance criteria are approved, do not add catalog gating, new commands, new handlers, or new group behavior.

## DE-10 — BOT PRIVATE / BOT GRUP readiness inventory

**Status:** INVENTORY COMPLETE / NEW FEATURE IMPLEMENTATION NOT AUTHORIZED

### BOT PRIVATE — existing source

- `apps/api/src/whatsapp/private/private.service.ts` exposes an Image Tools menu and a click-first interaction session.
- The source menu currently exposes six local operations: enhancer, upscaler, compressor, sticker, PDF, and collage.
- `packages/server-core/src/image-tools.ts` implements local image transformations and validates image MIME type, file size, prompt size, and processing timeout.
- The selected tool/session metadata can be stored; submitted prompts and image bytes are not restored as persistent content.
- Four additional catalog entries are classified as Alibaba-only operations: background remover, cartoonizer, colorizer, and generator. They are not included in the private-service selectable local menu. The current private-service processor is constructed without an AI provider, so those operations are not available through this flow. The generator prompt path in the processor is not reachable through the current `parseImageTool` selection path.

### BOT PRIVATE — product readiness

- `docs/product/bot-private.md` remains IN REVIEW and says the first feature, feature catalogue, detailed flow, and acceptance criteria are not defined.
- `docs/product/bot-private-feature-catalog.md` remains a proposal; no proposal is approved as the BOT PRIVATE MVP.
- Existing Image Tools code must therefore be treated as source implementation inventory, not as proof that the OWNER approved this as the BOT PRIVATE feature set.
- No new tool, provider integration, or menu expansion is authorized by this inventory.

### BOT GRUP — existing source

- `apps/api/src/whatsapp/group/group.service.ts` displays a menu containing JOIN GRUP, Messaging Settings, and Back.
- `apps/api/src/whatsapp/group/commands/group-command.registry.ts` defines only `.gc open` and `.gc close`, both ADMIN_ONLY.
- `apps/api/src/whatsapp/group/group-join.service.ts` implements invite validation, status mapping, rate limiting, per-bot overlap protection, and timeout handling.
- `apps/api/src/whatsapp/onboarding/onboarding.service.ts` routes the group join flow to Master Bot or the current USER's OWN BOT according to the selected path.
- `GroupAuthorizationService` uses live participant metadata for admin-only command authorization.

### BOT GRUP — product readiness

- No separate approved BOT GRUP feature catalogue or detailed per-feature acceptance contract was found in the current product specification set.
- Existing menu and command handlers are implementation evidence only; they do not establish a complete approved BOT GRUP product.
- Detailed feature behavior, group command scope, and acceptance criteria remain OWNER/product decisions. Do not add new commands or group capabilities.

### Cross-cutting product-policy conflict to preserve for OWNER review

- `apps/api/src/ai/ai-runtime.service.ts` currently provides a general conversational `runMasterChat` path for Master Bot private and mention-triggered group interactions.
- Approved PD-016 describes AI as reasoning over current input and selecting/operating authorized tools, and says it is not a free-form chatbot.
- This is a source/product-policy mismatch. This inventory does not silently approve the current conversational behavior or disable it. It must be resolved against PD-016 before treating it as an approved BOT PRIVATE/BOT GRUP capability.

## Change-control

- No source code was changed for DE-09 or DE-10 in this inventory pass.
- No tests, builds, CI, live WhatsApp checks, production database operations, or deployment were performed.
- Implementation may resume only against an OWNER-approved feature contract and acceptance criteria.
