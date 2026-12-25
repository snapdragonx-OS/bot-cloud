# Bot Cloud

Bot Cloud is a WhatsApp-integrated platform for creating and operating user-configured virtual bot setups through the shared WhatsApp Business sender identity controlled by the platform owner. It is **not an AI chatbot product**.

The platform separates each user's bot configuration and runtime context while using the platform owner's WhatsApp number as the visible sender. It does not create independent WhatsApp accounts or sender identities for each user.

## Project status

**Stage:** Product discovery and foundation documentation  
**Implementation status:** Not started  
**Documentation language:** English

## Product principles

- WhatsApp is the target messaging platform.
- The platform has two product roles: OWNER and USER. There is no Admin role in the product model.
- Users configure virtual bot experiences; they do not receive a separate WhatsApp sender number or identity.
- The platform owner's WhatsApp sender identity remains normal and unchanged.
- User-specific bot configuration and runtime context must remain isolated.
- Do not store inbound/outbound WhatsApp message bodies, full webhook payloads, chat transcripts, or persistent conversational memory in Bot Cloud's internal database. Handle message content transiently only when needed; retain only justified platform and operational metadata.
- Product flows are owner-designed. Undecided behavior must remain explicitly marked as undecided rather than assumed.

## Current onboarding entry point

When a person sends any first message to the platform's master WhatsApp number, the platform responds:

> Hi, mau di mulai dimana ?

The available choices are:

- BOT Private
- BOT Grup

Only this entry point and these two choices are currently defined. The subsequent steps for both paths are **not yet specified**.

## Important platform boundary

Virtual bot configurations are platform-side setups, not separate WhatsApp accounts. Messages sent through the shared WhatsApp sender use the platform owner's WhatsApp business identity. Bot Cloud does not create a second archive of inbound or outbound message content; WhatsApp remains the user's messaging surface.

WhatsApp API capabilities and eligibility—especially group messaging—must be verified against current official Meta documentation before the BOT Grup flow or architecture is committed.

## Documentation map

Start with the [Documentation Index](docs/README.md).

- [Documentation Guide](docs/DOCUMENTATION_GUIDE.md)
- [Discovery Roadmap](docs/planning/discovery-roadmap.md)
- [Question Bank](docs/planning/question-bank.md)
- [Product Overview](docs/product/overview.md)
- [Product Decisions](docs/product/decisions.md)
- [Product Glossary](docs/product/glossary.md)
- [Onboarding](docs/product/onboarding.md)
- [Architecture Overview](docs/architecture/overview.md)
- [ADR-012 — WhatsApp-Owned Message Content; No Internal Conversation Archive](docs/architecture/decisions/ADR-012-whatsapp-owned-message-content.md)
- [Open Questions](docs/planning/open-questions.md)
- [Decision Log](docs/planning/decision-log.md)

## How decisions are managed

1. Record a proposed behavior as a proposal or open question.
2. Discuss and validate it with the project owner.
3. Mark it APPROVED only after explicit owner approval.
4. Update the relevant specification and Product Decisions register together.
5. Record the rationale in the chronological Decision Log using the same PD identifier.
6. Do not silently change approved product behavior.

## Scope discipline

This repository is the durable project record. Chat discussions are inputs to documentation, not the sole source of truth. Approved decisions in this repository take precedence over informal discussion, unless the owner explicitly approves a change.
