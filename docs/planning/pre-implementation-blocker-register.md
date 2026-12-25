# Pre-Implementation Blocker Register

**Document ID:** REG-PREIMPL-001  
**Status:** DRAFT — repository audit findings; OWNER review pending  
**Version:** 0.1  
**Last updated:** 2026-12-25  
**Decision authority:** OWNER  
**Related records:** ADR-001 through ADR-016, proposed ADR-017, PD-001 through PD-018, [Foundation Engineering and Readiness Plan](foundation-readiness-plan.md), [Open Questions](open-questions.md), [Requirements Register](../requirements/requirements-register.md)

## 1. Purpose

This register consolidates unresolved decisions, technical validations, and readiness evidence that must be addressed before Bot Cloud progresses into foundation implementation and integration.

It is intentionally broader than a list of choices for the OWNER. Some items require an explicit OWNER decision; others require engineering research, a compatibility spike, account setup, or test evidence. A technical unknown must not automatically be turned into a product decision.

This register does not approve any new product behavior, change existing ADRs, or authorize source-code implementation.

## 2. Current approved boundaries

The following are treated as established inputs to this register:

- Bot Cloud is not an AI chatbot product.
- Bot Cloud must not persist inbound/outbound WhatsApp message bodies, full webhook payloads, conversation transcripts, or persistent conversational memory.
- One dedicated Master Bot WhatsApp Business Number is the platform-wide sender, connected through Meta's official WhatsApp Business Platform Cloud API.
- The OWNER uses a separate personal WhatsApp identity to contact and operate the Master Bot through a dedicated OWNER path.
- The OWNER identity is stored as a validated application identity; it is not hardcoded in source code and is not the Cloud API sender.
- USERs use their own WhatsApp identities, identified through official Meta webhook identity fields (BSUID where present), and are automatically enrolled on first valid interaction. They do not receive independent Bot Cloud sender numbers or WhatsApp accounts.
- Product roles are OWNER and USER only.
- WhatsApp is the product operations channel. The public web presence is an informational static website with no backend, dashboard, login, or private data.
- Foundation work must precede BOT Private, BOT Grup, and other product-feature implementation.
- Automated paid plans, subscriptions, payment gateway, billing, usage charging, and in-platform monetization are outside current implementation scope under PD-018. The OWNER handles any commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish that Bot Cloud is free.
- The approved technical stack is recorded in ADR-001 through ADR-013. Approval of a technology does not mean its integration has already passed validation.

## 3. Gate definitions

The register separates four gates to avoid blocking all engineering on future product decisions.

### Gate G0 — Before the first foundation source-code bootstrap

All G0 blockers must be resolved or explicitly accepted as documented implementation constraints before creating application source code.

### Gate G1 — Before the first real Meta WhatsApp integration test

All G1 blockers must be resolved enough to safely register/use a test number, receive webhooks, identify senders, and send a controlled test response.

### Gate G2 — Before Foundation Readiness Gate acceptance

G2 items require implemented controls, test evidence, operational runbooks, and OWNER acceptance. A decision alone is not evidence of readiness.

### Gate G3 — Before public product launch or feature-specific implementation

G3 items concern legal/commercial readiness or product behavior that is intentionally deferred. They do not block foundation bootstrap unless the scope changes.

