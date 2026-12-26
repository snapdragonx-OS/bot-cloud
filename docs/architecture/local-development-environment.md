# Local Development Environment Baseline

**Document ID:** ENV-BASELINE-001  
**Status:** RECORDED — observed local environment  
**Owner:** OWNER  
**Last verified:** 2026-12-25

## 1. Environment observed

The OWNER shared the following PowerShell output after installing Node.js:

```powershell
PS C:\Users\Admin> node -v
v26.13.1

PS C:\Users\Admin> npm -v
11.20.0

PS F:\> corepack --version
0.32.0

PS F:\> pnpm -v
# Command not recognized in PowerShell

PS F:\> npx @nestjs/cli@latest --version
12.1.0
```

| Component | Observed version | Status |
|---|---:|---|
| Node.js | 26.13.1 | Installed; matches the approved Node.js 26 LTS runtime line |
| npm | 11.20.0 | Installed with the Node.js environment; selected package manager under ADR-019 |
| Corepack | 0.32.0 | Available; not required for the npm baseline |
| pnpm | Not available in PowerShell | Not selected; npm Workspaces is the approved baseline |
| NestJS CLI | 12.1.0 | Successfully executed via npx; global installation not confirmed |

## 2. Runtime decision

The OWNER approved Node.js 26 LTS as the primary Bot Cloud runtime through [ADR-003](decisions/ADR-003-nodejs-26-lts.md).

The approved decision is the Node.js 26.x LTS release line. The observed local patch version is 26.13.1. Use the latest compatible security-patched 26.x release during new environment setup and routine maintenance; do not treat 26.13.1 as a permanent patch lock.

## 3. NestJS CLI verification

The OWNER successfully ran:

```powershell
npx @nestjs/cli@latest --version
```

The command returned `12.1.0`. This confirms the CLI package can be downloaded and executed through npx. It does not mean the CLI was installed globally, and it does not create a NestJS application.

The observed Node.js v26.13.1 satisfies the documented Node 26 generator requirement for the selected NestJS 12.x line.

Official reference: https://docs.nestjs.com/cli/overview

## 4. Not verified yet

- Whether an older Node.js installation remains on the machine or appears earlier in PATH.
- Whether a Node version manager is installed.
- Whether Git and other native development tools are configured. npm Workspaces is selected under ADR-019; npm scripts are selected for initial task orchestration under ADR-020. Docker is not part of the local development environment under ADR-009.
- Whether the project can build against this environment; no application code exists yet.

## 5. Local development and secret handling

- The OWNER explicitly does not use Docker or Docker Compose for local development.
- Run Node.js applications and development tools natively on Windows.
- Keep local environment files (for example, `.env.local`) out of source control. Any example environment file must contain placeholder names only.
- Production credentials are injected through Hostless environment variables / built-in Secrets; do not copy production credentials into local development by default.

## 6. Verification commands

Run these in a new PowerShell window:

```powershell
where.exe node
where.exe npm
node -v
npm -v
```

These commands help confirm which executable is being used when multiple Node.js installations exist.
