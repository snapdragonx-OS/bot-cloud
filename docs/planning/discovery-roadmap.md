# Product and Technical Discovery Roadmap

**Status:** DRAFT — working plan for OWNER review  
**Approval authority:** OWNER  
**Purpose:** Define the order of discovery so that specifications are complete and mutually consistent before implementation.

## Working method

We will handle one stage at a time. The OWNER explains the intended product behavior; recommendations and research are kept separate from approved decisions. At the end of each topic, the specification is updated and checked for consistency.

Do not treat completion of a conversation as approval. A stage is complete only when its required outputs are documented and approved.

## Stage 0 — Project foundation

**Status:** Initial foundation documented

Already recorded:
- WhatsApp-focused product.
- One dedicated Master Bot WhatsApp Business Number remains active in the WhatsApp Business app on an OWNER-controlled primary phone; the Bot Cloud runtime connects as a Baileys linked device. The OWNER uses a separate personal WhatsApp identity to contact and operate it.
- The Master Bot WhatsApp Business app remains the primary device; Baileys connects the Bot Cloud runtime as a companion device. The Baileys policy/compliance gate and technical limitations require validation.
- Recognized OWNER senders route to a dedicated OWNER path; first valid interaction from a non-OWNER sender automatically enrolls a USER.
- Sender identity uses Baileys JID/LID forms and validated aliases; phone-number fields are optional and may be unavailable.
- AI is limited to reasoning about current input and selecting/operating authorized tools, not chatbot behavior or persistent memory.
- The public website is an informational static site with no website backend, dashboard, or login.
- Virtual bot configurations belong to individual USER accounts; they are not separate WhatsApp accounts or sender numbers.
- Product roles are OWNER and USER only.
- Initial onboarding prompt and the BOT Private / BOT Grup choices.
- No internal message archive: WhatsApp message bodies and transcripts are not persisted by Bot Cloud; content is handled transiently and only justified operational metadata is retained.
- Online-only inbound acceptance: process only new messages/commands received while the server and relevant runtime are fully ONLINE and READY. Downtime, reconnect-backlog, stale, or unverifiable events are permanently ignored; no inbound queue, receipt, replay, catch-up, or delayed response is allowed (ADR-025).
- Group command format: in group mode, only messages beginning with `.` are command candidates; ordinary chat is discarded early. Prefix validity never overrides the online-only requirement.

**Output:** Project baseline, product overview, approved decision register, initial onboarding specification.

## Stage 0A — Technology foundation selection

**Status:** ADR-001 through ADR-025 record the approved core stack and current product/architecture boundaries. ADR-014 and ADR-017 are superseded historical records. ADR-018 is the active approved decision for the Baileys linked-device transport; ADR-025 is authoritative for online-only inbound acceptance, freshness, and no-replay behavior. ADR-019 selects npm Workspaces and ADR-020 selects npm scripts without Turborepo for initial task orchestration.

The OWNER has approved the primary language, runtime, backend framework, frontend framework, database, ORM, queue, Hostless deployment platform, Alibaba as the initial reasoning provider behind a replaceable adapter, the public static informational website with no backend, the two-number Master Bot sender/OWNER identity model, Baileys linked-device transport with the exact initial baseline @whiskeysockets/baileys@7.2.4, npm Workspaces as the package-manager/workspace baseline, and npm scripts without Turborepo as the initial build/task orchestration approach.

See the [Technology Stack Evaluation](../architecture/technology-stack-evaluation.md) and the individual ADRs.

Remaining technology details are tracked separately; approval of a major technology does not mean package patches, integration settings, deployment topology, or operational readiness have already been validated.

**Output:** Approved core technology choices and corresponding ADRs. This stage is substantially complete; implementation compatibility and integration verification move to Stage 0B.
 
## Stage 0B — Foundation engineering (current priority)

**Sequencing rule:** Complete the platform foundation before starting BOT Private, BOT Grup, or any other product feature implementation. Product feature selection and detailed feature discovery are intentionally deferred; they are not prerequisites for foundation engineering.

Use the [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md) as the work breakdown and proposed exit checklist.

