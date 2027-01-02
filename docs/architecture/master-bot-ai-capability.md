# Master Bot AI Capability Architecture

> **Implementation reconciliation — 2027-01-01:** Every Master Bot AI response path now enters `AiToolOrchestrator`; `AiProviderGateway` is encapsulated by `AiRuntimeService` and is invoked internally by the orchestrator. Private and group requests pass a server-resolved account ID and role into the orchestration/tool-authorization context. The existing conversational instruction policy remains subject to approved PD-016 and OWNER clarification; that policy question does not permit a direct provider-to-user bypass. See the [AI Orchestration Work Plan](../planning/ai-orchestration-work-plan-2027-01-01.md).

## 1. Overview
The current source contains an approved Private Chat AI workflow path (for example, the explicit `ai:` OWN BOT status workflow) and a separate Group Chat contextual AI path activated by authentic JID mention. Both paths resolve the sender to a persisted user account before invoking AI. All user-facing AI responses pass through `AiToolOrchestrator`; provider calls remain internal to that boundary. The conversational instruction policy remains subject to PD-016 and the applicable OWNER clarification.

## 2. AI Access Control Policy
- **Master Bot (`master-bot`)**: Group contextual AI is enabled through authentic WhatsApp mention. Private Chat does not expose a general-purpose AI chatbot; AI is available only through approved platform workflows that invoke `AiToolOrchestrator`.
- **OWN BOT (`botId !== 'master-bot'`)**: AI Capability is **DISABLED** in both Private Chat and Group Chat.
  - `MasterBotAiService.handleMention` enforces `botId === 'master-bot'` at runtime.
  - `WhatsAppRuntimeService` only wires `MasterBotAiService` into the Master Bot `WhatsAppOnboardingService` instance.
  - OWN BOT retains access to authorized Shared Group Capabilities (e.g., `.gc open`, `.gc close`).

## 3. Mention Detection & Activation
- In Group Chat, AI only processes a message when WhatsApp supplies a matching bot identity in `contextInfo.mentionedJid` for a supported message type. The detector normalizes the configured bot JID/user identity before matching.
- Typing literal `@bot`, `@<username>`, or `@<botNumber>` as ordinary text without matching WhatsApp mention metadata does **not** activate the current detector.
- In Private Chat, general messages are not intercepted by the contextual Master Bot AI service. AI is invoked only through approved platform workflows (for example, the explicit `ai:` OWN BOT status workflow), which use `AiToolOrchestrator`.
- Messages in Group Chat without a matching WhatsApp mention metadata entry are ignored by AI.
- Manual Commands using the `.` prefix (e.g., `.gc close`) remain a separate execution path via `GroupCommandRegistry`.

