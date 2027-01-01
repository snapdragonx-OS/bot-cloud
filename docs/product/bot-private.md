# BOT Private — Product Specification

**Document ID:** SPEC-BOT-PRIVATE-001  
**Status:** IN REVIEW — initial concept recorded; detailed behavior TBD  
**Version:** 0.1  
**Owner / approval authority:** OWNER  
**Created:** 2026-12-25  
**Last updated:** 2026-12-25  
**Related decisions:** PD-002, PD-003, PD-005, PD-008, PD-009  
**Related flow:** FLOW-001 (initial onboarding)

## 1. Purpose

BOT Private is a mode of Bot Cloud intended for personal use by the USER who configures it.

The OWNER has indicated that multiple features are expected to be provided over time. The feature catalogue has not yet been defined and must be designed incrementally.

## 2. Confirmed concept

- BOT Private is intended for the personal use of its configuring USER.
- It is a virtual bot experience within Bot Cloud, not a separate WhatsApp account or sender number.
- It operates within the overall shared-sender product model already recorded in the Product Decisions register.
- The feature set will be designed and documented progressively.

See PD-009 for the approved initial product definition.

## 3. Not yet defined

The following details remain open and must not be assumed:

- The first feature to be offered.
- The full or eventual feature catalogue.
- How a USER accesses and interacts with BOT Private through the shared WhatsApp sender.
- The exact meaning of private access and handling of messages from other people.
- Whether one USER can create multiple BOT Private instances.
- Feature configuration, activation, pause, and removal behavior.
- Commands, triggers, menus, and response behavior.
- Any non-conversation state that a separately approved capability may require.
- Minimum operational metadata and transient message handling; do not persist chat transcripts or conversational memory.
- Limits, pricing, quotas, and availability.
- Error, retry, and recovery behavior.

## 4. Design approach

Each BOT Private capability should receive its own feature specification and user-flow specification when its behavior is understood.

For each capability, define:
1. Purpose and user value.
2. Entry point and trigger.
3. Main interaction flow.
4. Inputs, outputs, and user controls.
5. Configuration and permissions.
6. Alternate, error, and recovery flows.
7. Data and privacy implications.
8. Limits and operational behavior.
9. Acceptance criteria.
10. Related decisions and requirements.

## 5. Proposed feature ideas

See the separate [BOT Private Proposed Feature Catalog](bot-private-feature-catalog.md). The catalog contains recommendations only; it is not an approved feature commitment or MVP scope.

## 6. First discovery task

Identify the first personal-use feature that should be designed for BOT Private.

Do not design the complete feature catalogue or choose implementation technologies until the OWNER has explained the intended first capability and its expected behavior.

## 7. Implementation status

**PRODUCT FEATURE SCOPE NOT APPROVED.** The current repository contains an Image Tools implementation exposed through the BOT PRIVATE navigation path, but the OWNER has not approved a BOT PRIVATE feature catalogue or MVP. Treat that source as implementation inventory only, not as an approved feature contract. See [DE-09 / DE-10 Feature Readiness Inventory](../planning/de09-de10-feature-readiness-inventory-2027-01-01.md). No new BOT PRIVATE feature implementation is authorized by this document.
