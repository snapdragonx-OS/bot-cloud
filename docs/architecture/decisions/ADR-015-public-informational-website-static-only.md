# ADR-015 — Public Informational Website; No Website Backend

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-004 — Next.js 16 App Router and React 19; ADR-009 — Hostless Hosting and Deployment; ADR-011 — WhatsApp Operations  
**Related product decision:** PD-017

## Context

The OWNER clarified that the web presence should be a normal public-facing product website with information and explanations about Bot Cloud. It is not a dashboard, user control panel, or backend application.

The website is separate from the Bot Cloud server-side platform. The NestJS backend runs the Baileys linked-device socket runtime, normalizes inbound socket events, identifies WhatsApp senders, routes authorized operations, invokes tools, and sends outbound messages. This backend is part of the Bot Cloud platform, not a website backend.

## Decision

1. **Website purpose:** Build a conventional public informational/product website explaining Bot Cloud, its purpose, capabilities that are approved for public description, usage concept, and contact/entry path.
2. **No website backend:** The public website does not require its own API, database, user accounts, authentication, dashboard, or private-data backend.
3. **Static frontend:** Use the already-approved Next.js 16 App Router + React 19 foundation as a static-exported site, subject to a technical build/deployment spike. Build-time content is generated into static HTML/CSS/JavaScript.
4. **Hosting:** Deploy the generated static output as a Hostless static site. Do not run a dedicated Next.js server solely for the informational website.
5. **No private data:** Do not display OWNER/USER account data, operational status, configuration, internal metrics, or other private platform information on the public site.
6. **WhatsApp entry:** Public calls to action may link users to the Master Bot WhatsApp number using a WhatsApp click-to-chat link. The site itself does not process or store WhatsApp messages.
7. **Content governance:** Publicly describe only product capabilities that have been approved. BOT Private and BOT Grup feature descriptions must remain carefully scoped until their specifications and external feasibility are approved.
8. **Separate platform backend:** This ADR removes the dashboard-specific website-backend requirement; it does not remove the NestJS backend required for Baileys socket-event ingress, sender identity, routing, tool orchestration, and outbound WhatsApp message delivery.

## Rationale

- A static website is sufficient for product information and explanation.
- Static hosting avoids unnecessary website backend, database, authentication, and operational complexity.
- Next.js static export can produce HTML files for deployment to any static host; Hostless supports static sites served through a global CDN.
- Bot Cloud's WhatsApp server-side backend remains a distinct platform component.

## Consequences

- The earlier dashboard-only web direction is superseded.
- No web dashboard data model, dashboard authentication provider, or dashboard-specific API is part of the initial scope.
- The web process is a static site build/artifact, not a long-running backend service.
- Website pages, navigation, design, content, SEO metadata, legal footer, contact links, and language strategy still need specification before public website design/implementation.
- Any later requirement for login, dashboard, forms requiring server-side processing, or private data display requires a new OWNER-approved scope and architecture decision.

## Validation requirements

1. Verify Next.js static export with the approved Next.js 16 / React 19 stack.
2. Verify the generated static output can be served by a Hostless static site.
3. Verify website deployment does not require a Node.js server or application backend.
4. Verify no API routes, server actions, dynamic server-only features, or private data are required by the initial site.
5. Verify public pages contain only approved product statements and provide the intended Master Bot WhatsApp entry link.

## Official references

- Next.js static exports: https://nextjs.org/docs/app/guides/static-exports
- Hostless static sites and CDN hosting: https://docs.hostless.cloud/overview
- Hostless Git deployment and rollbacks: https://docs.hostless.cloud/app/deployments

## Approval

- **OWNER approval:** The OWNER specified on 2026-12-25 that the web presence should be a normal public product/information website and does not need a website backend, dashboard, or account features.
- **Implementation status:** NOT STARTED.