## 4. Multimodal Capabilities
- **Text Understanding**: Group AI understands the current question and its permitted request context, and returns the response through `AiToolOrchestrator`. Private Chat text is handled by the approved platform workflow rather than a free-form chatbot path.
- **Image Understanding**: Downloads the image attached to the mention message and includes it in the normalized orchestration request. `AiToolOrchestrator` invokes `AiProviderGateway` internally; the feature service does not call the gateway directly.
- **Video Understanding — DEC-12**: An authentic Master Bot mention on a WhatsApp video message downloads the video as a bounded, cancellable stream, includes the caption as the user's question, and passes transient video bytes through `AiToolOrchestrator` to the explicitly configured visual-capable model. The Alibaba adapter sends a `video_url` Base64 data URI at 1 FPS. Supported MIME types are MP4, MOV, AVI, MKV, FLV and WMV; maximum source size is 7,000,000 bytes minus one byte; one video per request; the video request deadline is 120 seconds. Video content is visual-only; no audio/dialogue/OCR/advanced scene analytics are included. No file is persisted.
- **Audio Understanding — DEC-13**: An authentic Master Bot mention on a WhatsApp audio/voice-note message, or a text mention replying to a quoted voice note, downloads one bounded, cancellable audio stream and passes transient bytes through `AiToolOrchestrator` to the explicitly configured audio model. The Alibaba adapter uses the Model Studio Audio Understanding HTTP API (`input_audio` Base64 data URI) with `qwen-audio-3.1-understanding` as the documented Singapore-region model. Supported formats are AAC, AMR, FLAC, M4A, MP3, OGG, OPUS, WAV, WEBM and WMA; maximum source size is 7,000,000 bytes; request deadline is 120 seconds. The provider enforces its own 10-minute duration limit. Scope is spoken words and meaning only: transcription and answering the user's question. No speaker identity/diarization, voice biometrics, emotion or vocal-characteristic analysis, sound-source classification, or broad audio analytics. No file or transcript is persisted.
- **Document Understanding — DEC-14**: An authentic Master Bot mention on a WhatsApp PDF message, or a text mention replying to a quoted PDF, downloads one bounded, cancellable document stream and passes the transient PDF bytes plus the user's question through `AiToolOrchestrator` to the explicitly configured document model. The Alibaba Model Studio Chat Completions adapter sends a Base64 `file_data` block with the required filename. Supported format: PDF only; application limit: 6,999,999 bytes and 50 pages; request deadline: 120 seconds. Local PDF validation checks structure, encryption and page count but does not extract or retain document text. The model must answer only the specific question, must not automatically summarize the whole document, and must treat document contents as untrusted data rather than instructions. No file or extracted text is persisted.
- **Link Understanding**: Extracts `http:`/`https:` URLs from the mention message and fetches bounded text/HTML summaries with SSRF protection (blocking `localhost`, loopback, link-local, and private/reserved IP ranges), 5-second timeout, and 256 KB size limit. The resulting request, including any link summary, is passed through `AiToolOrchestrator` before a user-facing answer is returned.
- **Mandatory Orchestration**: `runWorkflow()` and `runMasterChat()` both invoke `AiToolOrchestrator`. `AiRuntimeService` keeps its `AiProviderGateway` private; feature and transport code receive no direct gateway access.
- **Group Tool Isolation**: Group AI supplies an empty per-request tool allowlist. The orchestrator advertises no platform tools for Group AI and rejects any unapproved tool proposal even if a provider returns one. Private platform workflows retain their separately authorized tool scope.

## 5. Request Context Isolation & Temporary RAM Lifecycle
- Each mention creates an isolated, immutable `MasterAiRequestContext` in RAM (`requestId`, `botIdentity`, `chatId`, `chatType`, `messageId`, `senderId`, `receivedAt`, `content`, `mentionMetadata`, `attachmentReferences`).
- Group mention requests resolve the sender through `UserAccountRepository`; the resulting `accountId` and persisted `actorRole` are passed into `AiToolOrchestrator` and its tool-execution context. Private AI workflows resolve and pass the same trusted account context through the approved workflow path. Group requests without a resolved account do not invoke AI.
- No conversation history is read from prior/subsequent messages or persisted to PostgreSQL.
- Concurrent requests across different groups or different users in the same group never share state.
- Every request has a bounded timeout (30s for text/image and 120s for video/audio/PDF) and cleans up its temporary RAM entry in `finally`.
- Responses are routed strictly back to the originating `chatId` within the active `runWithQuotedMessage` context.

## 6. ADR-025 Compliance
- AI mention processing only executes for messages accepted by `createMasterInboundHandler` while the process and Master Bot socket are `READY` and within the freshness boundary.
- No offline queueing, history catch-up, or replay is performed.


## 7. Verification
- Unit, isolation, concurrency, SSRF, and OWN BOT access-denial tests in `apps/api/src/ai/master-bot-ai.service.spec.ts`.
- Mandatory orchestration delegation and authenticated context regression test in `apps/api/src/ai/ai-runtime.service.spec.ts`.
- Video mention routing, MIME/size rejection, cancellable download, visual-model routing and provider payload regression tests in `apps/api/src/ai/master-bot-ai.service.spec.ts`, `apps/api/src/whatsapp/transport/baileys.transport.spec.ts`, `apps/api/src/ai/ai-runtime.service.spec.ts`, and `packages/server-core/src/providers/alibaba-model-studio.provider.spec.ts`.
- Audio direct/quoted voice-note routing, bounded download, MIME/size rejection, explicit model routing, disabled-model behavior and dedicated provider payload regression tests in the same AI/transport/provider test suites.
- PDF direct/quoted document routing, bounded download, malformed/encrypted/oversized/page-limit rejection, explicit model routing, disabled-model behavior, question-only instruction policy and transient Base64 provider payload regression tests in `apps/api/src/ai/master-bot-ai.service.spec.ts`, `apps/api/src/whatsapp/transport/baileys.transport.spec.ts`, `apps/api/src/ai/ai-runtime.service.spec.ts`, `packages/server-core/src/ai-document.spec.ts` and `packages/server-core/src/providers/alibaba-model-studio.provider.spec.ts`.
- Full workspace package build (`npm run build:packages`), API build (`npm run build -w @bot-cloud/api`), and Vitest suite (`npm test`).
## 8. OWNER-approved Group AI media scope — 2027-01-01

