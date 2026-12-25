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
- One shared sender identity controlled by OWNER.
- Virtual bot configurations belong to individual USER accounts; they are not separate WhatsApp accounts or sender numbers.
- Product roles are OWNER and USER only.
- Initial onboarding prompt and the BOT Private / BOT Grup choices.
- Data minimization principle for centrally stored conversation history.

**Output:** Project baseline, product overview, approved decision register, initial onboarding specification.

## Stage 0A — Technology foundation selection (current priority)

Before detailed feature discovery proceeds, evaluate and approve the core language, runtime, backend framework, frontend framework, database, ORM, queue, AI integration strategy, and WhatsApp API integration approach.

Use [Technology Stack Evaluation](../architecture/technology-stack-evaluation.md) as the working proposal.

Already approved:
- TypeScript-first development with JavaScript supported (ADR-001).
- Node.js 26 LTS runtime line (ADR-003).
- NestJS 12.x backend framework and Modular Monolith architecture (ADR-002).

Important boundaries:
- Approving a framework does not automatically approve a cloud vendor, hosting plan, AI model provider, or database host.
- Choose a modular foundation without prematurely implementing detailed product features.
- Re-check framework compatibility and provider constraints before installing packages.
- The final architecture must still be validated against approved product requirements.
- No application code is to be started until the OWNER approves the next implementation milestone.

**Output:** OWNER-approved core technology decisions and corresponding ADRs; deployment and provider selections may remain open where information is not yet sufficient.

## Stage 1 — Product definition and boundaries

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

Before committing to a group design, clarify the desired real-world experience. Verify official Meta Groups API eligibility and limitations, including Official Business Account requirements and supported group features.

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

Define the minimum persistent data, transient processing context, operational logs, retention, deletion, export, access, and tenant isolation. Distinguish data stored by WhatsApp from data handled by Bot Cloud. The platform cannot directly manage WhatsApp's local device database.

**Output:** Data inventory, retention rules, privacy requirements, security requirements, and isolation tests.

## Stage 9 — Platform interface and operations

Determine whether a web dashboard or other interface is needed and what it should control or display. Define operational monitoring, diagnostics, support boundaries, alerts, and OWNER controls without inventing an Admin role.

**Output:** Interface requirements, operational workflows, monitoring and support design.

## Stage 10 — Commercial model and safeguards

Define plans, pricing, billing, quotas, payments, refunds, abuse prevention, rate limits, and account enforcement only if these are in scope.

**Output:** Commercial requirements and platform safeguards.

## Stage 11 — Functional and non-functional requirements

Consolidate approved behavior into uniquely identified requirements. Cover reliability, performance, scalability, availability, maintainability, observability, accessibility where applicable, and recovery expectations.

**Output:** Functional requirement register, non-functional requirement register, and traceability matrix.

## Stage 12 — Final architecture validation

Validate the selected stack against approved requirements and operational constraints. Complete component boundaries, API contracts, routing, data model, security, deployment, observability, and recovery.

**Output:** Detailed architecture, data model, API contracts, and any remaining ADRs.

## Stage 13 — MVP definition and verification

Choose what must ship in the first version and what is intentionally deferred. Define measurable acceptance criteria, test scenarios, test data, and release blockers.

**Output:** MVP scope, excluded scope, acceptance test plan, and release criteria.

## Stage 14 — Implementation readiness review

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
