# Decision and Requirement Traceability Matrix

**Status:** Initial baseline  
**Last updated:** 2026-12-25

This matrix helps ensure that approved decisions are reflected in specifications and that later requirements are connected to tests and implementation.

## Approved product decision coverage

| Decision ID | Decision summary | Canonical record | Related specification | Remaining traceability work |
|---|---|---|---|---|
| PD-001 | WhatsApp is the product channel. | Product Decisions | Product Overview | Select and validate the WhatsApp API product; define integration requirements. |
| PD-002 | OWNER's WhatsApp number is the shared sender. | Product Decisions | Product Overview, Architecture Overview | Define sender setup, webhook and outbound message requirements after API research. |
| PD-003 | Virtual bots are Bot Cloud configurations, not separate WhatsApp accounts. | Product Decisions | Product Overview, Glossary | Define bot ownership, routing, and isolation behavior. |
| PD-004 | OWNER's sender identity remains unchanged. | Product Decisions | Product Overview, Glossary | Verify provider behavior and define user-facing expectation. |
| PD-005 | Product roles are OWNER and USER only. | Product Decisions | Product Overview, Glossary | Define permissions and ownership boundaries. |
| PD-006 | Initial onboarding prompt is fixed. | Product Decisions | Onboarding | Derive and test the exact first-contact response behavior. |
| PD-007 | Initial choices are BOT Private and BOT Grup. | Product Decisions | Onboarding | Define selection, routing, and follow-up behavior for each path. |
| PD-008 | Do not assume central permanent retention of all conversation history. | Product Decisions | Product Decisions, Architecture Overview | Define persistent data, transient context, operational logs, retention, and deletion. |
| PD-009 | BOT Private is for personal use by the USER who configures it. | Product Decisions | BOT Private Specification, Product Glossary | Define initial feature, access channel, routing, feature lifecycle, and personal context behavior. |

## Requirement-to-test traceability

No approved FR, NFR, DATA, SEC, or INT requirements have been registered yet.

When requirements are approved, add one row per requirement:

| Requirement ID | Source decision(s) | Canonical specification | Acceptance test ID(s) | Implementation reference | Status |
|---|---|---|---|---|---|
| TBD | TBD | TBD | TBD | TBD | DRAFT |

## Consistency review

Before approving a specification or implementation change, check:

- Does it preserve all related approved PD decisions?
- Does it use glossary terms consistently?
- Does every new requirement have a source and stable ID?
- Are alternate and failure paths covered?
- Are data and security implications documented?
- Are external API claims verified against current primary documentation?
- Are acceptance criteria linked to requirements?
- Are all affected documents updated together?
