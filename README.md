# Bot Cloud

Bot Cloud is a WhatsApp-integrated platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot WhatsApp Business Number connected to Meta's official WhatsApp Business Platform Cloud API. It is **not an AI chatbot product**.

The platform has a two-number model:
- The **Master Bot WhatsApp Business Number** is the single shared sender and WhatsApp entry point for Bot Cloud. It is registered with Meta Cloud API and is controlled through the OWNER's Meta Business Portfolio/WABA.
- The **OWNER WhatsApp Identity** is the OWNER's separate personal WhatsApp number/account used to contact and operate the Master Bot. It is not the platform's outbound sender and is stored as an application identity record rather than hardcoded in source code.

The platform separates each USER's virtual bot configuration and runtime context. It does not create independent WhatsApp accounts or sender numbers for each USER.

## Project status

**Stage:** Product discovery and foundation documentation  
**Implementation status:** Not started  
**Documentation language:** English

## Product principles

- WhatsApp is the target messaging platform.
- The platform has two product roles: OWNER and USER. There is no Admin role in the product model.
- Users configure virtual bot experiences; they do not receive a separate WhatsApp sender number or identity.
- All Bot Cloud outbound messages use the dedicated Master Bot number, not the OWNER's personal WhatsApp number.
- The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot.
- The official Meta WhatsApp Business Platform Cloud API is the approved connection technology. QR-code pairing, WhatsApp Web sessions, and unofficial WhatsApp Web automation are not part of the approved connection model.
- User-specific bot configuration and runtime context must remain isolated.
- Do not store inbound/outbound WhatsApp message bodies, full webhook payloads, chat transcripts, or persistent conversational memory in Bot Cloud's internal database. Handle message content transiently only when needed; retain only justified platform and operational metadata.
- Product flows are owner-designed. Undecided behavior must remain explicitly marked as undecided rather than assumed.

## Current onboarding entry point

When a person sends any first message to the platform's Master Bot WhatsApp number, the platform responds:

> Hi, mau di mulai dimana ?

The available choices are:

- BOT Private
- BOT Grup

Only this entry point and these two choices are currently defined. The subsequent steps for both paths are **not yet specified**.

## Important platform boundary

Virtual bot configurations are platform-side setups, not separate WhatsApp accounts. All outbound messages use the dedicated Master Bot WhatsApp Business identity. The OWNER's separate personal WhatsApp identity is used to contact the Master Bot and authorize OWNER operations; it is not the sender shown to USERs.

The Master Bot number is onboarded through Meta Business/WhatsApp Manager and registered for Cloud API use. This is not QR-code pairing with WhatsApp Web. The OWNER's identity is stored in the application database after a controlled bootstrap; it is not hardcoded in application source code or kept as a permanent phone-number environment variable.

Bot Cloud does not create a second archive of inbound or outbound message content; WhatsApp remains the user's messaging surface. WhatsApp API capabilities and eligibility—especially group messaging—must be verified against current official Meta documentation before the BOT Grup flow or architecture is committed.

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
- [ADR-013 — Separate Master WhatsApp Sender and OWNER Identity](docs/architecture/decisions/ADR-013-separate-master-whatsapp-sender-and-owner-identity.md)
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
