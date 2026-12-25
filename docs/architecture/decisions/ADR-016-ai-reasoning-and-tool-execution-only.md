# ADR-016 — AI for Input Reasoning and Tool Execution Only

**Status:** APPROVED  
**Date:** 2026-12-25  
**Version:** 1.0  
**Decision owner:** OWNER  
**Related decisions:** ADR-010 — Alibaba Cloud as the Initial AI Model Provider; ADR-012 — No Internal Conversation Archive  
**Related product decision:** PD-016

## Context

The OWNER clarified that Bot Cloud is not an AI chatbot. AI is used as a reasoning component to understand the current user input and determine or execute the appropriate platform tools.

## Decision

1. **AI responsibility:** Use AI for reasoning about the current user input, interpreting the requested intent, and selecting/operating the relevant authorized tools.
2. **Not a chatbot:** Do not design an open-ended conversational chatbot, virtual conversational personality, or conversation-first product experience.
3. **No persistent memory:** Do not create persistent AI memory, transcript history, or a growing conversation context store. This is consistent with ADR-012.
4. **Tool execution boundary:** AI does not directly execute arbitrary external actions. It may propose structured tool calls through a platform-owned tool registry. The backend validates the tool name and schema, checks the sender's OWNER/USER permissions and resource ownership, applies safety/idempotency controls, and only then invokes the tool.
5. **Least context:** Send the model only the current input and the minimum context/tool descriptions required for that operation. Do not send entire WhatsApp history or unrelated account data.
6. **Provider abstraction retained:** Alibaba Cloud remains the initial AI provider under ADR-010, behind the provider-neutral adapter. Its exact product, model, region, API surface, and SDK remain implementation details to validate.
7. **User-facing responses:** This ADR does not define the wording or format of all user-facing responses. Responses and confirmations must be designed from the approved tool result and product flow; do not turn the AI provider into an unconstrained chat responder by default.
8. **Data handling:** AI input/output must not be persisted as conversation history. Retain only minimum operational metadata needed to record tool invocation outcomes, security, or usage, subject to a documented retention purpose.

## Rationale

- AI performs a bounded reasoning and orchestration role rather than acting as the product itself.
- Tool permissions remain enforced by Bot Cloud, not delegated to the model.
- Limiting context reduces data exposure and avoids an unnecessary conversation-memory subsystem.
- Provider abstraction preserves the selected Alibaba starting point without locking business logic to it.

## Consequences

- The AI/tool interface must be structured, schema-validated, permission-aware, and idempotent where actions can be repeated.
- Foundation work should establish a minimal tool contract/registry and authorization boundary, but must not implement product-specific tools before feature approval.
- The AI provider adapter should be tested with generic reasoning and structured tool-selection fixtures, not a chatbot conversation suite.
- Tool calls that create or modify platform state need defined confirmation and failure behavior in the feature specification before the tool becomes available to USERs.
- The exact model and tool-calling capability must be validated before selecting a specific Alibaba model.

## Validation requirements

1. Demonstrate that the internal AI contract accepts a current input and returns a structured reasoning/tool-selection result.
2. Verify that unknown tools, invalid arguments, unauthorized tool calls, and cross-USER resource access are rejected by the backend.
3. Verify that tool execution is performed only by authorized platform code after validation.
4. Verify that no prompt, model response, transcript, or full message body is persisted in the application database, BullMQ payloads, logs, traces, or error dumps.
5. Verify the chosen Alibaba model supports the required structured output/tool-selection capabilities.
6. Demonstrate that the provider adapter can be replaced by a mock without changing tool authorization or domain logic.

## Official references

- Alibaba Cloud Model Studio compatibility and APIs: https://www.alibabacloud.com/help/en/model-studio/compatibility-of-openai-with-dashscope
- Meta WhatsApp webhooks: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview

## Approval

- **OWNER approval:** The OWNER clarified on 2026-12-25 that AI is only used to reason about user input and operate tools, not to provide a chatbot-style product.
- **Implementation status:** NOT STARTED.
