# ADR-019 — npm Workspaces Package Manager

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-001 — TypeScript and JavaScript; ADR-003 — Node.js 26 LTS; ADR-004 — Next.js 16 App Router and React 19; ADR-002 — NestJS Modular Monolith; ADR-020 — npm Scripts for Initial Build and Task Orchestration

## Context

Historical context (2026-12-25): Bot Cloud was planned as a single repository containing multiple application processes and shared packages. The approved npm Workspaces monorepo has since been bootstrapped with the seven workspace members defined in ADR-021.

The OWNER's Windows development environment was checked on 2026-12-25 and reported Node.js 26.13.1, npm 11.20.0, and Corepack 0.32.0. The `pnpm` command was not available in the current PowerShell environment. Both npm and pnpm support workspaces, but introducing a second package manager would add an installation and maintenance step.

## Decision

1. **Package manager:** Use **npm** as the official package manager for the Bot Cloud repository.
2. **Workspace support:** Use **npm Workspaces** for the repository's multi-package workspace.
3. **Lockfile:** Maintain one authoritative root `package-lock.json` and commit it to Git. Do not maintain parallel npm/pnpm lockfiles or package-manager lockfiles inside individual workspaces.
4. **Repeatable installation:** Use `npm install` for normal dependency changes and `npm ci` for clean, reproducible installation in CI and clean-environment verification.
5. **Package manager consistency:** Repository scripts, contributor documentation, and CI must use npm commands. Do not require contributors to install pnpm or Corepack for the approved baseline.
6. **Workspace membership:** The root workspace declaration must list only the applications and packages that are actually created. The exact workspace paths, package boundaries, dependency direction, and build order remain an engineering design task.
7. **Task orchestration:** Use npm scripts without a dedicated task orchestrator for the initial foundation, as approved in ADR-020. Do not add Turborepo or another orchestration tool unless a later decision is approved by the OWNER based on the actual task graph.
8. **Version management:** The observed npm 11.20.0 version is the OWNER's current environment baseline, not a permanent package-manager version pin. During bootstrap, select and document the exact npm version policy compatible with the approved Node.js 26 LTS toolchain.

## Rationale

- npm is already installed and working in the OWNER's Windows environment.
- npm Workspaces provide native multi-package workspace support without requiring an additional package-manager installation.
- A single package manager and lockfile reduce setup variance, lockfile conflicts, and contributor friction.
- The planned website, backend, worker, and shared packages can be managed in one repository while retaining independent build and runtime boundaries.
- The choice keeps the initial foundation simple. A dedicated task orchestrator can be evaluated later based on real build/test dependencies rather than assumed complexity.

## Consequences

- The repository baseline uses npm Workspaces and a root `package-lock.json`.
- Setup instructions and CI workflows must use npm.
- pnpm is not selected and must not be introduced into the repository without a new OWNER-approved decision.
- Exact workspace folder layout, package naming, shared-package boundaries, dependency direction, build order, and script conventions remain engineering design tasks under G0-03 and G0-04. Initial task orchestration is selected separately in ADR-020.
- This decision originally selected the package manager and did not itself authorize source bootstrap. The approved workspace has since been implemented under the separate foundation authorization; product-feature scope remains governed by OWNER-approved specifications.

## Validation plan

Before the Foundation Readiness Gate:

1. Create the root workspace configuration after the repository structure is approved.
2. Verify `npm install` and `npm ci` from a clean Windows checkout using the approved Node.js 26 LTS toolchain.
3. Verify workspace-local dependency resolution and scripts for the website, backend, worker, and shared packages.
4. Verify the root lockfile fully represents the workspace dependency graph and that clean CI installation is deterministic.
5. Verify build and test scripts execute in the required dependency order without relying on an unapproved task orchestrator.
6. Record the exact npm version and local setup commands in the developer documentation.

## Approval

- **OWNER approval:** On 2026-12-25, the OWNER selected npm after reviewing the available environment and package-manager options.
- **Implementation status:** NOT STARTED — this ADR records the decision only; no package installation or source-code bootstrap is authorized by this record.


## Implementation status update — 2027-01-01

The npm Workspaces package-manager baseline is implemented in the repository. The seven approved workspaces and root lockfile are present, and configured CI passed clean install, package/application type-checking, tests, lint, formatting, and builds at reference HEAD `0f0b3166f75d5f5367e90580cf48f774d206de5f` (run [53098673338](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53098673338)). This does not authorize unapproved product features.
