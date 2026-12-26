import { loadRuntimeEnvironment } from '@bot-cloud/config';

async function main(): Promise<void> {
  loadRuntimeEnvironment();
  let stopping = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (stopping) return;
    stopping = true;
    process.stdout.write(`Worker received ${signal}; shutting down.\\n`);
    process.exitCode = 0;
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.stdout.write('Worker foundation process started; no queue consumers are registered yet.\\n');

  await new Promise<void>((resolve) => {
    const waitForShutdown = (): void => {
      if (stopping) resolve();
      else setTimeout(waitForShutdown, 250).unref();
    };
    waitForShutdown();
  });
}

main().catch(() => {
  process.stderr.write('Worker startup failed. Check runtime configuration.\\n');
  process.exitCode = 1;
});
