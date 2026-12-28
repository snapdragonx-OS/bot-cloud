# Real WhatsApp Trial Runbook

**Branch:** `dev/sanjidewe`  
**Purpose:** Controlled non-production trial of the Master Bot, local BOT Private tools, OWN BOT lifecycle, and initial SHARED GRUP administration.

This runbook is for a dedicated testing WhatsApp number and a non-production database only. Do not use production Master Bot credentials, production auth-state, or a production database for this trial.

## 1. Required environment

Create a local `.env` from `.env.example` and provide values through the local environment only:

```text
NODE_ENV=development
OWNER_WHATSAPP_NUMBER=<OWNER personal WhatsApp number in E.164>
MASTER_BOT_WHATSAPP_NUMBER=<dedicated testing Master Bot number in E.164>
TEST_DATABASE_URL=<non-production PostgreSQL/Neon pooled URL>
BOT_AUTH_ENCRYPTION_KEY=<32 random bytes encoded as 64 hexadecimal characters>
```

The API prioritizes `TEST_DATABASE_URL` whenever `NODE_ENV` is not `production`. Production runtime uses `DATABASE_URL` and does not fall back to the test URL.

`BOT_AUTH_ENCRYPTION_KEY` must remain stable for the environment. Changing it without a planned key migration makes existing encrypted OWN BOT auth-state unreadable.

## 2. Preflight checks

Run from the repository root:

```powershell
git branch --show-current
git status --short
npm ci
npm run typecheck
npm run lint
npm test
```

Expected branch: `dev/sanjidewe`. The test database must already contain the approved schema for the current branch. Do not point the trial at production and do not run an unapproved migration against any production database.

## 3. Master Bot pairing

Pair the dedicated testing Master Bot account as a linked device. The pairing harness stores local auth-state under `auth-state/master-bot` unless another directory is explicitly supplied.

QR pairing:

```powershell
npm run pair:whatsapp -w @bot-cloud/api -- --mode qr --auth-dir auth-state/master-bot
```

Pairing-code mode:

```powershell
npm run pair:whatsapp -w @bot-cloud/api -- --mode code --phone <testing-master-bot-number-with-country-code> --auth-dir auth-state/master-bot
```

The local pairing harness must report `Master Bot is ONLINE` before starting the API runtime. Keep the auth-state directory private and never commit it.

During the API trial, a non-auth Master Bot disconnect is retried automatically after a short delay. A logout or bad-session auth failure stops automatic retry and requires pairing the testing account again.

## 4. API trial

Start the API after the dedicated Master Bot session and non-production database are ready:

```powershell
npm run dev:api
```

Initial verification should use the OWNER personal WhatsApp identity and the dedicated testing Master Bot number. Verify that the configured OWNER number and Master Bot number are different.

## 5. Approved trial behaviors

### BOT Private

The trial menu exposes local tools only:

- Image Enhancer
- Image Upscaler
- Image Compressor
- Image to Sticker
- Image to PDF
- Image Collage Maker

The following Alibaba-dependent tools remain hidden and disabled for this trial:

- AI Background Remover
- Image Cartoonizer
- Image Colorizer
- AI Image Generator

BOT Private is restricted to private chat. A BOT Private selection from a group is not started.

### SHARED GRUP

Only commands with the dot prefix are accepted inside a group:

```text
.gc close
.gc open
```

Semantics:

- `.gc close`: changes the group to admin-only messaging.
- `.gc open`: allows all group members to send messages.
- `gc close`, ordinary text, and unknown group commands are ignored.
- The requesting participant must be a verified group admin.
- The Bot Cloud account must also be a WhatsApp group admin; otherwise the operation fails closed.

Test with a non-production group first. Confirm the group setting in WhatsApp after each command.

### OWN BOT

The OWN BOT menu currently provides:

- Status
- QR pairing
- Pairing code
- Cancel pairing
- Disconnect
- Recovery

Recovery uses saved encrypted credentials and does not create a new pairing silently. If no saved paired credentials exist, pairing must be started explicitly.

## 6. Trial evidence to record

Record only operational metadata and outcomes, not message bodies or auth material:

- pairing method and timestamp;
- connection open/close outcome;
- bot/session identifier;
- group JID and operation outcome;
- whether the bot was an admin;
- reconnect or recovery result;
- any error category and remediation.

Do not record WhatsApp message bodies, QR contents, pairing codes, complete provider payloads, or decrypted auth-state.

## 7. Stop conditions

Stop the trial immediately if any of the following occurs:

- the runtime connects to a production database or production WhatsApp session;
- an auth-state or pairing code appears in logs or source control;
- a non-admin can change group messaging mode;
- a group command without the `.` prefix changes state;
- BOT Private sends a response to the wrong chat;
- message content is written to durable storage or logs;
- a session crosses from one user/bot ID to another.

This runbook does not authorize production rollout, automated billing, SHARED_PRIVATE, or Alibaba AI tool activation.