## 4. G0 — Must resolve before foundation source-code bootstrap

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G0-01 | Bootstrap authorization | The repository roadmap says no application code starts until the OWNER explicitly authorizes foundation bootstrap. That explicit authorization has not yet been recorded. | A dated approval defining exactly which foundation shells and technical tests may be implemented, and explicitly excluding product features. | OWNER decision |
| G0-02 | Package manager | npm is available in the OWNER's environment, while pnpm is a proposal in the technology evaluation. The selected package manager is not approved. | Select npm Workspaces or pnpm Workspaces; record rationale, version pinning, lockfile policy, and install commands. | OWNER decision |
| G0-03 | Workspace/build orchestration | pnpm + Turborepo is only proposed. It is unclear whether a task orchestrator is needed at the initial repository size. | Approve the workspace layout and whether Turborepo or plain package-manager scripts will orchestrate builds and tests. | OWNER decision + engineering evaluation |
| G0-04 | Repository structure | The proposed apps/packages layout is not yet approved or tested. | Final directory tree, ownership of shared packages, import/dependency direction, and build order. | Engineering proposal; OWNER approval |
| G0-05 | TypeScript and module format | ESM/CommonJS boundaries, module resolution, compiler targets, path aliases, build output, and package export conventions are not fully specified across Next.js, NestJS, and worker packages. | Compatible shared TypeScript configuration and proof that all three app processes build and run on Node.js 26. | Technical validation |
| G0-06 | NestJS HTTP adapter | The technology evaluation lists NodeAdapter as proposed, not approved. The exact NestJS 12.x minor version and adapter package have not been selected or tested. | Select ExpressAdapter, FastifyAdapter, or NodeAdapter after a minimal compatibility/performance spike; pin the compatible NestJS packages. | OWNER decision after technical evaluation |
| G0-07 | Test/lint/format standards | The test runner, assertion/mocking tools, lint configuration, formatter, coverage policy, and minimum CI checks are not selected. | Standard toolchain and repeatable local commands for format, lint, type-check, unit tests, integration tests, and build. | OWNER decision after technical evaluation |
| G0-08 | Process boundaries | Static website, API/webhook, and worker are planned, but deployment/startup contracts, ports, process ownership, shared packages, shutdown behavior, and health endpoints are not defined. | Process responsibility map and start/stop/health contract for the static site build, API/webhook, and worker. | Engineering design |
| G0-09 | Configuration contract | Environment-variable schemas, which service consumes each variable, required/optional settings, local/test/production separation, and startup validation are not finalized. | Typed configuration inventory, safe placeholder example files, per-service variable map, and fail-fast validation rules. | Engineering design |
| G0-10 | OWNER bootstrap and recovery | OWNER-specific routing is now approved (PD-012), but the secure first-time OWNER enrollment method is not selected. An arbitrary first WhatsApp sender must never be able to claim OWNER. | One-time, verifiable bootstrap procedure; proof of control; disablement after enrollment; recovery and identity/number-change path. | OWNER decision + security design |
| G0-11 | USER enrollment baseline | RESOLVED by PD-013: every valid first interaction from a non-OWNER sender automatically provisions the minimum USER account and enters the approved USER onboarding. | Implement and test automatic enrollment once, including duplicate webhook delivery. Remaining account suspension, deletion, and recovery lifecycle is deferred to G3. | RESOLVED — OWNER decision |
| G0-12 | Identity model | RESOLVED at product level by PD-014: use official Meta sender identity fields and BSUID where supplied; phone number is an optional alias and may be absent. The technical data schema and identity lifecycle still need design. | Verify exact webhook fields/version and business scope; define uniqueness, BSUID mapping, optional phone alias, linking/replacement, and audit rules. | Product rule approved; technical design pending |
| G0-13 | Minimum database model | OWNER, USER, WhatsApp identity, Master Bot connection, virtual bot configuration, and operational metadata entities are not yet designed. | Minimal ERD/data dictionary with ownership relationships, uniqueness, constraints, indexes, migration ownership, and tenant-isolation strategy. | Engineering design + OWNER review |
| G0-14 | Data inventory and retention | The no-message-storage rule is approved, but exact allowed metadata fields and retention periods are not. | Field-level data inventory: purpose, source, sensitivity, retention, access boundary, and deletion rule. Include webhook event IDs, provider message IDs, status metadata, security records, and logs where justified. | OWNER decision + privacy/security review |
| G0-15 | Message-processing boundary | OWNER delegated the technical mechanism (C). Proposed ADR-017 recommends synchronous processing initially, transient in-process message content, metadata-only idempotency records, and no message body in BullMQ/PostgreSQL. This proposal is not yet proven. | Execute the ADR-017 technical spike for retry, duplicate, crash, acknowledgement, and outbound ambiguity scenarios. If sync processing fails measured limits, propose a separately reviewed TTL-based ephemeral handoff. | Technical validation; ADR-017 proposal pending acceptance |
| G0-16 | Queue responsibility | BullMQ with PostgreSQL is approved as a technology choice, but it is not established which foundation jobs actually need it. Full WhatsApp message bodies cannot be placed in its persisted jobs. | Explicit job taxonomy: durable metadata-only jobs, direct/synchronous message processing, and any separately approved ephemeral handoff. Confirm that BullMQ's role remains justified. | Technical validation |
| G0-17 | Security baseline | Authentication of Meta webhook events, authorization of OWNER/USER actions, tenant-isolation enforcement, abuse limits, and sensitive-data handling are not yet expressed as testable requirements. | Foundational threat model and approved SEC requirements with negative tests. | Security design + OWNER review |
| G0-18 | Foundation requirements | The Requirements Register contains no approved BR, FR, NFR, DATA, SEC, or INT records. | Atomic, testable foundation requirements with IDs, sources, priorities, acceptance criteria, and links to tests. | OWNER approval |

