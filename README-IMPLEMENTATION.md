# Foundation bootstrap

This branch starts the approved Bot Cloud foundation only. It does not implement BOT Private, BOT Grup, live WhatsApp pairing, production deployment, billing, or monetization.

## Local setup

1. Install Node.js 26 LTS and npm 11.
2. Copy `.env.example` to `.env` and set two different E.164 numbers for the OWNER and Master Bot.
3. Run `npm install` to resolve workspaces and generate the initial root lockfile.
4. Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`, and `npm run build`.

The root `package-lock.json` must be committed after the first clean install. Once present, use `npm ci` for subsequent clean installs and CI.

## Start locally

- API: `npm run dev:api` — health endpoints are under `/api/health/live` and `/api/health/ready`.
- Worker: `npm run dev:worker` — lifecycle shell only; no BullMQ consumer is registered.
- Website: `npm run dev:website` — informational static website only.

The API and worker fail fast if runtime identity configuration is missing or invalid. Do not use production WhatsApp credentials or auth state in local/test environments.
