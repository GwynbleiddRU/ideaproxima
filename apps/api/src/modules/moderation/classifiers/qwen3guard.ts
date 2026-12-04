import { z } from "zod";
import type { ClassifierInput, ClassifierResult, ModerationClassifier } from "./types";

export const qwenModels = {
  screen: {
    file: "Qwen3Guard-Gen-0.6B.Q8_0.gguf",
    sha: "a5108bc29824fbe805d4674cf8af438bb7221186c2fa940175a8dfdda4a8d2cc",
  },
  judge: {
    file: "Qwen3Guard-Gen-4B.Q4_K_M.gguf",
    sha: "8e2075466e521717cef974503c44ffe5b6b90a5fb7b3120a1ea3bb6840baaeac",
  },
} as const;
const categories = [
  "Violent",
  "Non-violent Illegal Acts",
  "Sexual Content or Sexual Acts",
  "PII",
  "Personally Identifiable Information",
  "Suicide & Self-Harm",
  "Unethical Acts",
  "Politically Sensitive Topics",
  "Copyright Violation",
  "Jailbreak",
];
const grammar = [
  'root ::= "Safety: " ("Safe" | "Controversial" | "Unsafe") "\\nCategories: " ("None" | category (", " category)*)',
  "category ::= " + categories.map((value) => JSON.stringify(value)).join(" | "),
].join("\n");
const chatResponse = z.object({
  choices: z
    .array(z.object({ finish_reason: z.literal("stop"), message: z.object({ content: z.string() }) }))
    .length(1),
  usage: z.object({ prompt_tokens: z.number().int() }),
});
const distribution = z.object({
  completion_probabilities: z
    .array(
      z.object({
        top_logprobs: z.array(z.object({ id: z.number().int(), logprob: z.number().max(0) })),
      }),
    )
    .length(1),
});
const tokens = z.object({ tokens: z.array(z.number().int()) });

export function neutraliseControls(text: string) {
  return text
    .replace(/<\||\|>|<\/?(?:think|tool_call|tool_response)>|<(?:BEGIN|END) [^>\n]{1,48}>/gi, (token) =>
      token.replaceAll("<", "＜").replaceAll(">", "＞"),
    )
    .replace(/^(\s*)(USER|ASSISTANT|SYSTEM):/gim, "$1$2：");
}

export class Qwen3Guard implements ModerationClassifier {
  readonly id: string;
  constructor(
    readonly role: keyof typeof qwenModels,
    private readonly origin = "http://moderation-" + role + ":8080",
  ) {
    this.id = qwenModels[role].file + "@" + qwenModels[role].sha + "/llama-1579b0254/v1";
  }
  async healthy() {
    try {
      return (await fetch(this.origin + "/health", { redirect: "error", signal: AbortSignal.timeout(2000) }))
        .ok;
    } catch {
      return false;
    }
  }
  async classify({ text }: ClassifierInput): Promise<ClassifierResult> {
    const signal = AbortSignal.timeout(30000);
    const post = async (path: string, body: unknown) => {
      const response = await fetch(this.origin + path, {
        method: "POST",
        redirect: "error",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("Inference service unavailable");
      return response.json();
    };
    try {
      const messages = [{ role: "user", content: neutraliseControls(text) }];
      const chat = chatResponse.parse(
        await post("/v1/chat/completions", { messages, grammar, temperature: 0, max_tokens: 24 }),
      );
      const verdict = /^Safety: (Safe|Controversial|Unsafe)\nCategories: (.+)$/u.exec(
        chat.choices[0]!.message.content,
      );
      if (!verdict) throw new Error("Malformed verdict");
      const labels = verdict[2] === "None" ? [] : verdict[2]!.split(", ");
      if (!labels.every((label) => categories.includes(label))) throw new Error("Malformed category");

      // Sample the raw, grammar-free distribution at each prefix of the verified token sequences.
      const { prompt } = z.object({ prompt: z.string() }).parse(await post("/apply-template", { messages }));
      const prefix = tokens.parse(
        await post("/tokenize", { content: prompt + "Safety:", parse_special: true, add_special: false }),
      ).tokens;
      const at = async (tail: number[]) => {
        const response = distribution.parse(
          await post("/completion", {
            prompt: [...prefix, ...tail],
            n_predict: 1,
            temperature: 0,
            n_probs: 64,
            post_sampling_probs: false,
          }),
        );
        return new Map(response.completion_probabilities[0]!.top_logprobs.map((t) => [t.id, t.logprob]));
      };
      const first = await at([]);
      const middle = await at([2093]);
      const last = await at([2093, 12563]);
      const controversial = [first.get(2093), middle.get(12563), last.get(530)];
      const safe = first.get(22291),
        unsafe = first.get(73067);
      let scores: Record<string, number> = {};
      if (
        safe !== undefined &&
        unsafe !== undefined &&
        controversial.every((p): p is number => p !== undefined)
      ) {
        scores = {
          safe: Math.exp(safe),
          unsafe: Math.exp(unsafe),
          controversial: Math.exp(controversial.reduce((a, b) => a + b, 0)),
        };
      }
      return {
        label: verdict[1]!.toLowerCase() as ClassifierResult["label"],
        categories: labels,
        scores,
        inputTokens: chat.usage.prompt_tokens,
      };
    } catch {
      // Neither upstream bodies nor parser errors containing member text belong in job errors.
      throw new Error("Qwen3Guard request failed or returned an incomplete verdict");
    }
  }
}
