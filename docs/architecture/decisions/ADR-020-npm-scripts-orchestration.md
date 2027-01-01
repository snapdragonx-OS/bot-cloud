# ADR-020 — npm Scripts for Initial Build and Task Orchestration

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-001 — TypeScript and JavaScript; ADR-002 — NestJS Modular Monolith; ADR-003 — Node.js 26 LTS; ADR-004 — Next.js 16 App Router and React 19; ADR-019 — npm Workspaces Package Manager

## Context

Bot Cloud uses npm Workspaces (ADR-019) for a planned repository containing the public static website, NestJS/Baileys backend runtime, background worker, and shared packages.

Historical context (2026-12-25): the repository had not yet been bootstrapped. The workspace structure and dependency graph have since been established under ADR-021 and implemented in the repository. Selecting a dedicated task orchestrator before those details exist would add tooling and configuration without demonstrated need.

The OWNER approved a simple initial approach: use npm scripts and do not add Turborepo for the initial foundation.

## Decision

1. **Initial orchestration:** Use npm scripts in the root and individual workspace `package.json` files to expose the repository's install, build, test, lint, type-check, and development commands as those workflows are implemented.
2. **No dedicated task orchestrator initially:** Do not add Turborepo or another dedicated build/task orchestration tool to the initial foundation.
3. **Explicit task order:** Define the required task sequence explicitly in root scripts and workspace documentation once workspace members and their dependency relationships are approved. Do not assume dependency-aware scheduling, caching, or parallel execution that has not been configured and validated.
4. **Workspace-level scripts:** Each application or shared package must own the scripts relevant to its responsibility. Root-level scripts should provide consistent entry points without hiding which workspace performs each task.
5. **Failure visibility:** Root scripts and CI must propagate a failed workspace task as a failed overall verification command. Skipping a missing optional script must not silently skip a required readiness check.
6. **Reassessment:** A dedicated orchestrator may be proposed later only if the real task graph demonstrates a material need for dependency-aware scheduling, caching, or parallel execution. Adding one requires a separate documented decision and OWNER approval.

## Rationale

- At the time this ADR was written, the repository had no measured build/test graph. The approved npm scripts approach has since been implemented in the monorepo and is exercised by configured CI.
- npm scripts are already available with the selected package manager and do not add another tool dependency.
- Explicit scripts keep the initial developer workflow understandable and inspectable.
- The decision avoids premature optimization while preserving the option to introduce a task orchestrator if implementation evidence justifies it.

## Consequences

- The initial foundation uses npm Workspaces plus npm scripts only.
- Turborepo is not part of the approved initial toolchain.
- Workspace paths, package naming, package boundaries, dependency direction, build order, and exact script names remain engineering design tasks under G0-03/G0-04.
- The repository must document and verify the actual commands when its workspace structure is bootstrapped.
- This decision does not authorize source-code bootstrap or product feature implementation.

## Validation plan

Before the Foundation Readiness Gate:

1. Define the actual npm workspace members and their dependency direction.
2. Add explicit root scripts for the required repository-level verification tasks.
3. Add the relevant workspace scripts for the website, backend, worker, and shared packages that are actually created.
4. Verify that the documented root commands run all required checks and return a failure status when any required workspace check fails.
5. Verify required build order explicitly and confirm that no task depends on undocumented Turborepo behavior.
6. Confirm that a clean Windows checkout can install with `npm ci` and execute the documented scripts using the approved Node.js/npm toolchain.

## Approval

- **OWNER approval:** On 2026-12-25, the OWNER approved using npm scripts without Turborepo for the initial foundation.
- **Implementation status (2027-01-01):** npm scripts and workspace orchestration are implemented in the repository. Configured CI successfully runs shared-package build, package/application type-check, tests, lint, formatting, application builds, and BullMQ PostgreSQL verification at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)).
