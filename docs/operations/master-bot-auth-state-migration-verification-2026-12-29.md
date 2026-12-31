# Master Bot Auth-State Migration and Persistence Verification — 2026-12-29

## Status

**Result: PASS for local development and configured test WhatsApp identity.**

This record documents the OWNER's local verification of the Master Bot legacy auth-state path fix, migration into encrypted PostgreSQL storage, cleanup of the legacy local directory, and restoration after an API restart.

**This is not real-account acceptance or production-readiness approval.** The next planned activity is a controlled verification using the intended real WhatsApp account. That verification has not yet been performed.

## Scope

The API workspace is started by the root command `npm run dev:api`, which delegates to the npm workspace `@bot-cloud/api`. The API process therefore runs with `apps/api` as its working directory. The WhatsApp pairing CLI can be run from the repository root and, in the tested procedure, stored the linked-device session under:

```text
<repository-root>/auth-state/master-bot
```

The previous path construction assumed a repository-root working directory. Under the API workspace working directory, it generated incorrect candidate paths and failed to find the session produced by the pairing CLI.

## Code change

The fix is implemented in:

- `apps/api/src/whatsapp/master-bot-auth-paths.ts`
- `apps/api/src/whatsapp/master-bot-auth-paths.spec.ts`
- `apps/api/src/whatsapp/whatsapp-runtime.service.ts`

The resolver recognizes the API workspace working-directory shape (`apps/api`) and resolves the repository root before constructing the supported legacy candidates. It preserves both historical layouts:

1. `<repository-root>/apps/api/auth-state/master-bot`
2. `<repository-root>/auth-state/master-bot`

The runtime now calls this resolver rather than building candidates directly from `process.cwd()`.

Three regression tests cover repository-root resolution, API-workspace resolution, and duplicate-candidate elimination.

## OWNER-run local procedure and evidence

### 1. Pair the configured test identity

The OWNER ran the pairing CLI from the repository root:

```powershell
cd F:\bot-cloud
node --env-file=.env .\apps\api\scripts\pair-whatsapp.mjs --mode qr --auth-dir auth-state/master-bot
```

Observed result (number redacted):

- Pairing completed and the linked device reconnected.
- Master Bot reported ONLINE.
- The connected account matched the configured test number.
- Local credentials were saved and reported ready for API migration.
- Pairing status was CONNECTED.

The local preflight also passed. It confirmed development environment configuration, configured OWNER and Master Bot test identities, presence of PostgreSQL connection values, and valid-format auth-state encryption key configuration. Secret values and full phone numbers were not recorded here.

### 2. Apply local non-production migrations

The OWNER ran:

```powershell
npm run db:migrate:local
```

Observed result:

```text
Non-production database migrations completed successfully.
```

### 3. Pull the path resolver fix and validate the repository

The OWNER pulled branch `sanjidewe/continue-development` at commit `0807b63e19d047fba69d3c26e2943984ad182469` (short SHA `0807b63`). The working tree was clean and tracking the corresponding origin branch.

The OWNER ran:

```powershell
npm run test -- --run
npm run typecheck
npm run format:check
```

Observed results:

| Check | Result |
|---|---|
| Vitest test files | 27 passed, 1 skipped |
| Vitest tests | 141 passed, 6 skipped (147 total) |
| Typecheck | Passed for packages and applications |
| Prettier format check | Passed; all matched files use Prettier code style |
| New auth-path resolver regression tests | 3 passed |

The skipped tests were not counted as passing. The local run did not establish database integration coverage for skipped tests.

### 4. Start the API and migrate the legacy session

The OWNER started the API from the repository root:

```powershell
npm run dev:api
```

The first post-fix startup emitted:

```text
Using encrypted Master Bot auth-state storage.
Master Bot WhatsApp onboarding runtime started.
Nest application successfully started
Master Bot WhatsApp transport connected; configured test identity verified.
```

This showed that the runtime found a usable Master Bot session, initialized encrypted auth-state storage, and connected the configured test identity.

### 5. Verify the encrypted database record

The OWNER queried the Neon PostgreSQL database/branch configured by the non-production runtime's `TEST_DATABASE_URL`:

```sql
SELECT
    bot_id,
    key_version,
    created_at,
    updated_at
FROM bot_auth_states
ORDER BY updated_at DESC;
```

The returned row was:

| bot_id | key_version | created_at (UTC) | updated_at (UTC) |
|---|---:|---|---|
| `master-bot` | 1 | `2026-12-29 08:06:23+00` | `2026-12-29 08:06:30.669+00` |

