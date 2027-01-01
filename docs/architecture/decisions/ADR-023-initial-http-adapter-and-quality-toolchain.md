# ADR-023: Initial HTTP Adapter and Engineering Quality Toolchain

- **Status:** APPROVED
- **Date:** 2026-12-26
- **Decision owner:** OWNER
- **Decision type:** Foundation engineering toolchain
- **Related:** ADR-001, ADR-002, ADR-003, ADR-019, ADR-020, ADR-021, ADR-022; G0-05, G0-06, G0-07

## Context

The foundation engineering evaluation recommended a native Node.js HTTP adapter for NestJS and a single modern test/quality toolchain compatible with the approved Node.js 26, TypeScript-first, ESM-oriented workspace. The OWNER explicitly approved both recommendations on 2026-12-26.

## Decisions

### 1. NestJS HTTP adapter

Use **NestJS NodeAdapter** (`@nestjs/platform-node`) as the initial HTTP adapter.

The choice remains subject to a compatibility spike against the exact pinned NestJS 12.x version and the middleware/dependency set actually required by Bot Cloud. The spike must cover request parsing and body-size limits, validation, error handling, health/readiness endpoints, request/correlation IDs, graceful shutdown, and any required middleware integration.

Do not add ExpressAdapter or FastifyAdapter in parallel. If a required integration cannot be supported safely, stop and present the evidence and a focused alternative for OWNER review before changing the adapter.

### 2. Test and quality toolchain

Adopt the following initial foundation toolchain:

- **Vitest** as the single test runner for unit, integration, and end-to-end tests where supported.
- **`@nestjs/testing`** for NestJS dependency-injection and module test harnesses.
- **ESLint flat config + `typescript-eslint`** for linting.
- **Prettier** for formatting.
- **Vitest V8 coverage** for coverage measurement.

Do not introduce Jest alongside Vitest. Use deterministic fakes and fixtures for provider boundaries; live WhatsApp tests remain isolated and must not run as ordinary pull-request CI. Type checking remains an explicit TypeScript compiler check and is not replaced by tests.

Exact compatible stable patch versions are selected and pinned during foundation bootstrap after verifying Node.js 26 and workspace compatibility. Coverage thresholds are set only after a representative baseline is measured; this ADR does not invent a threshold.

## Consequences

- G0-06 and G0-07 are resolved at OWNER decision level.
- Both blockers remain open for compatibility validation and implementation evidence; approval does not itself prove that the adapter or toolchain works in the final workspace.
- The initial foundation setup must provide repeatable commands for format check, lint, type check, unit tests, integration tests, build, and supported end-to-end tests.
- GitHub Actions CI must run the non-production checks. Production WhatsApp credentials and auth state must never be exposed to CI.
- This ADR does not authorize product-feature implementation or production WhatsApp rollout.

## Validation checklist

- [ ] Confirm exact NestJS 12.x and NodeAdapter package compatibility on Node.js 26.
- [ ] Pass the adapter compatibility spike for request handling, validation, errors, health, correlation IDs, and shutdown.
- [ ] Pin a compatible Vitest / ESLint / typescript-eslint / Prettier toolchain in the root lockfile.
- [ ] Run format, lint, type-check, unit, integration, and build commands locally and in GitHub Actions.
- [ ] Verify no production WhatsApp credentials or auth state are available to CI.


## Implementation and CI status update — 2027-01-01

The approved NestJS NodeAdapter and Vitest/ESLint/Prettier quality toolchain are implemented in the repository. Configured CI passed type-checks, unit/integration tests, lint, formatting, and application builds at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). Any remaining runtime compatibility or security/load/recovery evidence is a separate verification gate, not missing toolchain implementation.
