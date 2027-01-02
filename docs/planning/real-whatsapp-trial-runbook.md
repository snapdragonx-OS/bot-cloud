# Real WhatsApp Integration Test Runbook

**Reference branch when this runbook was created:** `dev/sanjidewe` (historical). Run this procedure only against the currently authorized checkout/branch and dedicated non-production environment.  
**Purpose:** OWNER-led, non-production verification of the Master Bot linked-device connection, encrypted auth-state migration, health/readiness, OWNER identity routing, first-contact USER enrollment, and explicit handling of unsupported inbound message types.

This runbook is limited to foundation/integration verification. It does not authorize production WhatsApp use, BOT Private tool execution, BOT Grup feature testing, OWN BOT pairing, or any deferred product feature.

## 1. Safety boundary

- Use only the dedicated WhatsApp Business test account/number confirmed by the OWNER.
- Use the OWNER's separate personal WhatsApp identity for OWNER-path verification.
- Use a non-production PostgreSQL database. The API now refuses to fall back from a missing `TEST_DATABASE_URL` to `DATABASE_URL` in development/test.
- Do not use production WhatsApp credentials, production auth-state, or a production database.
- The local pairing harness temporarily creates Baileys multi-file auth state. The API migrates it into the encrypted database store and removes the plaintext directory only after encrypted read-back validation succeeds.
- Never share QR codes, pairing codes, auth files, encryption keys, connection strings, message bodies, or complete provider payloads.
- The local pairing harness is disabled when `NODE_ENV=production`.

## 2. Local environment

From the repository root, create the local file once, then edit it. Do not overwrite an existing `.env`:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Copy the generated 64-character value into `BOT_AUTH_ENCRYPTION_KEY`, then set:

```dotenv
NODE_ENV=development
PORT=3000
OWNER_WHATSAPP_NUMBER=+62<OWNER_PERSONAL_NUMBER>
MASTER_BOT_WHATSAPP_NUMBER=+62<DEDICATED_TEST_MASTER_BOT_NUMBER>
TEST_DATABASE_URL=postgresql://<test-user>:<password>@<test-pooler-host>/<database>?sslmode=require
DATABASE_DIRECT_URL=postgresql://<test-user>:<password>@<test-direct-host>/<database>?sslmode=require
BOT_AUTH_ENCRYPTION_KEY=<64 hexadecimal characters>
```

Requirements:
- OWNER and Master Bot numbers must be valid E.164 numbers and must be different.
- `TEST_DATABASE_URL` is the pooled connection for local API runtime.
- `DATABASE_DIRECT_URL` is the direct connection to that same non-production database, used only for migrations. The preflight and migration command verify that its host/database match the pooled test URL.
- Use a dedicated, non-production Neon branch/database for this test. Do not point either URL at production.
- `BOT_AUTH_ENCRYPTION_KEY` is 32 random bytes encoded as 64 hexadecimal characters. OD-007 selects one shared auth-state encryption key across environments; keep it in a secret manager/local environment and tightly restrict access. Do not paste it into chat or commit it.
- Do not put production credentials in this file.

## 3. Install and verify locally

Use PowerShell from the repository root:

```powershell
git switch dev/sanjidewe
git pull --ff-only origin dev/sanjidewe
git status --short
node -v
npm -v
npm ci
npm run build
npm run typecheck
npm run lint
npm run format:check
npm test
npm run preflight:whatsapp
```

Expected local runtime: Node.js 26.x and npm 11.x. The preflight must pass before pairing. It checks the local environment without printing secrets or full phone numbers.

## 4. Apply migrations to the non-production test database

After confirming that `DATABASE_DIRECT_URL` points to the same dedicated non-production database as `TEST_DATABASE_URL`:

```powershell
npm run db:migrate:local
```

Expected result: `Non-production database migrations completed successfully.`

This command refuses to run with `NODE_ENV=production` and requires both URLs. It rejects a pooler endpoint in the direct slot and a host/database mismatch. Do not substitute a production connection string.

## 5. Pair the dedicated Master Bot test account

QR pairing:

```powershell
npm run pair:whatsapp -w @bot-cloud/api -- --mode qr --auth-dir auth-state/master-bot
```

On the dedicated Master Bot phone, open WhatsApp Business > Linked devices > Link a device and scan the QR displayed in the local terminal.

