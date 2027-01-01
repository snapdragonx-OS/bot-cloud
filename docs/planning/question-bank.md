> **QUESTION GOVERNANCE — 2027-01-01:** Ask only questions still unresolved in the canonical Product Decisions, OWNER Decision Register, and current backlog. Do not ask the OWNER to re-decide settled policies or to re-authorize implementation already completed. Any historical question whose answer is now recorded in PD/OD/ADR is archival and must not be presented again unless a change is requested.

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

**Resolved:** A person becomes a USER through their first valid interaction with the Master Bot; no separate website signup is required. Sender identity is based on Baileys JID/LID forms with phone number as an optional alias (PD-013 / PD-020).

1. What is the minimum USER account state lifecycle after automatic enrollment (active, blocked, suspended, deleted)?
2. How are identity replacement, phone-number alias changes, and account recovery handled?
3. Can one USER create multiple virtual bots?
4. Can a virtual bot be shared with another USER?
5. Can ownership or access be transferred?
6. Which actions are reserved for OWNER?

## C. Shared WhatsApp entry point

The first-contact response and the two initial choices are already approved. Clarify only the remaining behavior:

1. How should the platform handle a Baileys socket event that lacks a usable JID/LID identity, is malformed, or cannot be safely normalized?
2. What happens when a user sends a free-form message instead of selecting one of the initial choices?
3. How does a user cancel, go back, restart, or change a selection?
4. What happens after an incomplete onboarding session or long inactivity?
5. Can the same WhatsApp identity have more than one active Bot Cloud session?

## D. BOT Private — meaning and experience

**Recorded answer:** BOT Private is intended for personal use by the USER who configures it (PD-009). The following details remain open.

1. What is the first feature or capability that should be available in BOT Private?
2. What other personal-use features do you expect to provide later?
3. How does the USER access and interact with BOT Private through the shared Master Bot WhatsApp number?
4. Is BOT Private exclusively usable by its configuring USER, with no other person operating that private instance?
5. What should happen when an unknown sender interacts with the Master Bot after the automatic USER enrollment has completed?
6. Can one USER create more than one BOT Private instance?
7. Which settings should the USER be able to customize?
8. How should a USER enable, disable, or pause a feature?
9. What should happen when a feature is unavailable or fails?
10. What user-approved application data, if any, may a BOT Private capability save independently of WhatsApp conversation history? Persistent conversation transcripts and conversational memory remain out of scope (PD-010 / ADR-012).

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

**Feasibility dependency:** Validate required group behavior against the pinned Baileys release and the Master Bot WhatsApp Business account before approving a technical design.

## F. Bot behavior and configuration

1. What properties can the USER configure?
2. How should configuration be expressed through WhatsApp: guided choices, structured commands, templates, or AI-interpreted input? The public website is not an operations interface.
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

## J. Public website and platform operations

**Resolved:** The public website is informational/product-only, static, and has no backend, dashboard, login, database, or private account data (PD-017 / ADR-015).

1. Which public pages are needed to explain Bot Cloud accurately?
2. Which product capabilities may be described publicly before BOT Private/BOT Grup specifications are approved?
3. Which languages should the website support at launch?
4. What domain, contact details, legal/footer information, and public links are required?
5. What operational information does OWNER need through the OWNER WhatsApp path?
6. Which operational alerts or technical errors should be reported to OWNER, and through which WhatsApp mechanism?

## K. Commercial model — deferred

**Current decision:** Automated paid plans, subscriptions, payment gateway, billing, usage charging, and in-platform monetization are excluded from the current implementation scope (PD-018). The OWNER handles commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not mean Bot Cloud is free or define a free tier, price, or commercial terms.

The questions below are retained for possible future discovery only. Do not treat them as current foundation blockers or implementation requirements. Reopen this section only after an explicit OWNER-approved scope change.

1. What commercial model should apply if automation is later approved?
2. Would plans, quotas, or usage accounting be required?
3. What payment, refund, cancellation, or account-enforcement behavior would be needed?

## L. Reliability and scale

1. How many USERS and virtual bots should the first release support?
2. What message volume is expected at launch and later?
3. What response latency is acceptable?
4. What availability target is required?
5. What behavior is expected during WhatsApp or AI provider outages?
6. How should retries, queue backlogs, and failed jobs be handled?
7. Do the proposed recovery targets (RPO <= 24 hours and RTO <= 4 hours) meet the OWNER's expectations after validation by restore drills?

## M. MVP and acceptance

1. Which user journey must work end-to-end for the first release?
2. Which BOT Private and BOT Grup capabilities are essential?
3. What can be explicitly deferred?
4. What observable result proves each feature works?
5. Which security, privacy, and provider validations are release blockers?
6. What would make the OWNER reject the MVP as not ready?

## Current discovery focus

Continue with the foundation blocker register, resolve implementation-level decisions, and validate high-risk integrations. Product-specific feature discovery remains deferred until the Foundation Readiness Gate passes.
