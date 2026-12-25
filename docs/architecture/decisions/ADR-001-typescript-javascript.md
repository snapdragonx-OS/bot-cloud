# ADR-001 — TypeScript and JavaScript as the Primary Language Ecosystem

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)

## Context

Bot Cloud needs a maintainable language foundation for its backend, web application, shared contracts, background workers, and integrations. The OWNER agreed that TypeScript and JavaScript are a sensible primary language ecosystem.

## Decision

1. **TypeScript is the primary authoring language** for new application code across the backend, frontend, worker processes, and shared packages.
2. **JavaScript remains supported** for runtime execution, Node.js ecosystem compatibility, third-party libraries, and configuration or tooling files where JavaScript is the appropriate format.
3. Prefer TypeScript for new product and business logic. Do not introduce separate JavaScript implementations of the same domain behavior without a concrete compatibility or tooling reason.
4. Use shared schemas and API contracts where appropriate to keep data structures consistent across applications.
5. **This decision does not select the server runtime or runtime version.** Node.js remains a candidate and requires its own approval.
6. This decision does not approve any backend framework, frontend framework, database, ORM, queue, hosting provider, or AI provider.

## Rationale

- TypeScript provides static type checking and helps make application contracts explicit.
- JavaScript compatibility preserves access to the wider ecosystem of Node.js packages and tools.
- A shared TypeScript-first approach reduces language fragmentation across the platform.
- Runtime and framework decisions remain separate so their compatibility can be evaluated on their own merits.

## Consequences

- New application modules should be authored in TypeScript by default.
- Tooling, configuration, and third-party package integration may use JavaScript when needed.
- The repository should adopt a consistent TypeScript configuration, linting, formatting, and build policy when implementation setup is approved.
- Runtime selection must be recorded separately.

## Validation

Before implementation:
- verify the selected runtime supports the required TypeScript build and execution workflow;
- verify framework and library compatibility;
- establish strict type-checking and shared-contract conventions;
- include type-checking and build verification in CI.

## Approval

- **OWNER approval:** Approved in project discussion on 2026-12-25.
- **Implementation status:** NOT STARTED.