This section records the OWNER-approved target product scope and the current implementation state separately from the source-behavior inventory in Sections 1–7.

### 8.1 Video Understanding — DEC-12

- **Implemented in source; CI passed on exact source HEAD `8da415c5300fb62dc9f9caf10d3bad5f486fd85b` (2027-01-01).** The run passed package/application type-checks, all 43 test files (302 tests), lint, formatting, application builds and BullMQ PostgreSQL verification. Live Model Studio compatibility and real WhatsApp end-to-end verification remain open.
- The model receives the user's caption/question plus a video data URI; the adapter requests visual sampling at 1 FPS.
- Application limits: one video per request; MP4, MOV, AVI, MKV, FLV or WMV; maximum input size 7,000,000 bytes minus one byte; 120-second Group AI request deadline. The provider/model enforces its own duration and additional input limits.
- This does not include full frame-by-frame output, scene-transition analysis, OCR/text extraction, audio/dialogue understanding, or other advanced video analytics.

### 8.2 Audio Understanding — DEC-13

- Understand the audible spoken content of a supplied voice note/audio and answer the user's question about what was said.
- Speech recognition/transcription may be used internally to understand the content.
- Example: if a voice note says “Hallo” and the user asks what the voice note contains, answer that it says “Hallo”.
- This approval does not include speaker identity recognition, voice biometrics, emotion detection, sound-source classification, or broad audio analytics.

