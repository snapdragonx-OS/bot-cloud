> **CURRENT-STATUS RECONCILIATION — 2027-01-01:** This work-package record is retained for its detailed findings and implementation rationale. Its older branch/commit and pre-latest-CI status statements are historical. The current reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed all configured CI checks in run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). Use [Development Implementation Backlog](development-implementation-backlog-2027-01-01.md) for current source status and remaining gates. Do not repeat source implementation already recorded as complete.

# WhatsApp Directory Refactor Progress

Date: 2026-12-29  
Repository: `snapdragonx-OS/bot-cloud`  
Branch: `feature/master-bot-click-first-ux`  
Baseline commit: `b14089f9913a76bbe7820d782bb74b3b49d885d7`

## Owner-approved behavior

- Group commands must start with `.`.
- Only commands explicitly registered in the Group Command Registry are eligible.
- Unknown commands and ordinary group chatter are silently dropped before onboarding, identity lookup, persistence, permission checks, and feature handlers.
- Registered commands proceed to permission checks; denied commands do not execute.
- All groups joined by an OWN BOT are eligible; no per-group configuration allowlist is required.
- ADR-025 remains authoritative: READY, active socket generation, and freshness checks happen before command filtering. No queue, replay, catch-up, or durable inbound message persistence.
- Expected admission drops must not create per-message ERROR logs.

## Stage log

| Stage | Status | Notes |
| --- | --- | --- |
| 1. Inventory current WhatsApp files and dependencies | DONE | Found 24 flat files under `apps/api/src/whatsapp`; no PRIVATE/GROUP root directories existed. |
| 2. Define domain boundaries and migration plan | DONE | Separate `private`, `group`, `onboarding`, `auth`, `transport`, `inbound`, and `runtime` directories. |
| 3. Move files and implement Group Command Registry | DONE | All 24 files moved. Exact registry currently contains `.gc open` and `.gc close`. |
| 4. Add/update regression tests | DONE (not yet executed) | Added exact-match registry tests and updated group/READY/freshness tests. |
| 5. Run typecheck, tests, lint, formatting, and build | SUPERSEDED BY LATER CI | Reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` passed configured CI run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338). |

## Directory layout

```text
apps/api/src/whatsapp/
├── auth/
├── group/
│   └── commands/
├── inbound/
├── onboarding/
├── private/
├── runtime/
└── transport/
```

## Implementation notes

- The registry performs exact normalized command matching; it does not use prefix or substring matching. Additional arguments are rejected unless a future registered definition explicitly supports them.
- Group command handling bypasses the direct-chat onboarding pipeline, so invalid and valid group commands do not trigger user-account identity lookups.
- Permission checks use live group participant metadata and the specific bot transport, including per-OWN-BOT transport isolation.
- Routine READY/freshness/generation rejections resolve as silent drops. Unexpected processing failures still reach the operational error callback.
- Provider message IDs are no longer included in inbound processing error callback payloads.
- Removed a stale image-tool dispatch block left behind after image-tool logic had already moved into the private service.

## Remaining verification

Confirm the CI workflow run triggered by the feature-branch push. If any job fails, fix it and rerun before production approval. The equivalent local commands are:

```bash
npm run typecheck
npm exec vitest run
npm run lint
npm run format:check
npm run build
```

Do not mark the refactor production-ready until all checks pass and the CI result has been reviewed.
