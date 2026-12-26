# ADR-004 — Next.js 16 App Router and React 19 Frontend

**Status:** APPROVED  
**Date:** 2026-12-25  
**Approver:** OWNER  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)  
**Related decisions:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md), [ADR-003 — Node.js 26 LTS](ADR-003-nodejs-26-lts.md)

## Context

Bot Cloud has approved TypeScript-first development (ADR-001) and Node.js 26 LTS as its runtime line (ADR-003). Under ADR-015, the web presence is limited to a public informational/product website. It is not a USER or OWNER dashboard, account portal, or operational control panel. USER and OWNER product interactions take place through the approved WhatsApp channel.

The frontend must remain separate from the Bot Cloud platform backend. The NestJS backend owns the Baileys linked-device socket runtime, inbound socket-event processing, message routing, tool orchestration, and outbound WhatsApp delivery.

## Decision

1. **Frontend framework:** Use **Next.js major version 16.x** for the Bot Cloud web frontend.
2. **Routing model:** Use the **Next.js App Router**.
3. **UI library:** Use **React 19.x** as the companion React release line for Next.js 16.
4. **Language:** Use TypeScript as the primary authoring language, following ADR-001.
5. Use the latest stable, security-patched Next.js 16.x release and a compatible stable React 19.x / React DOM release when bootstrapping or maintaining the application. Pin exact package versions and commit the lockfile as part of implementation setup.
6. Do not use canary, alpha, beta, release-candidate, or other prerelease versions for production without a separately documented and approved reason.
7. Keep the static web frontend separate from the NestJS platform backend. Baileys socket-event ingress, message processing, bot runtime, and background jobs must not depend on the Next.js frontend being available.
8. Under ADR-015, the Next.js frontend is limited to the public informational/product website and must be buildable as static output. This ADR does **not** approve a dashboard, USER or OWNER login, account portal, operational web UI, website backend, website database, private-data views, page layouts, UI component libraries, styling systems, hosting provider, deployment topology, or use of request-time Next.js server features.

## Rationale

- The official Next.js support policy lists Next.js 16.x as Active LTS as of 2026-12-25.
- The official Next.js 16 documentation recommends React 19; React 18 remains supported but is deprecated for Next.js 16.
- Next.js 16 supports the App Router and includes support for the React 19.2 feature line.
- Next.js 16 requires Node.js 20.9 or later. The approved Node.js 26 LTS runtime exceeds this minimum.
- The App Router provides a single routing and rendering model for the web application while allowing the frontend to remain an independent application boundary.

## Consequences

- The web frontend should be created with Next.js 16 App Router and TypeScript.
- React and React DOM versions must remain compatible and aligned.
- Frontend dependencies must be updated within supported stable release lines and reviewed for security advisories.
- The public static website must not depend on the NestJS runtime or private platform APIs; its WhatsApp entry path is a link to the Master Bot.
- No dashboard, USER/OWNER login, or operational web interface is included in the approved website scope. Any such scope requires a new OWNER-approved product and architecture decision.
- The backend must continue operating if the web frontend is unavailable.

## Validation plan

Before implementation:
1. Bootstrap a minimal Next.js 16 App Router application using the approved Node.js 26 runtime.
2. Verify development startup, production build, type checking, and tests.
3. Verify the exact stable Next.js, React, React DOM, and TypeScript versions selected at bootstrap.
4. Verify that static export produces a deployable website without a request-time NestJS API or application backend.
5. Verify that the Baileys socket runtime and worker processes do not depend on the frontend process.
6. Add frontend build and type-check verification to CI when the application repository structure is established.

## Official references

- Next.js support policy: https://nextjs.org/support-policy
- Next.js 16 release: https://nextjs.org/blog/next-16
- Next.js 16 installation and system requirements: https://nextjs.org/docs/app/getting-started/installation
- Next.js 16 upgrade guide and React 19 guidance: https://nextjs.org/docs/app/guides/upgrading/version-16
- Next.js React version support: https://nextjs.org/docs/messages/react-version

## Approval

- **OWNER approval:** Approved in project discussion on 2026-12-25.
- **Implementation status:** NOT STARTED.