## 5. G1 — Must resolve before a real WhatsApp integration test

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G1-01 | Master Bot Coexistence onboarding and partner eligibility | RESOLVED as the desired direction by PD-015 / ADR-014, but Meta's current requirements are a major blocker: the onboarding party must already be a Solution Partner or Tech Provider; the business app must be version 2.24.17 or higher; webhook callback must accept/digest webhooks; and Embedded Signup must use session logging. Embedded Signup v2/v3 were deprecated on 2026-10-15; current supported onboarding starts at v4. It is not yet known whether Bot Cloud/OWNER qualifies directly. | Confirm qualification or select an eligible Solution Partner/Tech Provider. Review partner cost, WABA/phone-number access, token ownership, data access, support, and exit/migration implications. Confirm current Embedded Signup version and complete a controlled Coexistence onboarding. Validate 20 mps throughput and one-to-one app/API sync. Groups API is unavailable for WhatsApp Business app numbers. | OWNER action + Meta/partner verification required |
| G1-02 | Number ownership and setup | The actual dedicated number, ability to receive verification calls/SMS, current registration status, country, and any existing WhatsApp registration/migration requirements are unknown. | Provision a suitable number and document its registration/migration state. | OWNER action + Meta validation |
| G1-03 | Meta business assets and partner access | The OWNER-controlled Meta Business Portfolio, WABA, business verification status, administrator access, and any partner relationship needed for Coexistence have not been confirmed. | Confirm ownership/admin control of Meta assets. If an eligible Solution Partner/Tech Provider is required, define the minimum WABA/phone-number permissions and data access it receives, commercial terms, support responsibility, and how the OWNER can revoke or migrate access. | OWNER action + Meta/partner validation |
| G1-04 | Meta app and Embedded Signup configuration | App ownership, app mode, business use case, WhatsApp product setup, current Embedded Signup v4+ configuration, mandatory session logging, subscribed webhook fields, and production access requirements are not documented. | Meta app configuration checklist, session-logging callback, test webhook subscription, and production-access evidence for the selected Cloud API / Coexistence flow. | OWNER action + technical validation |
| G1-05 | Permissions and token lifecycle | Exact API permissions, System User ownership, token type, token expiry/rotation/revocation handling, and least-privilege assignment are not finalized. | Credential lifecycle design, permission inventory, rotation procedure, and revocation test. | Security/technical validation |
| G1-06 | Webhook endpoint | Public HTTPS URL, verification challenge route, signature validation, subscribed fields, API version, request-size limits, and secret ownership are not configured. | Deployed test endpoint, verified callback, signature tests, and configuration record. | Technical implementation |
| G1-07 | Webhook retry and idempotency | Acknowledgement timing, event deduplication key, ordering assumptions, retry behavior, and idempotency-record retention need WhatsApp-specific validation. | Verified event-processing contract and tests for duplicate, delayed, malformed, and out-of-order events. | Technical research + tests |
| G1-08 | Meta sender identifier | RESOLVED at product level by PD-014: use official Meta webhook sender identity, including BSUID where supplied; phone-number fields may be absent and are optional aliases. Exact payload/version behavior still needs fixture validation. | Versioned payload fixtures and tests proving BSUID is mapped within the correct business scope, including payloads with no phone number. | Product rule approved; Meta test pending |
| G1-09 | OWNER first-contact behavior | RESOLVED at routing level by PD-012: a recognized OWNER is routed to a dedicated OWNER path instead of normal USER onboarding. OWNER commands, menu, help, and permissions remain unspecified but are not blockers for technical webhook/identity tests. | Implement and test role-based routing. Design detailed OWNER commands after foundation or before OWNER operational tools are implemented. | Routing decision approved; detailed OWNER path deferred |
| G1-10 | Supported inbound message types | The initial integration test scope is not explicitly limited to text. Media, audio, documents, locations, contacts, interactive responses, unsupported events, and unknown future event types need a safe handling policy. | Define test-scope message types and default handling for unsupported types. Full product media support can remain deferred. | OWNER decision + technical design |
| G1-11 | Outbound delivery and retries | Duplicate-send risk, provider timeout handling, message ID capture, delivery-status processing, and safe retry/reconciliation behavior are not defined. | Outbound state machine and tests proving retries do not create uncontrolled duplicate messages. Store only approved metadata, never message bodies. | Technical design |
| G1-12 | Messaging policy | User opt-in, customer-service window, approved templates for business-initiated messages, opt-out handling, and rate-limit policy must be reflected in the integration contract. | Policy-compliant send rules and tests for allowed/disallowed send scenarios. | Meta research + OWNER approval |
| G1-13 | Test versus production identity | It is not decided whether the first integration uses Meta's test number, a dedicated test business number, or the final Master Bot number. Production credentials must not leak into development. | Separate test and production assets, credentials, callback URLs, and data. | OWNER action + technical design |

