# ADR-003 — Node.js 26 LTS Runtime

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related decisions:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md), [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md)

## Context

Bot Cloud has approved TypeScript-first development with JavaScript supported (ADR-001) and NestJS 12.x as its backend framework using a Modular Monolith architecture (ADR-002).

The project needs a supported server-side JavaScript runtime compatible with the approved framework and the OWNER's development environment.

## Decision

1. **Runtime:** Use the **Node.js 26 LTS release line** as the primary runtime for Bot Cloud development, CI, and production.
2. Use the latest stable, security-patched Node.js 26.x release for new environments and routine maintenance.
3. Do not use Node.js Alpha, Current, nightly, or other prerelease builds for production.
4. Do not automatically move the project to a new Node.js major line. A major upgrade requires compatibility review, tests, and an explicit architecture decision.
5. The OWNER's currently verified local runtime is **Node.js 26.13.1**, with **npm 11.20.0**. This records the observed local patch version; the decision approves the Node.js 26 LTS line rather than permanently freezing every environment to patch 26.13.1.
6. Use the same approved Node.js 26 LTS major line across local development, CI, and production. Patch versions may advance within the 26.x line after verification.
7. This ADR does not select the package manager, hosting provider, container base image, or deployment platform.

## Rationale

- Node.js 26 is listed by the official Node.js release schedule as an LTS release as of 2026-12-25.
- Node.js 26.13.1 is available as an official Windows x64 installer and is the version already installed and verified on the OWNER's development machine.
- The NestJS v12 compatibility guidance includes Node.js 26 for the CLI schematics; the OWNER's local runtime meets that requirement.
- Staying on an LTS line provides a supported production baseline while avoiding premature adoption of prerelease versions.

## Consequences

- Project configuration should declare the Node.js 26 compatibility range.
- CI should run using a supported Node.js 26.x release.
- Developer setup documentation should record the approved major line and the local verification commands.
- Security and patch updates within Node.js 26.x should be reviewed and applied regularly.
- A future major runtime migration must be tracked through a new ADR and compatibility testing.

## Validation

Before implementation:
1. Confirm local development reports Node.js 26.x.
2. Confirm CI uses Node.js 26.x.
3. Verify NestJS, TypeScript, test tooling, native dependencies, and selected packages on the chosen patch release.
4. Record the exact patch version used in the project bootstrap and CI configuration.
5. Review the Node.js security/release schedule periodically.

## Official references

- Node.js release schedule: https://nodejs.org/en/about/previous-releases
- Node.js 26.13.1 release: https://nodejs.org/en/blog/release/v26.13.1
- Node.js 26.13.1 download archive: https://nodejs.org/en/download/archive/v26.13.1
- NestJS CLI compatibility: https://docs.nestjs.com/cli/overview

## Approval

- **OWNER approval:** Approved in project discussion on 2026-12-25.
- **Implementation status:** NOT STARTED.
