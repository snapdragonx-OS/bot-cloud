# Requirements Register

**Status:** DRAFT — initial register  
**Last updated:** 2026-12-25

This file is the central index of requirements. Detailed requirements may later be grouped into separate files by domain, but each ID must appear here with a link to its canonical specification.

## Business requirements

No BR items have been approved yet.

## Functional requirements

No FR items have been approved as atomic, testable requirements yet. Approved product decisions PD-006, PD-007, and PD-012 through PD-017 (including automatic USER enrollment, OWNER routing, official Meta identity, Coexistence, tool-oriented AI, and the static website) must be converted into testable foundation/product requirements during requirements consolidation.

## Non-functional requirements

No NFR items have been approved yet.

## Data requirements

No DATA items have been approved yet. The no-message-body/transcript-persistence boundary is approved in PD-008, PD-010, and ADR-012; the field-level metadata inventory, access boundaries, and retention/deletion rules remain open.

## Security requirements

No SEC items have been approved yet.

## Integration requirements

No INT items have been approved yet. Meta WhatsApp Business Platform Cloud API and the Coexistence direction are selected (ADR-013 / ADR-014), but account eligibility, onboarding, permissions, webhook behavior, rate limits, and test evidence remain to be validated.

## Requirement record format

For each new requirement, capture:

| Field | Description |
|---|---|
| ID | Stable requirement ID, such as FR-001. |
| Title | Short, specific name. |
| Requirement statement | One clear, testable obligation. |
| Rationale | Why it is required. |
| Source | Related PD, approved specification, or verified external constraint. |
| Owner | OWNER or responsible system component. |
| Priority | Must-have, should-have, or could-have, approved by OWNER. |
| Status | DRAFT, IN REVIEW, APPROVED, BLOCKED, or SUPERSEDED. |
| Acceptance criteria | How compliance will be verified. |
| Canonical specification | The document that defines full behavior. |