## 6. G2 — Must resolve before Foundation Readiness Gate acceptance

| ID | Area | Unresolved item | Required output | Resolution type |
|---|---|---|---|---|
| G2-01 | Neon environments | Development/test/production project or branch structure, database roles, connection limits, pool sizes, and migration permissions are not finalized. | Environment topology and least-privilege connection matrix; repeatable creation/reset process for test environments. | OWNER decision + engineering |
| G2-02 | Backup and recovery | Recommended starting design pending OWNER approval: enable Neon point-in-time/branch restore with a target history window of at least 7 days if the selected plan supports it; also create a daily encrypted database backup to independent object storage with 30-day retention. Perform a monthly restore drill to a separate non-production branch. Proposed initial targets for review: RPO <= 24 hours and RTO <= 4 hours. | Confirm plan/feature availability and cost, choose independent backup storage, approve RPO/RTO targets, document restore and migration recovery, and demonstrate a successful restore. Backups contain only authorized platform data/metadata and never message bodies or transcripts. | Recommendation; OWNER approval + technical test pending |
| G2-03 | Hostless deployment topology | Exact app/worker/site resources, region, instance sizing, scaling, health-check paths, domains, deployment commands, and rollback behavior are not selected. | Deployment diagram, resource sizing, configuration map, and non-production deployment evidence. | OWNER decision after technical evaluation |
| G2-04 | CI and deployment authority | Recommendation pending OWNER approval: use GitHub Actions for CI on pull requests (format, lint, type-check, unit/integration tests, and build); require successful checks before merge to main. Use Hostless for deployment/CD from main and Hostless PR review apps for previews. Avoid duplicate deployment pipelines. | Approve or revise the recommended responsibility split; define branch protection/required checks, release promotion, and rollback rules. | Recommendation; OWNER approval pending |
| G2-05 | Public website scope | RESOLVED by PD-017 / ADR-015: the website is informational only, static, and has no backend, dashboard, account, login, or private data. The NestJS backend remains part of the WhatsApp platform, not the website. | Validate static export and Hostless Sites deployment. Define approved public pages, copy, SEO, contact link, language, and legal content before public release. | Product scope approved; website content and deployment test pending |
| G2-06 | Observability | Logging, metrics, tracing, error reporting, alert provider, access control, retention, and alert recipients are not selected. Message contents and secrets must remain excluded. | Observability design, redaction tests, retention schedule, and alert/runbook evidence. | OWNER decision + technical design |
| G2-07 | Reliability targets | Required availability, webhook latency, response latency, peak inbound volume, concurrency, queue backlog tolerance, and recovery targets are not defined. | Baseline NFR targets and repeatable load/soak tests proportionate to the initial expected workload. | OWNER decision |
| G2-08 | Queue compatibility and capacity | NestJS 12.x integration with BullMQ PostgreSQL backend, direct-connection requirements, listeners, pool limits, retry behavior, graceful shutdown, and capacity are not proven together. | Compatibility spike and benchmarks on non-production Neon; decide whether any unsupported integration needs a revised approach. | Technical validation |
| G2-09 | Alibaba reasoning/tool capability | RESOLVED at product level by PD-016 / ADR-016: AI only reasons about current input and selects/operates authorized tools; it is not a chatbot and has no persistent memory. Exact Alibaba API/model/region and minimum structured tool-selection capability remain open. | Select and test a live Alibaba model/API for the minimum structured reasoning/tool-selection capability required by Bot Cloud; verify region, rate limits, price, data-handling terms, and provider contract compatibility. A mock remains necessary for deterministic tests but does not replace the live integration test. | Product scope approved; live provider validation pending |
| G2-10 | Third-party AI data processing | AI receives only the current input and minimum context needed to reason and select tools. No full WhatsApp history, transcript, or persistent memory is sent. The provider may still process request data under its own terms. | Verify the selected Alibaba service's region, retention, logging, stateful features, and applicable data-processing terms before sending real USER content; use synthetic test input for validation. | Technical/privacy validation + OWNER review |
| G2-11 | Secrets governance | Hostless Secrets is selected, but per-environment separation, which app receives which secret, who may view/edit them, rotation cadence, and incident response are not documented. | Secret ownership matrix, least-privilege injection, rotation and compromise runbook. | Security design |
| G2-12 | Cost guardrails | Expected monthly cost ceilings and alerts across Hostless, Neon, Meta messaging, and Alibaba are not established. | Initial operating budget, usage assumptions, alert thresholds, and scale-up approval process. | OWNER decision |
| G2-13 | Test coverage | Unit, integration, contract, webhook fixture, end-to-end, negative security, load, and recovery test coverage/exit criteria are not specified quantitatively. | Test strategy, minimum required suites, coverage policy where useful, and CI evidence. | Technical proposal + OWNER approval |
| G2-14 | Data deletion and audit metadata | Account/identity deletion, operational metadata deletion, security event retention, and audit-record access are not specified. | Lifecycle and retention matrix for all persisted platform data; tests for deletion and legal/operational exceptions. | OWNER decision + privacy/security review |
| G2-15 | Production support | Alert ownership, incident severity, escalation, provider outage response, status communication, and manual recovery responsibilities are not documented. | Basic operations runbook and OWNER escalation flow. | OWNER decision |

