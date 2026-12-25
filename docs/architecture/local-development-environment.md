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
```

| Component | Observed version | Status |
|---|---:|---|
| Node.js | 26.13.1 | Installed on OWNER's Windows development machine |
| npm | 11.20.0 | Installed with the Node.js environment |
| NestJS CLI | 12.1.0 | Successfully executed via npx; global installation not confirmed |

## 2. Interpretation

This file records the local environment observed in the OWNER's terminal. It does not, by itself, approve the production runtime version or deployment environment.

The Node.js 26 LTS line remains the leading runtime candidate in the technology evaluation. The production runtime decision must be recorded separately after explicit OWNER approval and compatibility validation with the selected framework and dependencies.

## 3. NestJS CLI verification

The OWNER successfully ran:

```powershell
npx @nestjs/cli@latest --version
```

The command returned `12.1.0`. This confirms the CLI package can be downloaded and executed through npx. It does not mean the CLI was installed globally, and it does not create a NestJS application.

NestJS's current CLI documentation requires Node.js v26 or later for the Nest schematics on the Node 26 line. The observed Node.js v26.13.1 satisfies that documented generator requirement.

Official reference: https://docs.nestjs.com/cli/overview

## 4. Not verified yet

- Whether an older Node.js installation remains on the machine or appears earlier in PATH.
- Whether a Node version manager is installed.
- Whether Git, pnpm, Docker, or other development tools are configured.
- Whether the project can build against this environment; no application code exists yet.

## 5. Verification commands

Run these in a new PowerShell window:

```powershell
where.exe node
where.exe npm
node -v
npm -v
```

These commands help confirm which executable is being used when multiple Node.js installations exist.
