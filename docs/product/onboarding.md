# Onboarding Specification

**Status:** Partially defined  
**Owner:** OWNER

## 1. Entry condition

Any person who sends any first message to the platform's master WhatsApp number enters the initial onboarding interaction.

## 2. Initial response

The platform responds with the exact message:

> Hi, mau di mulai dimana ?

## 3. Choices

The user is presented with two choices:

1. `BOT Private`
2. `BOT Grup`

## 4. Flow status

Only the entry condition, initial response, and two choices are defined.

The steps after the user chooses either option have not yet been designed. They must be supplied by the OWNER before this specification is expanded.

## 5. Design rule

Do not invent follow-up questions, forms, commands, verification steps, group actions, or bot-creation behavior. Record the OWNER's next decisions first, then update this document.

## 6. Technical validation note

Before finalizing BOT Grup, verify the currently supported WhatsApp API group capabilities, access requirements, limitations, and eligibility using official Meta documentation. Do not infer group support from ordinary WhatsApp app behavior.
