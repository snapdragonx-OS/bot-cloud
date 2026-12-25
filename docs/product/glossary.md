# Product Glossary

Use these terms consistently across product and technical documentation.

| Term | Definition | Notes |
|---|---|---|
| Bot Cloud | The WhatsApp-focused platform described by this repository. | Product name. |
| OWNER | The platform owner who controls the Meta Business Portfolio/WABA and Master Bot integration, approves product decisions, and operates the platform from a separate personal WhatsApp identity. | Product role. |
| USER | A person who uses Bot Cloud through WhatsApp and is initially enrolled by their first valid interaction with the Master Bot. | Product role. |
| Master Bot WhatsApp Number | The dedicated WhatsApp Business number connected to Meta Cloud API and used as the shared sender and WhatsApp entry point for Bot Cloud. | One platform-wide sender; intended to use official Business App + Cloud API Coexistence. |
| OWNER WhatsApp Identity | The OWNER's separate personal WhatsApp account/number used to contact the Master Bot and identify OWNER-authorized requests. | Stored as an application identity record; not the Cloud API sender. |
| WhatsApp Business-Scoped User ID (BSUID) | The Meta-provided business-scoped identifier for a WhatsApp user, supplied in supported webhook identity fields. | Use when provided; phone number may be absent. Preserve exact value and business scope. |
| Shared Sender Identity | The WhatsApp sender identity seen by recipients of outbound Bot Cloud messages. | The Master Bot WhatsApp Number. |
| Virtual Bot | A Bot Cloud configuration and runtime experience associated with a USER. | Not an independent WhatsApp account or phone number. |
| OWNER Path | A dedicated interaction route selected when an inbound sender matches the registered OWNER WhatsApp identity. | Exact commands and behavior remain to be designed. |
| BOT Private | A virtual bot mode intended for the personal use of the USER who configures it. | The feature set and detailed interaction flow are still being designed. |
| BOT Grup | The user-facing onboarding option for a group-mode bot experience. | Detailed meaning, behavior, and API feasibility are TBD; Coexistence limits the Groups API on the Master Bot number. |
| Tool | A platform-registered operation that can be invoked only after schema, identity, permission, and ownership checks. | AI may select tools but does not bypass backend authorization. |

## Naming rules

- Preserve user-facing labels exactly as approved: **BOT Private** and **BOT Grup**.
- Use **OWNER** and **USER** for the two product roles.
- Use **Master Bot WhatsApp Number** for the platform's dedicated Cloud API sender.
- Use **OWNER WhatsApp Identity** for the OWNER's separate personal WhatsApp account.
- Use "virtual bot" when referring to a Bot Cloud configuration; do not call it a separate WhatsApp account.
- Do not use "Admin" as a product role.
