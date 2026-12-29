import { loadRuntimeEnvironment } from '@bot-cloud/config';

import { RegisteredJobRegistry } from './job-registry.js';

async function main(): Promise<void> {
  loadRuntimeEnvironment();
  const registry = new RegisteredJobRegistry();
  let stopping = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (stopping) return;
    stopping = true;
    process.stdout.write(`Worker received ${signal}; shutting down.\\n`);
    process.exitCode = 0;
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.stdout.write(
    `Worker foundation process started; registered job definitions: ${registry.size}. No queue adapter or production job handlers are enabled.\\n`,
  );

  await new Promise<void>((resolve) => {
    const waitForShutdown = (): void => {
      if (stopping) resolve();
      else setTimeout(waitForShutdown, 250);
    };
    waitForShutdown();
  });
}

main().catch(() => {
  process.stderr.write('Worker startup failed. Check runtime configuration.\\n');
  process.exitCode = 1;
});
