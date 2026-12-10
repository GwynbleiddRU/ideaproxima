import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { format, resolveConfig } from "prettier";
import { calibrate, classifiers, observe, routes, verdicts } from "../eval/evaluate";
import { renderReport } from "../eval/report";
import { digest } from "../eval/corpus";
import { AUTOMATED_POLICY_VERSION } from "@ideaproxima/domain";
import { Qwen3Guard } from "../src/modules/moderation/classifiers/qwen3guard";
import { rules } from "../src/modules/moderation/classifiers/rules";

const { values } = parseArgs({
  options: {
    classifier: { type: "string", default: "rules" },
    routing: { type: "string" },
    replay: { type: "boolean" },
    calibrate: { type: "boolean" },
  },
});
const aliases = new Map([
  [rules.id, "rules"],
  ...[new Qwen3Guard("screen"), new Qwen3Guard("judge")].map((m) => [m.id, m.role] as const),
]);
const which = classifiers.parse(aliases.get(values.classifier) ?? values.classifier);
const routing = routes.parse(
  values.routing ?? (which === "judge" || which === "qwen3guard" ? "judge_all" : "screen_only"),
);
if (values.calibrate && (which !== "qwen3guard" || routing !== "judge_all"))
  throw new Error("Calibrate both models and rules with --classifier qwen3guard --routing judge_all");
const split = values.calibrate ? "calibration" : "heldout";
const { ids, observations } = await observe(which, routing, split, values.replay ?? false);
const dir = "apps/api/eval/reports";
mkdirSync(dir, { recursive: true });
if (values.calibrate) {
  const report = {
    policy: AUTOMATED_POLICY_VERSION,
    ids,
    split,
    families: new Set(observations.map((r) => r.item.family)).size,
    corpus: digest(JSON.stringify(observations.map((r) => r.item))),
    ...calibrate(observations),
  };
  const json = await format(JSON.stringify(report), { parser: "json", ...(await resolveConfig(".")) });
  writeFileSync(dir + "/calibration.json", json);
  console.info("Calibration only", report.selected);
} else {
  const name = which + "-" + routing;
  const report = await format(renderReport(name, ids, verdicts(observations)), {
    parser: "markdown",
    ...(await resolveConfig(".")),
  });
  writeFileSync(dir + "/" + name + ".md", report);
  console.info(report);
}
