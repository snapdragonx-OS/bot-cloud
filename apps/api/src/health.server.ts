import { createServer } from "node:http";

export function createHealthServer() {
  return createServer((request, response) => {
    if (request.method !== "GET") {
      response.writeHead(404);
      response.end();
      return;
    }

    response.setHeader("content-type", "application/json; charset=utf-8");
    response.setHeader("cache-control", "no-store");

    if (request.url === "/health/live") {
      response.writeHead(200);
      response.end(JSON.stringify({ status: "ok", service: "api" }));
      return;
    }

    if (request.url === "/health/ready") {
      response.writeHead(503);
      response.end(JSON.stringify({
        status: "not-ready",
        service: "api",
        reason: "foundation-integrations-pending"
      }));
      return;
    }

    response.writeHead(404);
    response.end();
  });
}