Foundation engineering includes:
- repository/workspace bootstrap and native local development without Docker;
- Next.js static informational website shell, NestJS API/Baileys socket-runtime shell, and BullMQ worker shell (the website itself does not need a backend);
- shared contracts, configuration validation, TypeScript/build/test tooling, and CI;
- Neon development/test isolation, migration workflow, and foundational OWNER/USER identity and tenant-isolation contracts;
- Baileys linked-device integration smoke tests using a controlled test account; verify QR/pairing, encrypted auth-state persistence, JID/LID identity mapping, OWNER routing, automatic USER enrollment, reconnect/recovery, outbound delivery, and message-body non-persistence;
- validate Baileys socket-event processing against ADR-025: READY gating, stale/history-sync/offline-backlog rejection, no replay after reconnect, group `.` prefix filtering, and bounded in-memory duplicate suppression only while READY. Do not introduce inbound receipts, metadata-only inbound idempotency, queueing, or any deferred handoff;
- AI reasoning/tool-selection provider contract, isolated Alibaba adapter, and mock-provider tests; no chatbot or persistent memory;
- BullMQ PostgreSQL backend verification with Neon's direct connection;
- Hostless deployment layout and non-production deployment validation;
- security, operational logging, health checks, recovery, and technical documentation.

Technical smoke tests, mocks, and infrastructure skeletons are allowed. They are not product features and must not be presented as released user capabilities.

**Important boundary:** Platform primitives needed for security and safe operation (OWNER/USER identity, WhatsApp sender mapping, ownership, tenant isolation, and routing contracts) are part of the foundation. Detailed BOT Private / BOT Grup behavior, feature catalogues, and user-facing workflows remain deferred.

No application code is started until the OWNER explicitly authorizes the foundation bootstrap milestone.

**Output:** A working, tested, documented platform base and evidence for each item in the Foundation Readiness Gate.
 
## Stage 0C — Foundation Readiness Gate

**Status:** Not started.

The OWNER reviews the evidence defined in the [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md). Product feature implementation remains blocked until all mandatory foundation criteria pass and the OWNER explicitly accepts the gate.

Passing this gate is not blanket approval for every future feature or unrestricted public production launch. Each capability still requires its own approved specification, requirements, acceptance criteria, and release approval.

**Output:** OWNER-accepted foundation baseline and explicit authorization to begin post-foundation product discovery and feature implementation.

## Stage 1 — Product definition and boundaries (deferred until after Foundation Readiness Gate)

Detailed product-feature discovery begins only after Stage 0C passes. Feature work must not be pulled forward merely to populate the foundation.

Questions:
- What exact problem does Bot Cloud solve?
- Who is the intended USER?
- What does it mean, in practical terms, for a USER to feel like the owner of a virtual bot?
- What is explicitly in scope and out of scope?
- What does a successful first version look like?

**Output:** Product vision, goals, target users, scope and exclusions, success criteria.

## Stage 2 — Accounts, ownership, and access

Questions:
- How does a person become a USER?
- What identifies a USER account?
- How is a WhatsApp identity linked to a Bot Cloud account?
- Can one USER own multiple virtual bots?
- Can a bot have more than one authorized operator?
- What can OWNER see, control, or recover?

**Output:** Account and ownership model, access rules, account lifecycle.

## Stage 3 — Shared entry point and onboarding

The first response and choices are already documented. Design only the parts that remain undefined:
- returning-user behavior;
- selection handling;
- invalid input;
- cancel, back, restart, and timeout behavior;
- recognition and routing after onboarding;
- behavior when a USER already has an active setup.

**Output:** Complete shared onboarding flow and state definitions.

## Stage 4 — BOT Private

**Confirmed concept:** BOT Private is intended for personal use by the USER who configures it (PD-009).

Continue discovery in this order:
1. Identify the first personal-use feature to design.
2. Define the intended user experience for that feature.
3. Clarify how the USER accesses and interacts with BOT Private through the shared sender.
4. Define the feature's inputs, outputs, configuration, and controls.
5. Define success, error, cancel, and recovery behavior.
6. Identify data, privacy, and security implications.
7. Derive testable requirements and acceptance criteria.
8. Expand the remaining personal-use feature catalogue after the first feature is understood.