## 7. G3 — Deliberately deferred until after foundation or before public launch

These topics should not block the initial foundation bootstrap unless the OWNER explicitly moves them into scope.

| ID | Area | Deferred question | When required |
|---|---|---|---|
| G3-01 | BOT Private | Feature catalogue, first feature, configuration, commands, interaction flows, and feature-specific acceptance criteria. | Before BOT Private implementation. |
| G3-02 | BOT Grup | Desired group experience, OBA eligibility, Groups API access, group limits, supported message types, and alternatives if unavailable. | Before BOT Grup architecture/implementation. |
| G3-03 | Product onboarding | Complete returning-user flow, invalid input, cancel/back/restart, timeout, account recovery UX, and post-selection behavior. | Before onboarding product implementation. |
| G3-04 | Media and files | Which media types are supported, download/processing rules, temporary file storage, object storage provider, retention, and size limits. | Before any media/file feature is approved. |
| G3-05 | Messaging beyond service replies | Proactive message use cases, templates, opt-in collection, opt-out, localization, and business-initiated campaign constraints. | Before scheduled/proactive messaging features. |
| G3-06 | Automated commercial/payment features | Paid plans, subscriptions, payment gateway, automated billing, quota/usage charging, refunds, invoices, and in-platform monetization are excluded from current implementation scope under PD-018. The OWNER handles commercial discussions, agreements, and payment manually/off-platform, including face-to-face. This does not establish a free product or free tier. | No implementation is required now. Revisit only if the OWNER later approves automated commercial functionality. |
| G3-07 | Legal and public-facing policy | Privacy notice, terms of service, consent language, data-controller/processor responsibilities, and country-specific compliance review. | Before public launch and collection/processing of real user data. |
| G3-08 | Public website content | Public product pages, explanation copy, language strategy, visual design, SEO, legal/footer content, contact details, and Master Bot click-to-chat link. | Before public website release; there is no dashboard or website backend. |
| G3-09 | User support | User-facing support process, complaint handling, number changes, account recovery, and service notices. | Before public release. |

