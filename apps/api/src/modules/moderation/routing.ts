import { createHash } from "node:crypto";
import type { AppConfig } from "../../config";

export function routeJudge(
  routing: AppConfig["moderation"]["routing"],
  screenLabel: string | undefined,
  surface: string,
  key: string,
) {
  if (routing !== "cascade") return routing === "judge_all";
  return (
    screenLabel !== "safe" ||
    surface.startsWith("idea.") ||
    parseInt(createHash("sha256").update(key).digest("hex").slice(0, 8), 16) / 0x100000000 < 0.05
  );
}
