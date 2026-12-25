# Open Questions and Planning

This file tracks decisions and investigations still required. It intentionally does not answer questions on behalf of the OWNER.

## Product flow

- [ ] Define the complete BOT Private onboarding flow.
- [ ] Define the complete BOT Grup onboarding flow.
- [ ] Define what a USER can configure in each bot mode.
- [ ] Define bot lifecycle: create, activate, pause, edit, and delete.
- [ ] Define how a USER accesses and manages their bot later.

## WhatsApp integration

- [ ] Select the official WhatsApp API product and account setup.
- [ ] Verify current group messaging support, eligibility, limitations, and requirements from official Meta documentation.
- [ ] Define webhook verification, event handling, retries, and idempotency.
- [ ] Define how a conversation is associated with a virtual bot configuration.

## Data and privacy

- [ ] List the minimum durable data required by the platform.
- [ ] Define transient context handling.
- [ ] Decide whether any optional conversation history feature is needed.
- [ ] Define retention and deletion rules for operational data.
- [ ] Define access controls and isolation tests.

## Operations and commercial model

- [ ] Define dashboard and monitoring needs.
- [ ] Define usage measurement and limits.
- [ ] Define pricing, payment, and billing behavior.
- [ ] Define abuse prevention and platform safeguards.

## Technical design

- [ ] Compare implementation technologies after requirements and provider constraints are understood.
- [ ] Design deployment, secrets, observability, backups, and recovery.
- [ ] Define testing strategy and release process.

## Priority order

1. Complete the product flows.
2. Validate WhatsApp API feasibility—especially group mode.
3. Define routing, isolation, and data requirements.
4. Produce the detailed architecture and data model.
5. Select technologies and begin implementation.
