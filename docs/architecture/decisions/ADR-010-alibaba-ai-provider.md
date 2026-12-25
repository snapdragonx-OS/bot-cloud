# ADR-010 — Alibaba Cloud as the Initial AI Model Provider

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** [ADR-001 — TypeScript and JavaScript](ADR-001-typescript-javascript.md), [ADR-002 — NestJS 12.x and Modular Monolith](ADR-002-nestjs-modular-monolith.md), [ADR-003 — Node.js 26 LTS](ADR-003-nodejs-26-lts.md)  
**Related evaluation:** [Technology Stack Evaluation](../technology-stack-evaluation.md)

## Context

The OWNER has defined AI's role narrowly: AI reasons about the current WhatsApp user input, interprets the intended operation, and selects/operates authorized platform tools. Bot Cloud is not a chatbot product and must not implement an open-ended conversational persona or persistent conversation memory. Alibaba is selected as the initial AI model provider; provider-specific implementation must remain outside business logic because the provider may be replaced in the future.

The platform therefore needs a provider-neutral application contract and isolated provider adapters. Provider, model, endpoint, and credential configuration must not be scattered through domain modules or fixed as source-code constants.

Alibaba Cloud Model Studio currently documents OpenAI-compatible APIs for Qwen and selected third-party model families. This is a potential integration route for the initial provider, but this ADR does not select Model Studio, a particular API protocol, region, endpoint, model, or SDK.

## Constraints

- **Initial provider:** Alibaba Cloud is the initial AI model provider.
- **Replaceability:** Alibaba is not a permanent platform lock-in decision. Bot Cloud must retain the ability to integrate another provider later.
- **No provider hardcoding:** Domain and business logic must not directly depend on Alibaba-specific SDK types, endpoint URLs, model identifiers, or response structures.
- **Adapter boundary:** Provider-specific API calls and response translation belong behind internal provider adapters and normalized application contracts.
- **Externalized configuration:** Provider ID, model ID, endpoint/base URL, and generation options must be supplied through runtime configuration, not source-code constants. Store deployed Alibaba credentials in Hostless environment variables or built-in Secrets; do not commit secrets to Git.
- **Capability handling:** The application must not assume every provider supports identical features. Validate the specific structured reasoning, output validation, and tool/function selection capabilities required by Bot Cloud. Streaming and multimodal generation are not foundation requirements unless an approved capability later needs them.
- **Unselected details:** Exact Alibaba product/API surface, model choices, region, API key strategy, pricing, rate limits, routing, and failover remain open.

## Options considered

| Option | Benefits | Costs / risks | Requirement fit |
|---|---|---|---|
| Alibaba Cloud as the initial provider behind an internal adapter | Matches the OWNER's selected starting provider while preserving future vendor flexibility. | Requires a provider interface, adapter implementation, configuration model, and capability validation. | Selected. |
| Hardcode Alibaba SDK and model calls throughout business logic | Fast initial prototype. | Creates provider lock-in and makes replacement invasive. | Rejected. |
| Adopt several providers before an initial provider is validated | Could provide more choice and redundancy early. | Adds implementation, configuration, testing, and operational complexity before a real need is established. | Not selected for the initial integration. |

## Decision

1. **Initial AI model provider:** Adopt **Alibaba Cloud** as the initial provider for Bot Cloud model inference.
2. **Provider abstraction is mandatory:** Add an internal AI provider interface and vendor-specific adapters. Bot runtime and feature modules must call the internal interface, not Alibaba SDKs or endpoints directly.
3. **No hardcoded vendor/model:** Do not hardcode Alibaba as the only available provider, and do not hardcode model IDs, base URLs, API keys, or provider-specific request settings in business logic.
4. **Externalize configuration:** Resolve provider selection, model identifier, endpoint, and generation settings from configurable runtime/platform configuration. Store deployed provider credentials in Hostless environment variables or built-in Secrets. A separate third-party secrets manager is not required initially.
5. **Normalize outputs and errors:** Translate provider responses, streaming events, usage metadata, and errors to platform-owned contracts before they reach domain logic.
6. **Declare capabilities:** Each adapter must expose or validate the capabilities required by a feature. The application must handle unsupported capabilities explicitly rather than silently assuming provider parity.
7. **Future provider changes:** A future provider change may require adding or updating an adapter and validating its capabilities, but it must not require rewriting the Bot Cloud domain/business logic.
8. **Do not over-select Alibaba implementation details:** Alibaba Cloud Model Studio / DashScope, a particular protocol, SDK, region, endpoint, and model remain candidates for a later integration decision. No specific Alibaba model is approved by this ADR.

## Rationale

- Alibaba matches the OWNER's chosen initial AI provider.
- Provider adapters and normalized contracts prevent vendor-specific details from spreading across the application.
- Externalized provider/model configuration reduces the cost and risk of changing providers.
- Capability declarations make provider differences explicit, especially for tool calling, structured output, streaming, and multimodal features.
- A provider-neutral boundary allows a future second provider or migration without committing to it prematurely.

## Consequences

- Alibaba Cloud is the initial provider, but not a permanent exclusive provider.
- The codebase must contain an internal provider contract and adapter boundary before AI calls are used by product features.
- Provider selection and model configuration must remain external to business-logic constants. Deployed API credentials are injected through Hostless environment variables / Secrets, not source code.
- Adding another vendor requires an adapter, compatibility tests, capability mapping, and configuration; provider switching is not assumed to be a universal one-line URL change.
- The use of Vercel AI SDK Core or another integration library remains a separate technology decision.
- Exact model, endpoint, region, commercial plan, quota handling, routing, fallback, and model evaluation remain open.
- This ADR does not approve agent orchestration framework, model prompts, or feature-specific AI behavior.

## Validation plan

Before production:
1. Select and validate the Alibaba Cloud product/API surface and region for Bot Cloud.
2. Compare API protocol and SDK options, including the documented OpenAI-compatible Model Studio API if suitable.
3. Test authentication, endpoint configuration, model selection, request/response normalization, structured reasoning/tool selection, token/usage accounting, rate limits, retries, and error handling for the chosen model. Do not build a chatbot conversation suite or persistent conversation-memory behavior.
4. Confirm the model's actual supported capabilities and limits rather than relying on vendor-wide assumptions.
5. Verify provider credentials are injected through Hostless environment variables / Secrets and that no secret, endpoint, or model ID is embedded as a business-logic constant.
6. Add a mock provider adapter and contract tests to verify that Bot Cloud runtime logic is provider-neutral.
7. Demonstrate replacing the Alibaba adapter with a second test adapter without changing Bot Cloud domain/business logic.

## Official references

- Alibaba Cloud Model Studio OpenAI-compatible API: https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope
- Alibaba Cloud Model Studio Base URL overview: https://www.alibabacloud.com/help/en/model-studio/base-url
- Alibaba Cloud Model Studio SDK installation: https://www.alibabacloud.com/help/en/model-studio/install-sdk
- Hostless environment variables and secrets: https://docs.hostless.cloud/app/envvars
- Hostless shared Secrets and references: https://docs.hostless.cloud/app/secrets

## Approval

- **OWNER approval:** Alibaba Cloud selected as the initial AI model provider, with a mandatory provider abstraction and no hardcoded vendor/model dependency, as stated by the OWNER on 2026-12-25.
- **Implementation status:** NOT STARTED.
