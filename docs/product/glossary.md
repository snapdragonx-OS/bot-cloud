# Product Glossary

Use these terms consistently across product, planning, and architecture documents. Add a new term only when its meaning has been clarified.

| Term | Definition | Notes |
|---|---|---|
| Bot Cloud | The WhatsApp-focused platform described by this repository. | Product name. |
| OWNER | The platform owner who controls the master sender integration and approves product decisions. | Product role. |
| USER | A person who uses Bot Cloud and configures virtual bot experiences. | Product role. |
| Master WhatsApp Number | The OWNER-controlled WhatsApp number used as the shared platform sender identity. | Not a separate number for each USER. |
| Shared Sender Identity | The WhatsApp sender identity seen by message recipients when the platform sends outbound messages. | Remains the OWNER's identity. |
| Virtual Bot | A Bot Cloud configuration and runtime experience associated with a USER. | Not an independent WhatsApp account or phone number. |
| BOT Private | A virtual bot mode intended for the personal use of the USER who configures it. | The feature set and detailed interaction flow are still being designed. |
| BOT Grup | The user-facing onboarding option for a group-mode bot experience. | Detailed meaning, behavior, and API feasibility are TBD. |
| Onboarding | The initial interaction that directs a first-time contact to BOT Private or BOT Grup. | Initial prompt and choices are approved; subsequent steps are TBD. |
| Runtime Context | Temporary information used while processing an interaction. | Retention and storage behavior must be specified. |
| Conversation History | A retained record of prior messages. | Not assumed to be centrally persisted by default. |

## Naming rules

- Preserve user-facing labels exactly as approved: **BOT Private** and **BOT Grup**.
- Use **OWNER** and **USER** for the two product roles.
- Use "virtual bot" when referring to a Bot Cloud configuration; do not call it a separate WhatsApp account.
- Do not use "Admin" as a product role.
