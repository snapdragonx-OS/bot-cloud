# Product Glossary

Use these terms consistently across product and technical documentation.

| Term | Definition | Notes |
|---|---|---|
| Bot Cloud | The WhatsApp-focused platform described by this repository. | Product name. |
| OWNER | The platform owner who controls the Master Bot WhatsApp Business app on the primary phone, approves product decisions, and operates the platform from a separate personal WhatsApp identity. | Product role. |
| USER | A person who uses Bot Cloud through WhatsApp and is initially enrolled by their first valid interaction with the Master Bot. | Product role. |
| Master Bot WhatsApp Number | The dedicated WhatsApp Business number used as the shared sender and WhatsApp entry point for Bot Cloud. Its Business app is the primary device; Bot Cloud connects as a linked device through Baileys. | One platform-wide sender; see ADR-018. |
| OWNER WhatsApp Identity | The OWNER's separate personal WhatsApp account/number used to contact the Master Bot and identify OWNER-authorized requests. | Stored as an application identity record; not the shared sender. |
| WhatsApp JID / LID | Provider-issued WhatsApp identity forms emitted by Baileys for a user or device. | Preserve exact identifier and type/scope; map validated aliases. Phone number is not the sole identity key. |
| Shared Sender Identity | The WhatsApp sender identity seen by recipients of outbound Bot Cloud messages. | Master Bot number for BOT PRIVATE/BOT GRUP; USER-owned number for OWN BOT. |
| Virtual Bot | A Bot Cloud configuration and runtime experience associated with a USER. | BOT PRIVATE/BOT GRUP are platform-operated experiences; OWN BOT uses a separately connected USER-owned WhatsApp number. |
| OWN BOT | A bot session that uses one WhatsApp number owned and connected by a USER. | One number per USER initially; the USER may disconnect at any time. |
| SHARED GRUP | The platform-managed group capability family made available to OWN BOT. | Enabled in the initial release. |
| SHARED PRIVATE | The platform-managed private capability family planned for OWN BOT. | Modeled in the architecture but disabled initially. |
| OWNER Path | A dedicated interaction route selected when an inbound sender matches the registered OWNER WhatsApp identity. | Exact commands and behavior remain to be designed. |
| BOT Private | A virtual bot mode intended for the personal use of the USER who configures it. | The feature set and detailed interaction flow are still being designed. |
| BOT Grup | The user-facing group-mode bot option. | BOT GRUP uses the platform Master Bot number; OWN BOT may use the SHARED GRUP capability. Detailed behavior and Baileys group capability validation remain TBD. |
| Tool | A platform-registered operation that can be invoked only after schema, identity, permission, and ownership checks. | AI may select tools but does not bypass backend authorization. |

## Naming rules

- Preserve user-facing labels exactly as approved: **BOT PRIVATE**, **BOT GRUP**, and **OWN BOT**.
- Use **OWNER** and **USER** for the two product roles.
- Use **Master Bot WhatsApp Number** for the platform's dedicated shared sender connected through the Baileys linked-device transport.
- Use **OWNER WhatsApp Identity** for the OWNER's separate personal WhatsApp account.
- Use "virtual bot" for platform-side BOT PRIVATE/BOT GRUP configurations. OWN BOT is a separate USER-owned WhatsApp linked-device session.
- Do not use "Admin" as a product role.
