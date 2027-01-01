# Documentation Guide

**Project:** Bot Cloud  
**Documentation language:** English  
**Product decision authority:** OWNER  
**Status:** DRAFT — for OWNER review

## 1. Purpose

This guide keeps product decisions, requirements, user flows, architecture, and implementation records consistent. It prevents important decisions from being lost in chat and prevents unapproved assumptions from becoming product behavior.

## 2. Roles and authority

The product has only two roles:

- **OWNER:** The platform owner and the authority who approves product decisions.
- **USER:** A person who uses Bot Cloud.

There is no Admin role in the product role model. Do not introduce additional product roles unless the OWNER explicitly changes this decision.

The OWNER is the approval authority for product scope and product behavior. Technical recommendations may be researched and proposed, but they are not approved product decisions until the OWNER accepts them.

## 3. Documentation hierarchy

**Current-status rule (2027-01-01):** The Development Implementation Backlog is the authoritative source-implementation status register. Product Decisions and the OWNER Decision Register govern policy approval; ADRs govern architecture decisions; work-package and dated audit documents preserve evidence/history. A dated snapshot must carry its branch/commit and must be marked historical when a newer exact-HEAD reconciliation supersedes its status. Never copy an old “not implemented”, “CI pending”, or “not tested” statement into a current work list without checking the current source and exact-HEAD CI evidence. Distinguish SOURCE IMPLEMENTED from CI CONFIRMED, runtime verification, security approval, deployment, and OWNER acceptance.



Use these records for different purposes:

1. **Detailed specification:** The canonical description of how an approved feature or flow must behave.
2. **Product Decisions:** The current register of approved product-level decisions and stable decision IDs.
3. **Decision Log:** The chronological history, rationale, and consequences of decisions. It references the IDs in Product Decisions.
4. **Open Questions:** Items that have not been decided or require research.
5. **Architecture documents:** Technical designs that implement approved requirements and account for verified external constraints.
6. **Question Bank and Roadmap:** Discovery tools; questions are not requirements and roadmap items are not approvals.

If two records conflict, do not choose one silently. Mark the conflict, identify the affected documents, and ask the OWNER to resolve it. Update all affected records together after approval.

## 4. Document status

Use the following document-level statuses consistently:

| Status | Meaning |
|---|---|
| DRAFT | Being written; not approved. |
| IN REVIEW | Ready for OWNER review. |
| PROPOSED | A recommendation, plan, or readiness standard is documented but is still awaiting approval. It does not authorize implementation or change product scope. |
| RECORDED | An observed fact, environment baseline, or evidence snapshot has been captured. It is not a product decision or an approval. |
| APPROVED | Explicitly approved by OWNER. |
| BLOCKED | Cannot be completed until a dependency or question is resolved. |
| SUPERSEDED | Replaced by a newer approved version or decision; retain the prior record for history where appropriate. |

`PROPOSED` and `RECORDED` are document-state labels only. Do not use either to imply that a product decision, requirement, or implementation has been approved. Requirement records use the narrower lifecycle in their register: DRAFT, IN REVIEW, APPROVED, BLOCKED, or SUPERSEDED.

A document's approval status is separate from implementation maturity. A feature can be APPROVED in its specification but not implemented.

For implementation tracking, use separate labels such as NOT STARTED, IN PROGRESS, IMPLEMENTED, and VERIFIED.

## 5. Stable identifiers

Use stable IDs and never reuse a retired ID.

| Prefix | Use |
|---|---|
| PD-### | Product decision |
| BR-### | Business requirement |
| FR-### | Functional requirement |
| NFR-### | Non-functional requirement |
| UC-### | Use case |
| FLOW-### | User or system flow |
| DATA-### | Data requirement or data rule |
| SEC-### | Security requirement |
| INT-### | External integration requirement |
| ADR-### | Architecture decision record |
| TEST-### | Test or acceptance scenario |

IDs must remain consistent across specifications, the decision register, decision log, traceability tables, and tests. Product Decisions is the canonical source for PD IDs. The Decision Log must reference those same PD IDs rather than creating a second ID for the same decision.

## 6. Standard document metadata

Every substantial specification should begin with:

- Title
- Document ID, if applicable
- Status
- Version
- Owner / approval authority
- Created date
- Last updated date
- Related decisions and requirements

Use ISO dates (YYYY-MM-DD). Increase the document version when an approved specification changes.

## 7. Standard writing rules

- Write one requirement or decision per numbered item.
- Use precise, testable language.
- Use **must** for mandatory behavior, **should** for a recommendation, and **may** for an optional capability.
- Mark unknown information as **TBD** and add it to Open Questions.
- Mark assumptions explicitly as **ASSUMPTION — NOT APPROVED**.
- Do not turn examples, suggestions, or research findings into requirements without OWNER approval.
- Avoid duplicating the same rule in multiple documents. Keep one canonical definition and link to it.
- Use the glossary for product terms and preserve the same spelling and capitalization.
- Separate user-visible text from internal identifiers and technical names.
- Record why a decision was made when the rationale affects future design.

### Repository language convention

- Write all repository documentation, specifications, ADRs, planning records, comments intended for maintainers, and README explanations in English.
- Keep non-English text only when it is an intentional user-facing product string for a supported locale. Label that text explicitly with its locale (for example, **ID locale copy**) and keep the surrounding explanation in English.
- For UI copy shown before a locale has been selected, a bilingual string may be used when necessary to make the language selector understandable. Label it as pre-locale UI copy.
- Do not use Indonesian prose in technical explanations, decision rationales, commit documentation, or internal project notes.

## 8. Required structure for a feature specification

Use the Feature Specification template. At minimum, define:

1. Purpose and problem
2. Scope and exclusions
3. Actors and permissions
4. Entry conditions and preconditions
5. Trigger
6. Main flow
7. Alternate and error flows
8. Business rules
9. Inputs, outputs, and data handling
10. Security and privacy
11. Limits and operational behavior
12. Acceptance criteria
13. Dependencies
14. Open questions
15. Related decisions

## 9. Discovery and approval workflow

For each topic:

1. Ask the OWNER the questions for the current discovery stage.
2. Capture the OWNER's answer without changing its meaning.
3. Restate the interpretation in clear, testable language.
4. Identify ambiguity, dependencies, conflicts, and technical assumptions.
5. Research external constraints when current facts matter.
6. Present the proposed specification or decision for OWNER review.
7. Mark it APPROVED only after explicit approval.
8. Update the canonical specification, Product Decisions, Decision Log, Open Questions, and traceability references as needed.
9. Check that terminology, IDs, and related documents remain consistent.

Do not ask every question in the Question Bank at once. Work through one topic or a small related group of questions at a time. Do not make the OWNER repeat a decision already recorded here unless a conflict or change needs confirmation.

## 10. Change control

An approved decision may only be changed after explicit OWNER approval. When it changes:

- create a new decision-log entry referencing the prior PD ID;
- update the current Product Decisions register;
- update affected specifications and requirements;
- update the glossary, diagrams, and tests if affected;
- mark the old record or version SUPERSEDED where appropriate.

Never rewrite history in a way that hides what was previously approved.

## 11. Readiness gate before implementation

Implementation planning may begin only when the relevant MVP scope has:

- approved product goals and boundaries;
- approved user journeys and feature specifications;
- resolved critical feasibility dependencies;
- approved functional and non-functional requirements;
- agreed data, privacy, and security rules;
- documented architecture and technology decisions;
- testable acceptance criteria;
- an explicit MVP inclusion and exclusion list.

A topic may remain out of scope for MVP, but that exclusion must be recorded explicitly.
