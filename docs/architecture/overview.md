# Architecture Overview

**Status:** DRAFT — initial architectural framing only  
**Version:** 0.1  
**Implementation status:** NOT STARTED  
**Approval authority:** OWNER  
**Last updated:** 2026-12-25

## 1. Architectural objective

Support multiple user-owned virtual bot configurations through one platform-owned WhatsApp sender connection while preserving isolation between users.

## 2. Conceptual responsibilities

The following are responsibility areas for investigation, not a finalized service decomposition:

- **WhatsApp integration:** Receives provider events and sends outbound messages through the owner's connected sender.
- **Webhook ingress:** Accepts inbound events and validates provider authenticity.
- **Identity and ownership:** Resolves the platform user associated with a bot configuration.
- **Routing:** Determines which virtual bot configuration should handle an inbound interaction.
- **Bot runtime:** Executes the selected bot's configured behavior.
- **Configuration storage:** Persists user and bot configuration data.
- **Operational telemetry:** Records delivery outcomes, failures, usage counters, and diagnostic metadata.

No specific framework, hosting provider, database, queue, or deployment topology has been selected.

## 3. Isolation requirements

These are architectural requirements to validate and refine against the approved product flows:

- A USER must not read or modify another USER's bot configuration.
- Runtime context must be scoped to the correct user and bot.
- Routing must not accidentally cross user boundaries.
- Provider events must be validated and handled idempotently where applicable.
- Logs must avoid unnecessary message-content retention.

## 4. Data minimization

Do not persist full message histories centrally by default.

The future design must distinguish:
- durable platform records (accounts, bot configuration, ownership, routing metadata);
- operational records (delivery status, errors, usage and audit metadata);
- transient processing data (message payloads and short-lived context);
- optional conversation history, if later approved as a product feature.

The exact data model, retention periods, and client-side behavior remain undecided.

## 5. WhatsApp capability validation

The architecture must be based on the selected official WhatsApp API and its documented capabilities. In particular, BOT Grup feasibility is an unresolved dependency and must be verified before committing to a group-mode design.

## 6. Architecture decision status

This document is not an approval of a specific architecture. Detailed component boundaries, API contracts, identity/routing rules, storage, security, scaling, and deployment will be documented after requirements are designed and validated.