**Output:** BOT Private feature catalogue, detailed feature specifications, flow diagrams, requirements, and acceptance criteria.

## Stage 5 — BOT Grup and feasibility gate

Before committing to a group design, clarify the desired real-world experience. Verify Baileys group receive/send behavior, participant events, administrative capabilities, and Master Bot account behavior using the pinned release.

**Output:** Feasibility report, BOT Grup specification if feasible, or documented alternatives and constraints.

## Stage 6 — Virtual bot behavior and configuration

Questions:
- What can a USER configure?
- How is behavior defined: guided settings, natural-language instructions, templates, commands, or another mechanism?
- What can the bot do and what must it never do?
- Are integrations or external tools supported?
- How are changes previewed, tested, and published?

**Output:** Bot configuration model, capability list, runtime behavior rules, versioning and publishing rules.

## Stage 7 — Bot lifecycle and usage rules

Define creation, activation, pause, resume, edit, reset, deletion, limits, concurrency, and failure behavior. Decide whether usage limits or quotas are needed and what they measure.

**Output:** Lifecycle specification, usage rules, limits, and user-visible states.

## Stage 8 — Data, privacy, and security

Define the minimum platform and operational metadata, transient message processing, safe observability, retention, deletion, access, and tenant isolation. Bot Cloud must not mirror WhatsApp message history or persist message bodies/transcripts. Distinguish data stored by WhatsApp from metadata handled by Bot Cloud.

**Output:** Data inventory, retention rules, privacy requirements, security requirements, and isolation tests.

## Stage 9 — Public website and platform operations

The public website is already decided as a static informational/product website with no backend, login, dashboard, or private account data (PD-017 / ADR-015). Define its public pages, design, product explanations, supported languages, SEO, legal/contact content, and Master Bot click-to-chat entry. Separately define platform monitoring, diagnostics, alerts, support boundaries, and OWNER operational information delivered through WhatsApp.

**Output:** Public website content/design requirements and platform operational monitoring/support design.

## Stage 10 — Commercial model and safeguards (deferred)

Automated commercial features are outside the current implementation scope under PD-018. Do not design or implement paid plans, subscriptions, payment gateways, billing, usage charging, refunds, or self-service monetization at this stage. The OWNER may handle commercial discussions, agreements, and payment manually/off-platform, including face-to-face with users. This does not mean Bot Cloud is free and does not establish pricing or a free tier.

Revisit this stage only after a separate OWNER-approved scope change. Platform security, abuse prevention, and reliability safeguards remain part of foundation engineering and are not deferred by PD-018.

**Output:** No commercial automation deliverable in the current baseline; future commercial requirements only if separately approved.

## Stage 11 — Functional and non-functional requirements

Consolidate approved behavior into uniquely identified requirements. Cover reliability, performance, scalability, availability, maintainability, observability, accessibility where applicable, and recovery expectations.

**Output:** Functional requirement register, non-functional requirement register, and traceability matrix.

## Stage 12 — Final architecture validation

Validate the selected stack against approved requirements and operational constraints. Complete component boundaries, API contracts, routing, data model, security, deployment, observability, and recovery.

**Output:** Detailed architecture, data model, API contracts, and any remaining ADRs.

## Stage 13 — MVP definition and verification

Choose what must ship in the first version and what is intentionally deferred. Define measurable acceptance criteria, test scenarios, test data, and release blockers.

**Output:** MVP scope, excluded scope, acceptance test plan, and release criteria.

## Stage 14 — Feature implementation readiness review

Check that no critical requirement is unresolved, specifications agree, external constraints are validated, and all selected architecture decisions trace to approved requirements.

**Output:** OWNER-approved implementation baseline. Only after this gate should implementation begin.

## Stage completion checklist

A stage is complete when:
- [ ] Required questions have clear answers or explicit TBD entries.
- [ ] Assumptions are labeled and are not presented as approved behavior.
- [ ] Requirements have stable IDs where appropriate.
- [ ] Related decisions and dependencies are linked.
- [ ] The specification has been checked against existing approved decisions.
- [ ] Acceptance criteria are testable where the stage defines behavior.
- [ ] OWNER has explicitly approved the output.
- [ ] Repository records have been updated.
