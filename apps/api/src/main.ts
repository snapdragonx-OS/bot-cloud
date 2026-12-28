import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { loadRuntimeEnvironment } from '@bot-cloud/config';
import { AppModule } from './app.module.js';

function redactSensitiveValues(value: string): string {
  return value
    .replace(/\\b(postgres(?:ql)?|https?):\\/\\/[^\\s"'\x60]+/gi, '$1://[REDACTED]')
    .replace(/((?:password|passwd|token|secret|api[_-]?key)\\s*[=:]\\s*)[^\\s,;]+/gi, '$1[REDACTED]');
}

async function bootstrap(): Promise<void> {
  const config = loadRuntimeEnvironment();
  const app = await NestFactory.create(AppModule, new NodeAdapter(), { bufferLogs: true });

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(config.PORT, '0.0.0.0');
}

bootstrap().catch((error: unknown) => {
  if (error instanceof Error) {
    process.stderr.write(
      `[API STARTUP ERROR] ${error.name}: ${redactSensitiveValues(error.message)}\\n`,
    );
  } else {
    process.stderr.write('[API STARTUP ERROR] Unknown non-Error failure.\\n');
  }
  process.exitCode = 1;
});
