# ADR-011 — WhatsApp as the Product Operations Channel

**Status:** APPROVED — website scope refined by ADR-015; transport defined by ADR-018  
**Date:** 2026-12-25  
**Version:** 1.2  
**Decision owner:** OWNER  
**Related decisions:** ADR-004 — Next.js 16 App Router and React 19; ADR-009 — Hostless Hosting and Deployment; ADR-013 — Separate Master WhatsApp Sender and OWNER Identity; ADR-015 — Public Informational Website; ADR-018 — Baileys Linked-Device WhatsApp Transport  
**Related product decisions:** PD-001, PD-005, PD-011, PD-012, PD-013, PD-017, PD-020

## Context

Bot Cloud uses WhatsApp as the product interaction channel for OWNER and USER. The OWNER has clarified that the web presence should be an ordinary public information/product website, not an operational dashboard or user control panel.

The platform requires a server-side backend for the WhatsApp linked-device connection, sender identity resolution, OWNER/USER routing, tool authorization, and outbound message delivery. The selected transport and package baseline are defined by ADR-018. The backend is part of the WhatsApp platform and is not a backend for the public website.

## Constraints

- **Product operations:** OWNER and USER product interactions take place through the Master Bot WhatsApp number.
- **OWNER identity:** The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot. Recognized OWNER senders use a dedicated OWNER path.
- **USER enrollment:** A person becomes a USER by interacting with the Master Bot through WhatsApp; a separate website registration process is not required for initial enrollment.
- **Web scope:** The website is public and informational only. It is not a dashboard, private account view, or operational control panel.
- **No website backend:** The public site has no application API, database, user account, login, or server-side business operations.
- **No separate web authentication provider:** No user-facing web authentication provider is required for the public informational website.
- **WhatsApp identity:** Resolve provider sender identities using the Baileys JID/LID forms and validated aliases defined in ADR-018. Map identities to the correct OWNER or USER. Account ownership and tenant-isolation checks remain mandatory.
- **Secrets:** Runtime credentials, Baileys auth state, session keys, and database connection strings must not be committed to Git, embedded in public website assets, or written to logs. Use Hostless environment variables and built-in Secrets for deployed backend services; use local environment files excluded from source control for development.
- **No dedicated external secrets manager:** Do not add a separate third-party secrets-management service for the initial release.
- **Product roles:** The only product roles remain OWNER and USER.

## Decision

1. All OWNER and USER product operations in the initial release are performed through WhatsApp.
2. The public website is informational only and is governed by ADR-015. The earlier dashboard-only wording in ADR-011 is superseded.
3. Do not implement website-based bot commands, bot configuration writes, user accounts, dashboard views, or private-data access in the initial website.
4. Do not select or integrate a separate user-facing web authentication service for the informational website.
5. Resolve inbound sender identity from the Baileys adapter and map validated JID/LID identities to the platform's OWNER or USER account. The OWNER path is separate from automatic USER enrollment and normal USER interaction.
6. Enforce account ownership, permissions, and tenant isolation in the backend for every platform operation.
7. Use Hostless environment variables and built-in Secrets for deployed backend credentials, API keys, Baileys session-encryption keys, and database connection strings. Use secret groups when a value must be shared across deployed resources.
8. Use local environment files excluded from Git and commit only placeholder examples. Do not copy production secrets or linked-device auth state into local development by default.
9. No standalone third-party secrets manager is required initially. Secret rotation, least-privilege access, environment separation, and incident handling remain mandatory.

## Rationale

- WhatsApp is the approved operations channel and should not be duplicated with a second operational web interface.
- A public information website does not need a login system, application database, or private dashboard backend.
- Keeping the platform's WhatsApp backend separate from the public website avoids adding website complexity while preserving required connection and tool-execution services.
- Hostless already provides runtime environment variables and built-in Secrets for deployed services.

## Consequences

- The public site is a static informational frontend; the WhatsApp platform backend remains independently deployable.
- There is no dashboard-specific data model, dashboard API, or dashboard authentication requirement in the initial scope.
- OWNER and USER interactions are designed around Baileys identity mapping, automatic USER enrollment, OWNER-specific routing, authorization, and recovery rules.
- No private or tenant-specific platform data is exposed by the public website.
- Baileys is an unofficial third-party implementation. Its policy/compliance and technical risks are governed by ADR-018; this ADR does not declare the integration officially authorized by WhatsApp.
- If the OWNER later requests a dashboard or web operations, that requires a new scope decision, data visibility design, and security/authentication architecture.

## Validation plan

Before public release and Foundation Readiness Gate acceptance:

1. Verify that public website assets contain no private OWNER/USER data or runtime secrets.
2. Verify that website requests do not require a Bot Cloud application backend.
3. Verify the WhatsApp backend resolves Baileys JID/LID identity and routes OWNER separately from USER.
4. Test automatic USER enrollment on first valid interaction.
5. Test unauthorized sender rejection and cross-USER isolation.
6. Verify Hostless runtime credentials and the session-encryption key are injected through Secrets and are not present in source control, website build artifacts, logs, or client-side bundles.
7. Verify local secret files and Baileys auth state are excluded from Git and example configuration contains placeholders only.
8. Verify credential rotation and separate credentials across local, staging, and production environments.

## References

- Hostless environment variables and secrets: https://docs.hostless.cloud/app/envvars
- Hostless shared Secrets and references: https://docs.hostless.cloud/app/secrets
- Next.js static exports: https://nextjs.org/docs/app/guides/static-exports
- Baileys linked-device transport and version baseline: [ADR-018](ADR-018-baileys-linked-device-transport.md)

## Approval

- **OWNER approval:** WhatsApp is the product operations channel; the public website is informational only and has no website backend, dashboard, or user-account functionality. No separate user-facing web authentication provider or standalone third-party secrets manager is required initially.
- **Implementation status:** NOT STARTED.
