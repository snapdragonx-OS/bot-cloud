# Onboarding Specification

**Document ID:** FLOW-001  
**Status:** IN REVIEW — partially specified  
**Version:** 0.1  
**Owner / approval authority:** OWNER  
**Related decisions:** PD-006, PD-007  
**Last updated:** 2026-12-25

## 1. Entry condition

Any person who sends any first message to the platform's master WhatsApp number enters the initial onboarding interaction.

## 2. Initial response

The platform responds with the exact message:

> Hi, mau di mulai dimana ?

## 3. Choices

The user is presented with two choices:

1. **BOT Private**
2. **BOT Grup**

## 4. Flow status

Only the entry condition, initial response, and two choices are defined and approved through PD-006 and PD-007.

The steps after the user chooses either option have not yet been designed. They must be supplied by the OWNER before this specification is expanded.

## 5. Design rule

Do not invent follow-up questions, forms, commands, verification steps, group actions, or bot-creation behavior. Record the OWNER's next decisions first, then update this document.

## 6. Technical validation note

Before finalizing BOT Grup, verify the currently supported WhatsApp API group capabilities, access requirements, limitations, and eligibility using official Meta documentation. Do not infer group support from ordinary WhatsApp app behavior.

## 7. Approval and implementation

- **Approved scope:** Entry condition, exact initial response, and two initial choices.
- **Remaining scope:** All steps after either choice is selected.
- **Implementation status:** NOT STARTED
