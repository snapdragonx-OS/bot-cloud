# Requirements Register

**Status:** DRAFT — initial register  
**Last updated:** 2026-12-25

This file is the central index of requirements. Detailed requirements may later be grouped into separate files by domain, but each ID must appear here with a link to its canonical specification.

## Business requirements

No BR items have been approved yet.

## Functional requirements

No FR items have been approved as atomic, testable requirements yet. Approved product decisions PD-006, PD-007, and PD-012 through PD-020 (including automatic USER enrollment, OWNER routing, Baileys JID/LID identity, linked-device transport, locale-first onboarding, tool-oriented AI, and the static website) must be converted into testable foundation/product requirements during requirements consolidation.

## Non-functional requirements

No NFR items have been approved yet.

## Data requirements

No DATA items have been approved yet. The no-message-body/transcript-persistence boundary is approved in PD-008, PD-010, and ADR-012; the field-level metadata inventory, access boundaries, and retention/deletion rules remain open.

## Security requirements

No SEC items have been approved yet.

## Integration requirements

No INT items have been approved yet. Baileys linked-device transport is selected (ADR-018) with exact baseline @whiskeysockets/baileys@7.2.4. Its WhatsApp Business App policy/compliance gate, written-authorization requirement if applicable, pairing, encrypted auth-state, JID/LID mapping, reconnect behavior, idempotency, group capabilities, and runtime compatibility remain to be validated.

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
