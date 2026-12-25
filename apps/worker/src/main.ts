import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { createServer } from "node:http";
import { WorkerModule } from "./worker.module.js";

function readPort(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("WORKER_HEALTH_PORT must be an integer between 1 and 65535.");
  }

  return port;
}

async function bootstrap(): Promise<void> {
  const port = readPort(process.env.WORKER_HEALTH_PORT, 3001);
  const host = process.env.HOST ?? "0.0.0.0";
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    bufferLogs: true
  });
  const server = createServer((request, response) => {
    if (request.method !== "GET") {
      response.writeHead(404);
      response.end();
      return;
    }

    response.setHeader("content-type", "application/json; charset=utf-8");
    response.setHeader("cache-control", "no-store");

    if (request.url === "/health/live") {
      response.writeHead(200);
      response.end(JSON.stringify({ status: "ok", service: "worker" }));
      return;
    }

    if (request.url === "/health/ready") {
      response.writeHead(503);
      response.end(JSON.stringify({
        status: "not-ready",
        service: "worker",
        reason: "queue-consumers-not-configured"
      }));
      return;
    }

    response.writeHead(404);
    response.end();
  });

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
  console.info("[worker] Process started; queue consumers are not registered yet.");
}

void bootstrap().catch(() => {
  console.error("[worker] Runtime startup failed.");
  process.exitCode = 1;
});
