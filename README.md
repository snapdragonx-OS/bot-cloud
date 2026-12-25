# Bot Cloud

Bot Cloud is a WhatsApp-focused platform that lets users configure and operate virtual bots through a shared WhatsApp business sender identity controlled by the platform owner.

The platform separates each user's bot configuration and runtime context while using the platform owner's WhatsApp number as the visible sender. It does not create independent WhatsApp accounts or sender identities for each user.

## Project status

**Stage:** Product discovery and foundation documentation  
**Implementation status:** Not started  
**Documentation language:** English

## Product principles

- WhatsApp is the target messaging platform.
- The platform has two product roles: `OWNER` and `USER`. There is no Admin role in the product model.
- Users configure virtual bot experiences; they do not receive a separate WhatsApp sender number or identity.
- The platform owner's WhatsApp sender identity remains normal and unchanged.
- User-specific bot configuration and runtime context must remain isolated.
- Store only operational data required by the platform. Do not retain complete message histories centrally by default without a defined product or technical need.
- Product flows are owner-designed. Undecided behavior must remain explicitly marked as undecided rather than assumed.

## Current onboarding entry point

When a person sends any first message to the platform's master WhatsApp number, the platform responds:

> Hi, mau di mulai dimana ?

The available choices are:

- `BOT Private`
- `BOT Grup`

Only this entry point and these two choices are currently defined. The subsequent steps for both paths are **not yet specified**.

## Important platform boundary

Virtual bot configurations are logical experiences inside Bot Cloud. They are not separate WhatsApp accounts. Messages sent through the shared WhatsApp sender are delivered under the platform owner's WhatsApp business identity.

WhatsApp API capabilities and eligibility—especially group messaging—must be verified against current official Meta documentation before the BOT Grup flow or architecture is committed.

## Documentation map

- [Product Overview](product/overview.md)
- [Product Decisions](product/decisions.md)
- [Onboarding](product/onboarding.md)
- [Architecture Overview](architecture/overview.md)
- [Open Questions](planning/open-questions.md)
- [Decision Log](planning/decision-log.md)

## How decisions are managed

1. Record a proposed behavior as a proposal or open question.
2. Discuss and validate it with the project owner.
3. Mark it **Approved** only after explicit owner approval.
4. Update the relevant specification and decision log together.
5. Do not silently change approved product behavior.

## Scope discipline

This repository is the durable project record. Chat discussions are inputs to documentation, not the sole source of truth. Approved decisions in this repository take precedence over informal discussion, unless the owner explicitly approves a change.
