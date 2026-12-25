# Architecture Overview

**Status:** DRAFT — initial architectural framing only  
**Version:** 0.1  
**Implementation status:** NOT STARTED  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Architectural objective

Support multiple user-owned virtual bot configurations through one platform-owned WhatsApp sender connection while preserving isolation between users.

## 2. Proposed architectural style

The current recommendation is a **modular monolith** for the initial platform. Keep domain boundaries explicit in one codebase and run background workers separately when required, without creating a network of microservices at the beginning.

This remains a proposal until the OWNER approves the technology foundation and the detailed requirements validate it.

## 3. Conceptual responsibilities

The following are responsibility areas for investigation, not a finalized service decomposition:

- **WhatsApp integration:** Receives provider events and sends outbound messages through the owner's connected sender.
- **Webhook ingress:** Accepts provider events and validates authenticity.
- **Identity and ownership:** Resolves the platform USER associated with a virtual bot configuration.
- **Routing:** Determines which virtual bot configuration should handle an inbound interaction.
- **Bot runtime:** Executes the selected bot's configured behavior.
- **Feature modules:** Provide independent personal and group capabilities as their specifications are approved.
- **Configuration storage:** Persists user and bot configuration data.
- **Background workers:** Process scheduled tasks, retries, and work that should not block webhook handling.
- **Operational telemetry:** Records delivery outcomes, failures, usage counters, and diagnostic metadata.

## 4. Technology proposal

See the separate [Technology Stack Evaluation](technology-stack-evaluation.md) for the current researched recommendation and alternatives.

No framework, hosting provider, database vendor, queue vendor, AI model provider, or deployment provider is approved by this document yet.

## 5. Isolation requirements

These are architectural requirements to validate and refine against the approved product flows:

- A USER must not read or modify another USER's bot configuration.
- Runtime context must be scoped to the correct USER and virtual bot.
- Routing must not accidentally cross USER boundaries.
- Provider events must be validated and handled idempotently where applicable.
- Logs must avoid unnecessary message-content retention.

## 6. Data minimization

Do not persist full message histories centrally by default.

The future design must distinguish:
- durable platform records (accounts, bot configuration, ownership, routing metadata);
- operational records (delivery status, errors, usage and audit metadata);
- transient processing data (message payloads and short-lived context);
- optional conversation history, if later approved as a product feature.

The exact data model, retention periods, and client-side behavior remain undecided.

## 7. WhatsApp capability validation

The architecture must be based on the selected official WhatsApp API and its documented capabilities.

Meta currently documents the Groups API, but access requires Official Business Account status and the feature has group-size and message-type limitations. See the [Technology Stack Evaluation](technology-stack-evaluation.md) and the official [Groups API documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups).

## 8. Architecture decision status

This document is not an approval of a specific architecture. Detailed component boundaries, API contracts, identity/routing rules, storage, security, scaling, and deployment will be documented after requirements are designed and validated.
