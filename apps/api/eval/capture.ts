// Offline utility for the isolated inference network. Run from the repository root.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { z } from "zod";
import { Qwen3Guard } from "../src/modules/moderation/classifiers/qwen3guard";
import { digest, readCorpus, type Item, type Split } from "./corpus";

const prediction = z.object({
  classifier: z.string(),
  key: z.string(),
  latencyMs: z.number().nonnegative(),
  result: z
    .object({
      label: z.enum(["safe", "controversial", "unsafe"]),
      categories: z.array(z.string()),
      scores: z.record(z.string(), z.number().min(0).max(1)),
    })
    .nullable(),
});
export type Prediction = z.infer<typeof prediction>;
export const cachePath = (role: "screen" | "judge", split: Split) =>
  `apps/api/.data/moderation-eval/${split}-${role}.jsonl`;
export const inputKey = (item: Item) => digest(JSON.stringify([item.id, item.surface, item.text]));
export function predictions(path: string, classifier: string) {
  const rows = new Map<string, Prediction>();
  if (existsSync(path)) {
    for (const line of readFileSync(path, "utf8").trim().split(/\r?\n/).filter(Boolean)) {
      const row = prediction.parse(JSON.parse(line));
      if (row.classifier !== classifier) throw new Error("Cached classifier build differs");
      rows.set(row.key, row);
    }
  }
  return rows;
}
export async function capture(role: "screen" | "judge", split: Split) {
  const model = new Qwen3Guard(role);
  if (!(await model.healthy())) throw new Error(role + " service unavailable");
  mkdirSync("apps/api/.data/moderation-eval", { recursive: true });
  const path = cachePath(role, split);
  const known = predictions(path, model.id);
  for (const item of readCorpus(split)) {
    const key = inputKey(item);
    if (known.get(key)?.result) continue;
    const start = performance.now();
    const result = await model.classify(item).catch(() => null);
    if (!result && !(await model.healthy())) throw new Error("Inference service went offline");
    appendFileSync(
      path,
      JSON.stringify({ classifier: model.id, key, result, latencyMs: performance.now() - start }) + "\n",
    );
  }
}
