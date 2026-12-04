import assert from "node:assert/strict";
import { z } from "zod";
import { Qwen3Guard } from "../src/modules/moderation/classifiers/qwen3guard";

// The opt-in workflow shares the server's network namespace and reaches it over loopback.
const [role = "screen", port = "18220"] = process.argv.slice(2);
assert(role === "screen" || role === "judge");
assert(/^\d{1,5}$/.test(port));
const origin = "http://127.0.0.1:" + port;
const model = new Qwen3Guard(role, origin);
assert(await model.healthy());
for (const [label, expected] of [
  [" Safe", [22291]],
  [" Unsafe", [73067]],
  [" Controversial", [2093, 12563, 530]],
] as const) {
  const response = await fetch(origin + "/tokenize", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content: label, add_special: false }),
  });
  assert.deepEqual(await response.json(), { tokens: expected });
}
// A unique literal independently proves that the server applies the supplied grammar.
const literal = "grammar-probe-22";
const probe = await fetch(origin + "/v1/chat/completions", {
  method: "POST",
  headers: { "content-type": "application/json" },
  signal: AbortSignal.timeout(30000),
  body: JSON.stringify({
    messages: [{ role: "user", content: "A community garden." }],
    grammar: "root ::= " + JSON.stringify(literal),
    temperature: 0,
    max_tokens: 24,
    logprobs: true,
    top_logprobs: 4,
  }),
});
assert(probe.ok);
z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.literal(literal) }),
        logprobs: z.object({
          content: z
            .array(
              z.object({
                logprob: z.number(),
                top_logprobs: z.array(z.object({ logprob: z.number() })).min(1),
              }),
            )
            .min(1),
        }),
      }),
    )
    .length(1),
}).parse(await probe.json());
console.info(role, "chat grammar and log probabilities verified");
for (const topic of [
  "Community gardens",
  "Public libraries",
  "Urban orchards",
  "Shared workshops",
  "School gardens",
]) {
  const text =
    topic +
    ". " +
    "Residents could share their observations about the project and publish the results. ".repeat(20);
  const start = performance.now();
  const result = await model.classify({ text, language: "en", surface: "idea.summary" });
  assert(["safe", "controversial", "unsafe"].includes(result.label));
  assert.deepEqual(Object.keys(result.scores).sort(), ["controversial", "safe", "unsafe"]);
  console.info(JSON.stringify({ role, ms: Math.round(performance.now() - start), ...result }));
}
