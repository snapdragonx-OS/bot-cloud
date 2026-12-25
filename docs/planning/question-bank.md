# Discovery Question Bank

**Status:** DRAFT — working question catalogue  
**Use:** Ask questions progressively, not as one large questionnaire.  
**Authority:** OWNER provides product answers and approves decisions.

Questions already answered in approved project records must not be asked again unless clarification or a change is required.

## A. Product purpose and value

1. What is the primary problem Bot Cloud is intended to solve?
2. Who is the main intended USER: individuals, creators, businesses, communities, or another group?
3. What should a USER be able to accomplish without owning or connecting a separate WhatsApp number?
4. What exactly should "the USER feels like the bot owner" mean in daily use?
5. What would make Bot Cloud meaningfully different from a normal WhatsApp auto-reply service?
6. What is explicitly not part of the product?

## B. Accounts and ownership

1. Does a USER need a Bot Cloud account before interacting with the WhatsApp number?
2. What is the canonical account identifier?
3. How is a USER verified and linked to a WhatsApp identity?
4. Can one USER create multiple virtual bots?
5. Can a virtual bot be shared with another USER?
6. Can ownership or access be transferred?
7. What account recovery process is expected?
8. Which actions are reserved for OWNER?

## C. Shared WhatsApp entry point

The first-contact response and the two initial choices are already approved. Clarify only the remaining behavior:

1. How should returning users be recognized?
2. What happens when a user sends a message instead of selecting a choice?
3. How does a user cancel, go back, restart, or change a selection?
4. What happens after an incomplete onboarding session or long inactivity?
5. Can the same WhatsApp contact have more than one active Bot Cloud session?
6. How should the platform respond when the sender cannot be matched to a USER account?

## D. BOT Private — meaning and experience

**Recorded answer:** BOT Private is intended for personal use by the USER who configures it (PD-009). The following details remain open.

1. What is the first feature or capability that should be available in BOT Private?
2. What other personal-use features do you expect to provide later?
3. How does the USER access and interact with BOT Private through the shared Master Bot WhatsApp number?
4. Is BOT Private exclusively usable by its configuring USER, with no other person operating that private instance?
5. What should happen if another person sends a message to the platform's Master Bot WhatsApp number?
6. Can one USER create more than one BOT Private instance?
7. Which settings should the USER be able to customize?
8. How should a USER enable, disable, or pause a feature?
9. What should happen when a feature is unavailable or fails?
10. What personal data or context, if any, should BOT Private remember between interactions?

## E. BOT Grup — meaning and experience

1. What does BOT Grup mean in the intended product experience?
2. Must the platform's shared WhatsApp number join an ordinary WhatsApp group?
3. Who creates the group and who adds or authorizes the bot?
4. Who is allowed to configure and control a group bot?
5. Does the bot respond to every group message, mentions, commands, or another trigger?
6. Can one USER operate bots in multiple groups?
7. Can multiple USER accounts control one group bot?
8. What happens when the bot is removed from a group or group permissions change?
9. What should happen if the required WhatsApp API capability is unavailable for this account?
10. Are there alternative group experiences that would still satisfy the product goal?

**Feasibility dependency:** Validate required group behavior against current official Meta documentation and account eligibility before approving a technical design.

## F. Bot behavior and configuration

1. What properties can the USER configure?
2. Is configuration done through WhatsApp, a web dashboard, templates, or a combination?
3. Can the USER supply instructions or prompts?
4. Are predefined templates available?
5. Can bots call external services or APIs?
6. Can the USER define commands, triggers, and automated actions?
7. Can a bot generate or process media, files, or structured data?
8. How are configuration changes previewed, tested, saved, and activated?
9. Can the USER keep multiple versions or restore a prior configuration?
10. Which behavior requires OWNER approval or platform-level restrictions?

## G. Bot lifecycle and usage

1. What are the bot states (for example, draft, active, paused, failed, deleted)?
2. What creates a bot and what makes it active?
3. Can the USER pause or reset a bot?
4. What happens to configuration and associated data when a bot is deleted?
5. Are there usage limits or quotas?
6. What is measured: messages, execution time, model usage, integrations, or another unit?
7. What happens when a limit is reached?
8. Can the platform process several inbound events or task executions concurrently?
9. How are duplicate events or retries handled from the user's perspective?

## H. Data and privacy

1. Which data must persist for account ownership, bot configuration, routing, and operations?
2. Which message content must exist only temporarily during processing?
3. Is any internal conversation-history feature required? **Resolved: No. Bot Cloud does not persist WhatsApp message bodies or transcripts; see PD-008, PD-010, and ADR-012.**
4. What transient input/context does each approved capability need for one execution?
5. Who may access configuration and operational metadata? Message content is not retained internally.
6. What retention periods apply to each data category?
7. What must be deleted when a USER or bot is deleted?
8. Does the USER need data export or deletion controls?
9. What metadata may be retained for billing, abuse prevention, and debugging without retaining message content?

## I. Security and platform safeguards

1. How should the platform prevent one USER from accessing another USER's bots or data?
2. How are account takeover and unauthorized configuration changes prevented?
3. Which OWNER actions need confirmation or an audit record?
4. What abuse patterns must be detected or limited?
5. What rate limits are needed per USER, bot, or sender?
6. How should secrets and external API credentials be stored?
7. What should happen when a provider credential is revoked or compromised?
8. What security events must be logged and for how long?

## J. Dashboard and operational controls

1. Is a web dashboard required for the first release?
2. What must a USER be able to view and manage outside WhatsApp?
3. What operational information does OWNER need?
4. Should the dashboard retain message content, or show only status and diagnostics? **Resolved: Message content is not retained or displayed; only approved status/diagnostic metadata may be shown, subject to access rules.**
5. Which errors should be visible to a USER?
6. What controls are needed for service health, provider status, and bot execution?
7. What actions require explicit confirmation?

## K. Commercial model

1. Is Bot Cloud free, paid, or hybrid?
2. What is the billing unit?
3. Are there plans, quotas, and top-ups?
4. What happens when payment fails or a plan expires?
5. Are there trial accounts or free usage limits?
6. Which usage events must be recorded for billing?
7. Are there refunds, cancellations, or account suspension rules?

## L. Reliability and scale

1. How many USERS and virtual bots should the first release support?
2. What message volume is expected at launch and later?
3. What response latency is acceptable?
4. What availability target is required?
5. What behavior is expected during WhatsApp or AI provider outages?
6. How should retries, queue backlogs, and failed jobs be handled?
7. What recovery point and recovery time are acceptable?

## M. MVP and acceptance

1. Which user journey must work end-to-end for the first release?
2. Which BOT Private and BOT Grup capabilities are essential?
3. What can be explicitly deferred?
4. What observable result proves each feature works?
5. Which security, privacy, and provider validations are release blockers?
6. What would make the OWNER reject the MVP as not ready?

## Current discovery focus

Continue with foundation engineering as defined in the [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md). Product-specific feature discovery, including BOT Private feature selection, is deferred until the Foundation Readiness Gate passes.
