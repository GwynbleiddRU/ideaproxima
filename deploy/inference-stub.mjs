import { createServer } from "node:http";
const responses = {
  "/health": { status: "ok" },
  "/v1/chat/completions": {
    choices: [{ finish_reason: "stop", message: { content: "Safety: Safe\nCategories: None" } }],
    usage: { prompt_tokens: 1 },
  },
  "/apply-template": { prompt: "fixture" },
  "/tokenize": { tokens: [1] },
  "/completion": { completion_probabilities: [{ top_logprobs: [] }] },
};
createServer((request, response) => {
  request.resume();
  if (request.url === "/metrics") {
    response.writeHead(200, { "Content-Type": "text/plain; version=0.0.4" });
    response.end("llamacpp:requests_processing 0\n");
    return;
  }
  const body = responses[request.url];
  response.writeHead(body ? 200 : 404, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}).listen(8080);
