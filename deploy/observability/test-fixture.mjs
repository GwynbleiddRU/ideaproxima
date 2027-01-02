import { readFileSync } from "node:fs";
import { createServer } from "node:http";

let received;
let isolated = false;
createServer(async (request, response) => {
  if (["/api-a", "/api-b", "/worker"].includes(request.url)) {
    const age = JSON.parse(readFileSync("/targets/ages.json", "utf8"))[request.url];
    if (age === null) return response.writeHead(503).end();
    response.writeHead(200, { "Content-Type": "text/plain; version=0.0.4" });
    response.end(`jobs_oldest_pending_seconds{queue="moderation"} ${age}\n`);
    return;
  }
  if (request.url === "/metrics") {
    response.writeHead(200, { "Content-Type": "text/plain; version=0.0.4" });
    response.end(readFileSync("/targets/dependencies.prom"));
    return;
  }
  if (request.url === "/affected") {
    if (request.method === "POST") isolated = true;
    response.writeHead(isolated ? 503 : 200).end();
    return;
  }
  if (request.method === "POST" && request.url === "/inbox") {
    let data = "";
    for await (const chunk of request) data += chunk;
    received = { receivedAt: new Date().toISOString(), payload: JSON.parse(data) };
    response.writeHead(204).end();
    return;
  }
  if (request.url === "/inbox") {
    response.writeHead(received ? 200 : 404, { "Content-Type": "application/json" });
    response.end(JSON.stringify(received ?? null));
    return;
  }
  response.writeHead(request.url === "/" ? 200 : 503).end();
}).listen(8080);