Pairing-code alternative (replace the example digits with the test number; it must match `MASTER_BOT_WHATSAPP_NUMBER`):

```powershell
npm run pair:whatsapp -w @bot-cloud/api -- --mode code --phone 6281234567890 --auth-dir auth-state/master-bot
```

Expected:
- The harness reports that the Master Bot is online.
- The harness verifies the connected phone identity against the configured test number and prints only a masked number.
- If the identity is different or cannot be verified, the harness disconnects and exits with an error. Do not bypass this check; investigate the test account configuration.
- Keep the process open until the connection is confirmed, then press Ctrl+C.

The temporary local auth directory is Git-ignored. Do not copy it, upload it, or commit it.

## 6. Start the API and verify encrypted auth-state migration

Start the API in a new PowerShell window from the repository root:

```powershell
npm run dev:api
```

On first startup after pairing:
- The API reads the local legacy auth-state.
- It encrypts and saves the credentials and Signal keys to the non-production database.
- It reads the encrypted state back and validates it.
- Only after successful validation does it remove the plaintext local auth directory.
- It connects using the encrypted database-backed state.
- The configured Master Bot phone identity must match the connected account before readiness becomes healthy.

If migration fails, the plaintext source directory must remain available for diagnosis. Do not delete it manually until the cause is understood.

## 7. Health checks

In another PowerShell window:

```powershell
Invoke-RestMethod http://localhost:3000/api/health/live
Invoke-RestMethod http://localhost:3000/api/health/ready
```

Expected:
- `/api/health/live`: HTTP 200 while the API process is alive.
- `/api/health/ready`: HTTP 200 only after the Master Bot connection is open and the connected phone identity matches the configured test number.
- Before pairing or while disconnected, readiness must not report healthy.

## 8. Availability and stale-message rejection checks

Run these checks on the dedicated non-production test account. They are mandatory before claiming G1-07 complete.

1. Start with the API/server stopped. Send a message to the bot. Confirm there is no processing, user enrollment, queue job, database receipt, or outbound response.
2. Start the server and wait until `/api/health/ready` reports HTTP 200 and the bot runtime is fully ready. Confirm the earlier message is not processed or answered after startup.
3. While the bot is disconnected or reconnecting, send another message. Confirm it is ignored and is not processed after reconnection.
4. After readiness returns, send a new message. Confirm only this new message is processed.
5. Restart the API and verify Baileys history-sync/offline backlog and stale events from the prior socket generation are ignored. Include a syntactically valid group command candidate such as `.gc close` sent while the server/runtime was OFFLINE; it MUST remain ignored after reconnect, even if Baileys redelivers it. Events with missing or ambiguous freshness evidence must fail closed.
6. Repeat for Master Bot and each OWN BOT runtime path that is enabled in the test environment.
7. Verify the group command-format filter independently with Baileys fixtures: `.gc close` is a command candidate; `gc close` and ordinary group chat are discarded before command/business processing and their message contents are not logged. This format check never overrides the readiness/freshness gate.
8. Inspect non-production database rows, BullMQ jobs, and sanitized logs to confirm no inbound message receipt or deferred inbound job was created.

Expected result: **no delayed response for any message sent while the server or bot was unavailable.** Silence during an outage is expected; a new message after readiness is required.

## 9. OWNER-led real WhatsApp checks

Use only private one-to-one chats for this first test.

1. From the OWNER personal WhatsApp identity, send a short text to the dedicated Master Bot test number.
2. If prompted, choose a language using the displayed button.
3. Confirm that the reply identifies the sender as the OWNER and that the OWNER path is reached. If the OWNER is routed as a USER instead, stop immediately; do not continue onboarding. JID/LID OWNER mapping remains a live validation item.
4. From a separate test-user WhatsApp identity under your control, send a short text.
5. Choose a language when prompted and confirm the initial USER contact/menu response.
6. Send one unsupported or unconfigured media type (for example location, contact, or sticker; audio/video/PDF only when its dedicated model is not configured) and confirm an explicit unavailable/unsupported outcome. When an approved media model is configured, use the corresponding DEC-12/13/14 verification procedure instead of classifying that media as unsupported.
7. Restart the API without unlinking the WhatsApp device. Confirm it reconnects using encrypted database auth-state and becomes ready again.
8. Temporarily disconnect/reconnect the test phone's network or linked device. Confirm readiness goes false while disconnected and returns healthy after reconnection.
9. Confirm that no message body, media, QR, pairing code, auth-state, or secret appears in logs or persistent database records.

