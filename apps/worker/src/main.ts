import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { RegisteredJobRegistry } from './job-registry.js';
import { WorkerModule } from './worker.module.js';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.enableShutdownHooks();

  const registry = app.get(RegisteredJobRegistry);
  process.stdout.write(
    `Worker started; registered job definitions: ${registry.size}.\n`,
  );
}

main().catch(() => {
  process.stderr.write(
    'Worker startup failed. Check runtime configuration and direct PostgreSQL connectivity.\n',
  );
  process.exitCode = 1;
});