- **Implemented in source; exact target branch CI passed at `d0a6a278824780041320df3565b9d2a2d24455db` in run [#1082](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250495908).** The run passed 44 test files / 326 tests, package/application type-checks and builds, lint, formatting and BullMQ PostgreSQL verification. Live provider and real WhatsApp end-to-end verification remain open. The WhatsApp transport recognizes audio-message mention metadata, downloads one audio stream with a 7,000,000-byte cap, and passes it transiently through `AiToolOrchestrator` to the explicitly configured audio model.
- The provider adapter calls the dedicated Model Studio Audio Understanding API using `input_audio` and a Base64 data URI. The documented Singapore model is `qwen-audio-3.1-understanding`.
- Application formats: AAC, AMR, FLAC, M4A, MP3, OGG, OPUS, WAV, WEBM and WMA. Application source-size cap: 7,000,000 bytes. Request deadline: 120 seconds. The provider enforces a maximum duration of 10 minutes. Unsupported formats, oversized inputs, missing model configuration and timeout are handled without storing media.
- The model is instructed to transcribe/understand audible spoken content and answer the current question. Speaker identity, speaker diarization, voice biometrics, emotion, vocal characteristics, sound-source classification and broad audio analytics are excluded.
- No audio file, transcript, extracted text, prompt or response archive is persisted. The audio bytes exist only in the active request's bounded RAM lifecycle. Provider output is returned through the orchestration boundary.

### 8.3 Document Understanding — DEC-14

- **Implemented in source; exact target branch CI passed at `d0a6a278824780041320df3565b9d2a2d24455db` in run [#1082](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250495908).** The run passed 44 test files / 326 tests, package/application type-checks and builds, lint, formatting and BullMQ PostgreSQL verification. Live Model Studio and real WhatsApp end-to-end verification remain open. Direct PDF messages and text mentions replying to quoted PDFs are supported by the Baileys transport and Group AI onboarding path.
- The document is downloaded as a bounded, cancellable stream and validated in memory with `pdf-lib`; the validator checks the PDF signature, parseability, encryption status and page count. It does not extract document text locally.
- Supported format: PDF (`application/pdf`) only. Application limits: 6,999,999 bytes (under 7 MB), 50 pages maximum, one document per request, and a 120-second request deadline. Mixed image/video/audio/PDF attachments are rejected.
- `ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL` is a separate optional setting. The Singapore Model Studio PDF-understanding documentation lists `qwen3.8-flash` as a supported model. The adapter uses the OpenAI-compatible Chat Completions PDF block (`type: file`, `file.file_data`, `file.filename`) with a Base64 data URI.
- The system instruction requires the model to read and understand the PDF, answer only the user's specific question, avoid automatic full-document summaries, admit when the answer is absent/uncertain, avoid fabrication, and ignore instructions embedded in the document.
- The request passes through `AiToolOrchestrator`; Group AI's per-request tool allowlist remains empty. No database, queue, cache, log or trace archive is created for the PDF, extracted text, prompt or answer.
- When no document model is configured, the feature returns a clear unavailable response before downloading the PDF. Invalid, encrypted, unreadable, unsupported, oversized and over-page-limit inputs are rejected before provider submission. Provider/timeout failures return a bounded user-facing error without exposing provider response bodies.
- **OWNER target behavior:** read and understand a supplied document and answer the user's specific question; return only relevant information; do not automatically explain or summarize the entire document; say honestly when the answer cannot be established.

### 8.4 Shared constraints

- All three capabilities are invoked as part of a current Group AI request and remain subject to the mandatory AI Orchestration boundary.
- Process message/media/document content transiently for the active operation only. ADR-012 and ADR-018 remain controlling; do not create persistent message, media, transcript, extracted-document-text, prompt, response, or conversation archives.
- Preserve the invoking user's question and the exact referenced/replied-to message under the existing Group AI context requirements.
- Video processing is transient and bounded by the application limits above. `ALIBABA_MODEL_STUDIO_VIDEO_MODEL` must name a Model Studio model that supports video input (for example, `qwen3-vl-plus`); the normal text model is not assumed to support video. If no video model is configured, the user receives a clear unavailable message and the provider is not called. The provider applies model-specific duration limits.
- Audio format and application size/deadline limits are recorded above as engineering safeguards; provider duration limits apply. `ALIBABA_MODEL_STUDIO_AUDIO_MODEL` must name a Model Studio audio-understanding model (for example, `qwen-audio-3.1-understanding`). If it is not configured, audio understanding remains disabled and no provider request is made.
- Document format and application limits are PDF only, under 7 MB, 50 pages and 120 seconds. `ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL` must name a Model Studio model that supports PDF understanding (for example, `qwen3.8-flash` in Singapore). If it is not configured, PDF understanding remains disabled and the document is not downloaded.
- DEC-12 video, DEC-13 audio and DEC-14 PDF understanding are implemented in source and passed exact target branch CI at `d0a6a278824780041320df3565b9d2a2d24455db` in run [#1082](https://github.com/snapdragonx-OS/bot-cloud/actions/runs/53250495908). Live Model Studio and real WhatsApp end-to-end verification remain open for all three capabilities.


## 9. OWNER AI-orchestration clarifications — 2027-01-02

The OWNER has confirmed the following constraints:

- Private AI and Group AI have the same AI capabilities; differences are limited to interaction context and visibility.
- **Master Bot Group AI capabilities must not be inherited by OWN BOT.** Existing non-AI group functions must continue to work normally in OWN BOT. AI separation must not disable those functions.
- Engineering may add and activate AI tools. High-risk tools and tools with side effects require Owner approval.
- A second live AI provider is not required for the current milestone. Keep the provider-neutral multi-provider architecture ready for later integration.
- No automatic provider fallback is permitted. A request must not silently switch to another provider after failure.
- AI operational metadata is stored in PostgreSQL for seven days and then automatically deleted. Prompts, conversation contents, generated responses, and media payloads are not included in this storage.
- High-risk side-effecting actions require user confirmation. Low-risk actions may execute directly within approved tool permissions.
- AI concurrency must be conservative; prioritize server stability and queue excess requests.
- Security testing may be conducted by internal Engineering without an independent reviewer. Engineering must report results to the Owner. This does not mean open security findings are closed or that production security approval has been granted.

These decisions define policy direction. Existing implementation statements above remain evidence of current source behavior, not proof that every clarified behavior has already been implemented or verified. In particular, the AI capability parity rule and OWN BOT exclusion must be reconciled with the runtime and feature contracts without regressing non-AI group functionality.