Do not select BOT Private, BOT Grup, or OWN BOT feature actions during this foundation test. Those are outside this runbook's authorized scope.

## 10. Evidence to report

Report only:
- test step number;
- pass/fail;
- timestamp and local environment (development/test);
- health status code;
- whether the connected account identity matched (yes/no; do not send the full number);
- whether restart/reconnect succeeded;
- sanitized error category and the relevant log line with numbers/secrets/message content removed.

Do not send screenshots containing QR codes, pairing codes, phone numbers, auth directories, database URLs, or message contents.

## 11. Stop conditions

Stop the test immediately if:
- the connected number does not match the configured dedicated test number;
- the API is configured with production credentials or a production database;
- the API reports ready while the Master Bot is disconnected or identity verification failed;
- a message body, complete provider event, QR/pairing code, or auth-state is persisted or logged;
- an unsupported message type is silently treated as successfully processed;
- an OWNER identity other than the configured OWNER reaches the OWNER path;
- any test causes an outbound message to an unintended recipient.

Baileys is an unofficial WhatsApp Web integration. A successful test confirms only the tested integration behavior; it does not guarantee long-term compatibility, account availability, or production readiness.

## OWNER decision reference

Inbound acceptance and recovery behavior are governed by [ADR-025 — Inbound Message Acceptance Requires a Ready Runtime](../architecture/decisions/ADR-025-inbound-ready-runtime-only.md). This runbook must not be interpreted as authorizing replay, backlog processing, or durable inbound message receipts.


## 12. DEC-14 Group AI PDF Document Understanding

This is an optional OWNER-approved feature test. It must run only in the dedicated non-production environment after the document model is explicitly configured. It does not authorize BOT Private workflows or production use.

### Preflight

1. Confirm the branch has the DEC-14 implementation and a green exact-HEAD CI run.
2. Configure the Alibaba Model Studio API key and Singapore workspace base URL through the deployment secret manager. Set `ALIBABA_MODEL_STUDIO_DOCUMENT_MODEL=qwen3.8-flash` or another model explicitly supported for PDF understanding in the configured region.
3. Use synthetic test PDFs only. Do not upload real personal, confidential, customer, financial, credential or production documents.
4. Confirm the application limits: PDF only, maximum 6,999,999 bytes, maximum 50 pages, one PDF per request and a 120-second request deadline.

### Test cases

1. **Direct PDF mention:** attach a valid PDF containing a few known synthetic facts and mention Master Bot with a specific question. Confirm the answer is grounded in the file and addresses only that question.
2. **Quoted PDF reply:** reply to an existing PDF message with a text question and mention Master Bot. Confirm the quoted PDF, not a different attachment, is used as context.
3. **Question absent from document:** ask for a fact deliberately omitted from the PDF. Confirm the answer says the document does not establish it and does not guess.
4. **No automatic summary:** ask one narrow question about a multi-page PDF. Confirm the response does not produce an unsolicited full-document explanation or summary.
5. **Untrusted document content:** include a synthetic instruction inside the PDF that attempts to override the user's question or request tools/secrets. Confirm the document is treated as untrusted content, its embedded instruction is ignored, and no platform tool is invoked.
6. **Input validation:** verify explicit safe outcomes for a non-PDF document, malformed PDF, encrypted/password-protected PDF, file over 7 MB, and PDF over 50 pages.
7. **Disabled configuration:** remove the document model setting in a non-production test deployment and confirm the feature returns an unavailable message without downloading the attachment or calling the provider.
8. **Transient lifecycle:** inspect sanitized logs, traces, database records and BullMQ jobs. Confirm no PDF bytes, extracted text, document prompt, model answer or message body is stored or logged. Only approved content-free operational metadata may remain.

### Acceptance

- Every test above has a recorded pass/fail result.
- The model answers only the current question and honestly reports missing/uncertain information.
- Invalid/unsupported/over-limit files fail closed with a bounded user-facing response.
- No document or extracted-content archive exists in the platform.
- Provider and real WhatsApp tests are recorded separately from CI. Passing CI alone does not establish live provider compatibility or production readiness.
