# Master Bot AI Capability Architecture

## 1. Overview
Master Bot provides interactive, natural, and humorous AI responses over WhatsApp in both Private Chat and Group Chat while preserving all existing Shared Capabilities and Manual Commands.

## 2. AI Access Control Policy
- **Master Bot (`master-bot`)**: AI Capability is **ENABLED** in both Private Chat and Group Chat.
- **OWN BOT (`botId !== 'master-bot'`)**: AI Capability is **DISABLED** in both Private Chat and Group Chat.
  - `MasterBotAiService.handleMention` enforces `botId === 'master-bot'` at runtime.
  - `WhatsAppRuntimeService` only wires `MasterBotAiService` into the Master Bot `WhatsAppOnboardingService` instance.
  - OWN BOT retains access to authorized Shared Group Capabilities (e.g., `.gc open`, `.gc close`).

## 3. Mention Detection & Activation
- AI only processes messages that explicitly mention Master Bot:
  - WhatsApp JID/LID mention in `contextInfo.mentionedJid` matching Master Bot's normalized identity, or
  - Explicit `@bot` / `@<botNumber>` text mention.
- Messages without a mention are ignored by AI.
- Manual Commands using the `.` prefix (e.g., `.gc close`) remain a separate execution path via `GroupCommandRegistry`.

## 4. Multimodal Capabilities
- **Text Understanding**: Natural, casual, humorous WhatsApp-style interaction that adapts tone for serious or technical topics.
- **Image Understanding**: Downloads the image attached to the mention message and passes it to `AiProviderGateway` (`AlibabaModelStudioProvider` `image_url` data URI).
- **Link Understanding**: Extracts `http:`/`https:` URLs from the mention message and fetches bounded text/HTML summaries with SSRF protection (blocking `localhost`, loopback, link-local, and private/reserved IP ranges), 5-second timeout, and 256 KB size limit.

## 5. Request Context Isolation & Temporary RAM Lifecycle
- Each mention creates an isolated, immutable `MasterAiRequestContext` in RAM (`requestId`, `botIdentity`, `chatId`, `chatType`, `messageId`, `senderId`, `receivedAt`, `content`, `mentionMetadata`, `attachmentReferences`).
- No conversation history is read from prior/subsequent messages or persisted to PostgreSQL.
- Concurrent requests across different groups or different users in the same group never share state.
- Every request has a bounded timeout (30s) and cleans up its temporary RAM entry in `finally`.
- Responses are routed strictly back to the originating `chatId` within the active `runWithQuotedMessage` context.

## 6. ADR-025 Compliance
- AI mention processing only executes for messages accepted by `createMasterInboundHandler` while the process and Master Bot socket are `READY` and within the freshness boundary.
- No offline queueing, history catch-up, or replay is performed.

## 7. Verification
- Unit, isolation, concurrency, SSRF, and OWN BOT access-denial tests in `apps/api/src/ai/master-bot-ai.service.spec.ts`.
- Full workspace package build (`npm run build:packages`), API build (`npm run build -w @bot-cloud/api`), and Vitest suite (`npm test`).
