import { createServer } from "node:http";

let received;
createServer(async (request, response) => {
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
