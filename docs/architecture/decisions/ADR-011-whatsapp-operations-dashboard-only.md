# ADR-011 — WhatsApp as the Operational Interface; Web as Dashboard Only

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** [ADR-004 — Next.js 16 App Router and React 19](ADR-004-nextjs-16-react-frontend.md), [ADR-009 — Hostless Hosting and Deployment](ADR-009-hostless-hosting-deployment.md), [ADR-010 — Alibaba Cloud Initial AI Provider](ADR-010-alibaba-ai-provider.md), [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](ADR-013-separate-master-whatsapp-sender-and-owner-identity.md)  
**Related specifications:** Product onboarding and USER / OWNER identity requirements.

## Context

Bot Cloud supports two product roles: OWNER and USER. The OWNER has clarified that the initial web application is only a dashboard. All product operations for both OWNER and USER are conducted through the platform's WhatsApp channel.

The web application is not intended to be an alternative control panel for configuring bots, issuing commands, or operating platform features. This reduces the need for a separate browser-based operational workflow and a dedicated user-facing web authentication provider in the initial release.

The application still needs to identify which WhatsApp participant is sending a message and map that verified sender identity to the correct OWNER or USER account. This identity mapping and associated ownership checks are part of the WhatsApp product flow, not a separate web login feature.

## Constraints

- **Operational channel:** WhatsApp is the sole product operations channel for both OWNER and USER in the initial release.
- **Web scope:** The Bot Cloud web application is a dashboard only. It does not provide operational commands, bot management actions, or configuration writes in the initial release.
- **No separate web authentication provider:** Do not introduce a dedicated user-facing web authentication service or browser login flow solely to operate Bot Cloud in the initial release.
- **WhatsApp identity:** Inbound sender identities must be validated and mapped to the correct OWNER or USER. The platform uses a dedicated Master Bot WhatsApp Business number as its shared Cloud API sender, while the OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot. Account ownership and tenant-isolation checks remain mandatory. See ADR-013.
- **Dashboard visibility:** This ADR does not assume that the dashboard is public. Access rules for any account-specific or sensitive dashboard information must be defined before that information is exposed.
- **No dedicated external secrets manager:** Do not add a separate third-party secrets-management service for the initial release.
- **Secret handling remains mandatory:** Runtime credentials and tokens must not be committed to Git, embedded in client-side bundles, or written to logs. Use Hostless's environment variables and built-in Secrets feature for deployed services, and local environment files excluded from source control for local development.
- **No change to existing platform roles:** The only product roles remain OWNER and USER.

## Options considered

| Option | Benefits | Costs / risks | Requirement fit |
|---|---|---|---|
| WhatsApp as operational channel; web dashboard only | Matches the OWNER's product direction; avoids duplicating bot operations across web and WhatsApp. | Requires reliable WhatsApp sender-to-account mapping; dashboard access policy still needs definition for private data. | Selected for the initial release. |
| Full web application with separate login and operational controls | Offers browser-based account and bot management. | Duplicates operational workflows and requires a separate web authentication and authorization surface. | Not selected for the initial release. |
| Dedicated third-party secrets manager | Centralized cross-platform secret policies and integrations. | Adds a separate service and operational configuration. | Not required initially; use Hostless's built-in environment/secrets capabilities for deployed workloads. |

## Decision

1. **Product operations:** All OWNER and USER operations in the initial release must be performed through WhatsApp.
2. **Web application scope:** The initial Bot Cloud web application is a dashboard only. Do not implement web-based bot commands, bot configuration writes, or operational controls unless the OWNER approves a later scope change.
3. **Authentication provider:** Do not select or integrate a separate user-facing web authentication provider for the initial release.
4. **WhatsApp identity and authorization:** Resolve the sender identity from validated inbound WhatsApp events and map it to the platform's OWNER or USER account. Enforce account ownership, permissions, and tenant isolation in the backend for every operation.
5. **Dashboard protection:** Do not interpret the absence of a separate web authentication provider as permission to expose private account data publicly. Define dashboard access and data visibility before displaying private or user-specific information.
6. **Dedicated secrets manager:** Do not add a separate third-party secrets-management product for the initial release.
7. **Deployed secret storage:** Use Hostless environment variables and built-in Secrets for runtime credentials, API keys, webhook secrets, and database connection strings. Use Hostless secret groups when a value must be shared by multiple deployed resources. Keep values out of source control, build output, client-side code, and application logs.
8. **Local secret storage:** Use local environment files that are excluded from Git and provide a safe example file containing placeholder names only. Do not copy production secrets into local development by default.
9. This decision does not remove the need for secure secret rotation, least-privilege access, separate development/production credentials, or secret exposure incident handling.

## Rationale

- WhatsApp is already the agreed channel for the platform's operational experience.
- A dashboard-only web surface avoids introducing a second operational interface and a separate authentication workflow prematurely.
- Validated WhatsApp sender identity can serve as the entry identity for product operations, while authorization remains enforced by Bot Cloud.
- Hostless already provides environment variables and a built-in Secrets feature for deployed services, so a separate secrets manager is not needed for the initial deployment.
- Keeping credentials out of code and client-side bundles remains essential even when no standalone secrets manager is adopted.

## Consequences

- The first web release is limited to dashboard presentation; operational feature development happens through WhatsApp.
- OWNER and USER interactions must be designed around validated sender identity, account mapping, authorization, and recovery rules.
- A standalone user-facing web authentication provider is not part of the initial stack.
- The dashboard must not expose private or tenant-specific data until its viewer access and visibility rules are defined.
- Hostless becomes the initial runtime configuration and secret-injection mechanism for deployed resources.
- Local development uses local untracked environment files; no separate secrets manager or Docker-based local environment is required.
- If the product later introduces web-based operations, a dedicated web authentication and authorization design must be evaluated and approved separately.

## Validation plan

Before production:
1. Verify that webhook sender identity is validated and cannot be spoofed through untrusted request fields.
2. Test correct mapping of OWNER and USER WhatsApp identities to their platform accounts.
3. Test cross-USER access attempts and ensure authorization rejects them.
4. Define account recovery and phone-number change procedures.
5. Specify which dashboard data is visible to an unauthenticated visitor, an OWNER, and a USER before exposing account-specific information.
6. Verify deployed service credentials are injected through Hostless environment variables / Secrets and are not present in source control, build artifacts, logs, or client-side bundles.
7. Verify local secret files are excluded from Git and example configuration contains placeholders only.
8. Verify credential rotation and separate credentials across local, staging, and production environments.

## Official references

- Hostless environment variables and secrets: https://docs.hostless.cloud/app/envvars
- Hostless shared Secrets and references: https://docs.hostless.cloud/app/secrets
- WhatsApp Cloud API and webhooks: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/

## Approval

- **OWNER approval:** The initial web application is dashboard-only; all OWNER and USER product operations use WhatsApp; a separate web authentication provider and a standalone third-party secrets manager are not required initially, as stated by the OWNER on 2026-12-25.
- **Implementation status:** NOT STARTED.
