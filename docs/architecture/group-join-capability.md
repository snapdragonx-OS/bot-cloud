# Group Join Capability (Master Bot & OWN BOT)

## 1. Overview
The `JOIN GRUP` capability allows users to instruct either **Master Bot** (`BOT GRUP`) or their own connected **OWN BOT** (`OWN BOT`) to join a WhatsApp group via an invite link, controlled centrally from Master Bot Private Chat.

## 2. Execution Identity Separation
- **BOT GRUP (`master-bot`)**: Uses Master Bot's active `BaileysTransport` session (`this.transport`).
- **OWN BOT (`own-bot`)**: Uses the selected OWN BOT's active `BaileysTransport` session via `OwnedBotRuntimeService` (`getGroupInviteInfoForOwnedBot`, `acceptGroupInviteForOwnedBot`). Master Bot's session is never used for OWN BOT joins, and no duplicate Baileys socket is created.

## 3. Onboarding & Menu Flow
- **BOT GRUP**: Selecting `JOIN GRUP` (`bot-group:join`) prompts for a `https://chat.whatsapp.com/<code>` invite link and joins using Master Bot.
- **OWN BOT**: `JOIN GRUP` (`own-bot:join-group`) is displayed between `STATUS` and `REVOKED` **only** when `existing.status === 'CONNECTED'`. Selecting it prompts for the invite link and joins using that OWN BOT's active session.

## 4. Invite Validation & Baileys Integration
- `extractWhatsAppInviteCode` validates `chat.whatsapp.com` URLs and code format (`/^[A-Za-z0-9_-]{10,48}$/`).
- `GroupJoinService` calls `groupGetInviteInfo(code)` followed by `groupAcceptInvite(code)` (Baileys 7.2.4) and maps actual outcomes: `JOINED`, `PENDING_APPROVAL`, `ALREADY_MEMBER`, `EXPIRED_LINK`, `REVOKED_LINK`, `INVALID_LINK`, `DISCONNECTED`, `UNAUTHORIZED`, `TIMEOUT`, and `FAILED`.

## 5. Request Isolation & Security
- Each join creates an isolated `GroupJoinRequestContext` (`requestId`, `userId`, `botIdentity`, `ownBotId`, `targetSessionId`, `chatId`, `messageId`, `inviteCode`, `receivedAt`, `requestStatus`).
- Per-bot concurrency lock (`activeJoinsByBot`) prevents concurrent joins on the same bot without blocking other bots/users.
- Per-user rate limiting (5 attempts/minute) and 30s caller-facing timeout. A timeout does not cancel the underlying Baileys request: the per-bot lock remains held until the actual provider operation settles, preventing a second join from overlapping it. The timeout timer is cleared whenever the operation or timeout race completes.
- Ownership (`findByIdForUser`) and connection state (`isOwnedBotConnected`) are verified before execution.

## 6. Verification
- Unit and isolation tests in `apps/api/src/whatsapp/group/group-join.service.spec.ts`, including regression coverage that a timed-out provider operation retains the per-bot lock until settlement and that a fast join clears its timeout timer.
- Full test suite (`npm test`) and API build (`npm run build -w @bot-cloud/api`).
