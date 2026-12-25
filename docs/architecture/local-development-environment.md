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

## 2. Interpretation

This file records the local environment observed in the OWNER's terminal. It does not, by itself, approve the production runtime version or deployment environment.

The Node.js 26 LTS line remains the leading runtime candidate in the technology evaluation. The production runtime decision must be recorded separately after explicit OWNER approval and compatibility validation with the selected framework and dependencies.

## 3. Not verified yet

- Whether an older Node.js installation remains on the machine or appears earlier in PATH.
- Whether a Node version manager is installed.
- Whether Git, pnpm, Docker, or other development tools are configured.
- Whether the project can build against this environment; no application code exists yet.

## 4. Verification commands

Run these in a new PowerShell window:

```powershell
where.exe node
where.exe npm
node -v
npm -v
```

These commands help confirm which executable is being used when multiple Node.js installations exist.
