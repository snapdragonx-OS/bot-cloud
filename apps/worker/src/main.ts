import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { createRuntimeDatabaseClient, DrizzleAiUsageMetadataRepository } from '@bot-cloud/database';

import { RegisteredJobRegistry } from './job-registry.js';
import { WorkerModule } from './worker.module.js';

const AI_USAGE_PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.enableShutdownHooks();

  const registry = app.get(RegisteredJobRegistry);
  process.stdout.write(`Worker started; registered job definitions: ${registry.size}.\n`);

  const dbUrl = process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL;
  if (dbUrl) {
    const dbHandle = createRuntimeDatabaseClient({ DATABASE_URL: dbUrl });
    const usageRepo = new DrizzleAiUsageMetadataRepository(dbHandle.db);
    const runPurge = async () => {
      try {
        await usageRepo.purgeExpired(new Date());
      } catch {
        // Non-fatal: next scheduled daily purge will retry.
      }
    };
    void runPurge();
    const timer = setInterval(() => {
      void runPurge();
    }, AI_USAGE_PURGE_INTERVAL_MS);
    timer.unref();
  }
}

main().catch(() => {
  process.stderr.write('Worker startup failed. Check runtime configuration and direct PostgreSQL connectivity.\n');
  process.exitCode = 1;
});
