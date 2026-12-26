import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const config = loadRuntimeEnvironment();
  const app = await NestFactory.create(AppModule, new NodeAdapter(), { bufferLogs: true });

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(config.PORT, '0.0.0.0');
}

bootstrap().catch(() => {
  process.stderr.write(
    'API startup failed. Check runtime configuration and application dependencies.\\n',
  );
  process.exitCode = 1;
});