## 8. Additional inconsistencies and design risks to resolve

1. **OWNER versus USER routing:** Resolved at product level. A recognized OWNER enters a dedicated OWNER path; an unknown valid non-OWNER sender is automatically enrolled as USER. Detailed OWNER commands remain open.
2. **Coexistence eligibility and BOT Grup:** OWNER approved using the Master Bot number in WhatsApp Business mobile app + Cloud API Coexistence. Meta's current onboarding requires a Solution Partner/Tech Provider, Business App v2.24.17+, a functioning webhook callback, and Embedded Signup session logging (v4+). Meta documents Groups API as unavailable for WhatsApp Business app phone numbers. BOT Grup therefore needs a different future design if Groups API is required.
3. **No message storage versus asynchronous jobs:** BullMQ's PostgreSQL backend persists job data. A message-processing design cannot rely on a durable job containing the message body. This needs a tested architecture, not just a logging convention.
4. **Website versus platform backend:** The public website has no backend. The NestJS backend remains necessary for WhatsApp webhooks, identity, routing, reasoning, tools, and message delivery.
5. **AI use boundary:** AI is limited to reasoning about current input and selecting/operating tools. Do not build chat-first behavior, persistent context, or product-specific tools before their feature specifications are approved.
6. **Operational metadata versus privacy:** Event IDs, delivery metadata, sender identity, security logs, and diagnostics may be retained only for defined purposes and periods. "No message archive" does not mean unlimited metadata retention.
7. **Queue approval versus workload evidence:** BullMQ PostgreSQL is an approved starting decision, but compatibility, throughput, listener capacity, and actual need still require testing.

### Recommendation for H — CI/CD and database recovery (OWNER approval pending)

**CI/CD recommendation**

