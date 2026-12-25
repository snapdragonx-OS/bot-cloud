import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { createHealthServer } from "./health.server.js";

function readPort(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  return port;
}

async function bootstrap(): Promise<void> {
  const host = process.env.HOST ?? "0.0.0.0";
  const port = readPort(process.env.PORT, 3000);
  const app = await NestFactory.createApplicationContext(AppModule, {
    bufferLogs: true
  });
  const server = createHealthServer();

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });

  const shutdown = async (): Promise<void> => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    await app.close();
  };

  process.once("SIGINT", () => void shutdown().catch(() => { process.exitCode = 1; }));
  process.once("SIGTERM", () => void shutdown().catch(() => { process.exitCode = 1; }));
  console.info("[api] Runtime started.");
}

void bootstrap().catch(() => {
  console.error("[api] Runtime startup failed.");
  process.exitCode = 1;
});
