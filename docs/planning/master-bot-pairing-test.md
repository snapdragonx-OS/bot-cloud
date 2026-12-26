# Master Bot WhatsApp Pairing Test

This local test harness verifies that the dedicated Master Bot WhatsApp number can establish a Baileys linked-device session. It supports both QR Code and phone-number pairing-code flows.

## Prerequisites

- Windows PowerShell.
- Node.js 26.x and npm 11.x (the repository runtime baseline).
- A real WhatsApp Business number dedicated to the Master Bot.
- The WhatsApp Business app available on the phone that owns that number.
- The repository dependencies installed.

Do not use the OWNER's personal WhatsApp number as the Master Bot number. The two identities are separate by product decision.

## Install dependencies

From the repository root:

```powershell
npm install
```

## Start QR pairing

From the repository root:

```powershell
npm run pair:whatsapp -w @bot-cloud/api -- --mode qr
```

The terminal renders a QR code. On the Master Bot phone, open WhatsApp Business > Linked devices > Link a device, then scan it.

## Start pairing-code flow

Use the international number without a plus sign or spaces:

```powershell
npm run pair:whatsapp -w @bot-cloud/api -- --mode code --phone 6281234567890
```

Replace the example with the real Master Bot number. Enter the displayed code in WhatsApp Business > Linked devices > Link with phone number instead.

## Expected success evidence

The terminal must show:

- `MASTER BOT CONNECTED successfully.`
- The linked WhatsApp identity (JID).
- No repeated reconnect loop.

Keep the process running while testing. Press Ctrl+C to stop it. The local auth state is retained, so the next run should reuse the linked session instead of requesting a new pairing.

## Reset pairing

Only if you intentionally want to unlink/re-pair the test session, stop the process and remove its local auth state:

```powershell
Remove-Item -Recurse -Force .\auth-state\master-bot
```

Then rerun one of the pairing commands.

## Security and test boundaries

- The auth state is stored locally under `auth-state/master-bot`, which is Git-ignored. Treat this directory as a credential: do not upload it, commit it, or send it to anyone.
- This harness uses Baileys' local multi-file auth-state helper for a controlled development test. The existing AES-256-GCM primitive is not wired into this harness. Do not deploy this local auth-state approach to production.
- The harness does not persist message bodies or print inbound message content.
- This test verifies pairing and connection only. It does not yet verify Master Bot message routing, OWNER authorization, or production session recovery.
- Baileys is an unofficial WhatsApp Web integration. Use a number you control and accept that WhatsApp may change compatibility or restrict accounts using unofficial clients.

## Troubleshooting

- If the QR expires, wait for a new QR to be printed or restart the process.
- If the pairing code is rejected, confirm the country code and that the number is entered without a leading plus sign.
- If the session is logged out, remove the local auth-state directory only when you intend to pair again.
- Never paste QR strings, pairing codes, credential files, or auth-state contents into issues or chat.