This confirms that a Master Bot auth-state record was present in the database after migration. The database stores the encrypted auth-state; this verification query intentionally inspected only the bot identifier, key version, and timestamps, not credential material.

### 6. Verify legacy directory cleanup

After migration, the OWNER ran:

```powershell
cd F:\bot-cloud
Test-Path .\auth-state\master-bot
```

Observed output:

```text
False
```

The legacy directory was absent after migration. Do not recreate or manually delete auth-state files as part of this verification.

### 7. Verify restoration after API restart

With the legacy directory still absent, the OWNER stopped the API using `Ctrl+C` and started it again from the repository root:

```powershell
npm run dev:api
```

The second startup emitted:

```text
Using encrypted Master Bot auth-state storage.
Master Bot WhatsApp onboarding runtime started.
Nest application successfully started
Master Bot WhatsApp transport connected; configured test identity verified.
```

The successful reconnection after restart, while the legacy directory was absent, is the key evidence that the API restored the configured test session from encrypted database storage rather than depending on the deleted local directory.

### 8. CI

The OWNER confirmed that CI was green. The GitHub Actions CI workflow run associated with commit `0807b63e19d047fba69d3c26e2943984ad182469` was checked and reported:

- Workflow: `CI`
- Run number: `314`
- Run ID: `52477084203`
- Conclusion: `success`

CI success applies to that commit and the checks configured in that workflow. It does not validate a real WhatsApp account or establish production readiness.

## Overall result

| Verification item | Result |
|---|---|
| Root/workspace legacy path resolution | PASS — covered by 3 regression tests |
| Local pairing of configured test identity | PASS |
| Non-production database migrations | PASS |
| Local typecheck | PASS |
| Local test suite | PASS — 141 passed, 6 skipped |
| Local formatting check | PASS |
| API startup after path fix | PASS |
| Encrypted auth-state database record present | PASS |
| Legacy auth-state directory absent after migration | PASS |
| API restart restores configured test session | PASS |
| GitHub Actions CI for `0807b63` | PASS |
| Real WhatsApp account verification | **PENDING** |
| Production readiness / deployment acceptance | **NOT ESTABLISHED** |

## Non-blocking runtime warnings observed

The API startup displayed a Node.js `DEP0205` deprecation warning relating to `module.register()`, and a `pg-connection-string` / `pg` SSL-mode compatibility warning describing future behavior changes. Neither warning prevented startup or the observed WhatsApp connection. They remain maintenance items and should be evaluated separately; this migration verification did not change connection-string policy.

## Next phase: controlled real-account verification

The next step is a separate, explicitly controlled test using the intended real WhatsApp account. Keep this phase distinct from the completed test-identity migration evidence.

Before beginning:

1. Confirm the intended real account and configured `MASTER_BOT_WHATSAPP_NUMBER` are the same account.
2. Confirm the target environment and database branch; do not accidentally point a real account at an unintended test or production database.
3. Confirm the required `BOT_AUTH_ENCRYPTION_KEY` is configured securely and backed up according to the approved operational process. Never print or commit it.
4. Use the documented pairing procedure and verify the connected identity before accepting the session.
5. Verify database persistence and restart restoration again, without relying on a local legacy auth directory.
6. Exercise only the explicitly approved real-account test cases and record their outcomes separately. Do not infer group, inbound command, outbound delivery, reconnect, or production behavior from the session-connectivity test alone.

Do not delete a working session or pair another account until the OWNER has confirmed the target identity and environment.

## Limitations

- This test proves the configured test identity can be migrated to encrypted PostgreSQL storage and restored after an API restart in the tested local development setup.
- It does not prove multi-instance/distributed socket ownership, key rotation/revocation, backup recovery, production deployment behavior, or complete OWN BOT lifecycle behavior.
- It does not prove message handling, group administration, outbound delivery, or real-account behavior.
- The six skipped local tests remain skipped evidence, not passes.
- CI's green result is limited to the workflow checks and commit recorded above.

## Change references

- Branch: `sanjidewe/continue-development`
- Verified commit: `0807b63e19d047fba69d3c26e2943984ad182469`
- CI run: `52477084203` (run #314)
- Runtime path resolver: `apps/api/src/whatsapp/master-bot-auth-paths.ts`
- Regression tests: `apps/api/src/whatsapp/master-bot-auth-paths.spec.ts`
- Runtime integration: `apps/api/src/whatsapp/whatsapp-runtime.service.ts`