- Use **GitHub Actions for CI**: run format/lint checks, TypeScript type-check, unit tests, integration/contract tests, and build on every pull request and on pushes to main.
- Require the relevant CI status checks to pass before a pull request can merge into main. Keep deployment out of GitHub Actions initially to avoid a second deployment authority.
- Use **Hostless for CD/deployment**: connect the repository so changes merged/pushed to main trigger deployment; use Hostless pull-request review apps/previews for isolated review. Promote the tested main build to production and use Hostless rollback when a deployment fails.
- Store CI-only test credentials in GitHub Actions secrets only when unavoidable; keep production runtime secrets in Hostless Secrets. CI must never receive production tokens or the real Master Bot credentials.

**Database recovery recommendation**

- Enable Neon point-in-time/branch restore with at least a 7-day history target if the selected plan supports it and the cost is acceptable.
- In addition, schedule a daily encrypted database backup to storage independent from Neon (an S3-compatible provider may be selected later), retaining 30 days. This protects against account/project-level failure and provides an independent copy.
- Perform a monthly restore drill into a separate non-production branch and verify schema migrations and identity/configuration integrity.
- Proposed initial service objectives for OWNER review: **RPO <= 24 hours** and **RTO <= 4 hours**. These are recommendations, not approved service commitments; adjust after a restore test and cost review.
- Exclude message bodies, complete webhook payloads, AI prompts/responses, and conversation history from all backups because they must never be stored in the platform database under ADR-012/ADR-016.

No H recommendation is considered approved until the OWNER explicitly accepts or revises it.

## 9. Recommended execution order

1. Resolve G0-01 through G0-18, giving priority to bootstrap authorization, package/workspace decisions, identity/bootstrap contracts, minimum data model, and transient message-processing design.
2. Start only the approved foundation bootstrap scope after G0 is closed.
3. Resolve G1 with Meta test assets and controlled one-to-one Cloud API + Coexistence integration, including app-originated echo handling and the Groups API restriction.
4. Resolve G2 with non-production deployment, recovery, security, performance, and repeatable test evidence.
5. Obtain explicit OWNER acceptance of the Foundation Readiness Gate.
6. Only then begin deferred product discovery and implementation under separate feature approvals.

This sequence does not require BOT Private or BOT Grup feature decisions before the foundation is built.

## 10. External references for technical verification

- Meta WhatsApp Business Platform overview: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta WhatsApp Business app Coexistence: https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users
- Meta WhatsApp webhooks and BSUID: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview
- Meta Graph API Webhooks getting started: https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- Meta WhatsApp Cloud API collection: https://www.postman.com/meta/whatsapp-business-platform/overview
- NestJS HTTP adapters: https://docs.nestjs.com/techniques/performance
- Hostless overview and deployment capabilities: https://docs.hostless.cloud/overview
- Hostless Git deployment and rollback: https://docs.hostless.cloud/app/deployments
- Hostless pull-request review apps: https://docs.hostless.cloud/app/review-apps
- GitHub Actions workflow triggers: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- GitHub required status checks: https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
- Hostless app runtime contract: https://docs.hostless.cloud/app/overview
- Hostless workers: https://docs.hostless.cloud/app/workers
- Hostless health checks: https://docs.hostless.cloud/app/healthcheck
- Hostless Secrets: https://docs.hostless.cloud/app/secrets
- Neon branching: https://neon.com/docs/introduction/branching
- Neon instant restore: https://neon.com/docs/postgres/backup-restore/branch-restore
- Alibaba Model Studio regions and service deployment scope: https://www.alibabacloud.com/help/en/model-studio/regions/
- Alibaba Model Studio API keys: https://www.alibabacloud.com/help/en/model-studio/get-api-key
- Alibaba Model Studio data retention policy: https://www.alibabacloud.com/help/en/model-studio/data-retention-policy

## 11. Approval and status

- **Audit finding:** The repository has approved high-level technology and product boundaries, but implementation-level contracts and testable foundation requirements are incomplete.
- **Register status:** DRAFT — OWNER review pending.
- **Decision status:** This register does not approve any new product behavior or change ADRs.
- **Code authorization:** NOT GRANTED BY THIS DOCUMENT.
- **Implementation status:** NOT STARTED.
