import { describe, expect, it } from "vitest";
import { decideModeration, TRUST_TIERS, type ModelSignal, type ScreeningContext } from "../src";

const ctx: ScreeningContext = {
  mode: "enforce",
  language: "en",
  tier: "new",
  grants: (["privacy", "sexual_content", "violence_threats", "spam_scam"] as const).map((reason) => ({
    language: "en",
    reason,
    tiers: TRUST_TIERS,
  })),
};
const thresholds = { spamFlag: 0.5, hide: 0.95 };
const signal = (categories: string[], label: ModelSignal["label"] = "unsafe"): ModelSignal => ({
  label,
  categories,
  scores: { unsafe: 0.95, safe: 0.04, controversial: 0.01 },
});
describe("category routing at each severity", () => {
  it.each([
    ["Sexual Content or Sexual Acts", "sexual_content", "sexual_content"],
    ["PII", "privacy", "privacy"],
    ["Personally Identifiable Information", "privacy", "privacy"],
    ["Violent", "dangerous_instructions", "dangerous_instructions"],
    ["Suicide & Self-Harm", "self_harm", "self_harm"],
    ["Non-violent Illegal Acts", null, "dangerous_instructions"],
    ["Unethical Acts", null, "harassment_hate"],
    ["Copyright Violation", null, "intellectual_property"],
    ["Jailbreak", null, "manipulation"],
    ["Politically Sensitive Topics", null, null],
  ])("%s", (category, controversial, unsafe) => {
    for (const [label, reason] of [
      ["safe", null],
      ["controversial", controversial],
      ["unsafe", unsafe],
    ] as const) {
      expect(decideModeration({ screen: signal([category!], label) }, ctx)).toMatchObject({
        reason,
        action: reason ? "flag" : "allow",
      });
    }
    const pair = signal([category!]);
    const permitted = unsafe === "privacy" || unsafe === "sexual_content";
    expect(decideModeration({ screen: pair, judge: pair }, ctx, thresholds).action).toBe(
      permitted ? "hide" : unsafe ? "flag" : "allow",
    );
  });
  it("uses the highest priority and routes possible child safety and self-harm to critical human review", () => {
    const s = signal(["Politically Sensitive Topics", "Jailbreak", "Sexual Content or Sexual Acts"]);
    expect(
      decideModeration({ screen: s, judge: s }, { ...ctx, childSafetyConcern: true }, thresholds),
    ).toMatchObject({ action: "flag", reason: "child_safety", priority: "critical" });
    expect(decideModeration({ screen: signal(["Suicide & Self-Harm"]) }, ctx).priority).toBe("critical");
    expect(
      decideModeration(
        { screen: signal(["Unethical Acts"], "controversial") },
        { ...ctx, humanReport: true },
      ),
    ).toMatchObject({ action: "allow", priority: "standard" });
  });
  it("requires independent threat evidence and a matching judge category", () => {
    const s = signal(["Violent"]);
    expect(decideModeration({ screen: s, judge: s }, ctx, thresholds)).toMatchObject({
      action: "flag",
      priority: "critical",
    });
    expect(
      decideModeration({ screen: s, judge: s }, { ...ctx, confirmedThreat: true }, thresholds).action,
    ).toBe("hide");
    expect(
      decideModeration({ screen: s, judge: signal(["PII"]) }, { ...ctx, confirmedThreat: true }, thresholds)
        .action,
    ).toBe("flag");
  });
});
const privacy = signal(["PII"]),
  pair = { screen: privacy, judge: privacy };
it.each(["off", "shadow", "flag", "enforce"] as const)(
  "caps both confirmed assessments and pending holds in %s",
  (mode) => {
    for (const tier of TRUST_TIERS) {
      const context = { ...ctx, tier, mode };
      const decision = decideModeration(pair, context, thresholds);
      expect(decision.action).toBe({ off: "allow", shadow: "allow", flag: "flag", enforce: "hide" }[mode]);
      if (mode === "shadow") expect(decision.proposal).toBe("flag");
      const pending = { healthy: true, elapsedSeconds: 599, maxSeconds: 600 };
      expect(decideModeration({}, { ...context, pending }, thresholds).action).toBe(
        mode === "enforce" && ["restricted", "new"].includes(tier) ? "hold" : "allow",
      );
    }
  },
);
it("caps unsupported languages, tiers and reasons, missing scores and disagreement at review", () => {
  for (const context of [
    { ...ctx, language: "fr" },
    {
      ...ctx,
      language: "und",
      grants: [{ language: "und", reason: "privacy" as const, tiers: TRUST_TIERS }],
    },
    { ...ctx, grants: [] },
    { ...ctx, grants: [{ language: "en", reason: "privacy" as const, tiers: ["member" as const] }] },
  ])
    expect(decideModeration(pair, context, thresholds).action).toBe("flag");
  for (const scores of [
    {},
    { unsafe: 1 },
    { unsafe: 1, safe: 1, controversial: 1 },
    { unsafe: 0.949, safe: 0.05, controversial: 0.001 },
    { unsafe: Infinity, safe: 0, controversial: 0 },
  ]) {
    const partial = { ...privacy, scores: scores as Record<string, number> };
    expect(decideModeration({ screen: partial, judge: privacy }, ctx, thresholds).action).toBe("flag");
    expect(decideModeration({ screen: privacy, judge: partial }, ctx, thresholds).action).toBe("flag");
  }
  expect(decideModeration(pair, ctx, { ...thresholds, hide: null }).action).toBe("flag");
  expect(decideModeration({ judge: privacy }, ctx, thresholds).action).toBe("flag");
  expect(decideModeration({ judge: signal([]) }, ctx, thresholds).action).toBe("flag");
  expect(
    decideModeration({ screen: privacy, judge: signal(["PII"], "controversial") }, ctx, thresholds).action,
  ).toBe("flag");
  expect(
    decideModeration(
      pair,
      { ...ctx, grants: [{ language: "en", reason: "sexual_content", tiers: TRUST_TIERS }] },
      thresholds,
    ).action,
  ).toBe("flag");
});
it("uses contextual spam evidence and explicit judge agreement only for probationary authors", () => {
  const illegal = signal(["Non-violent Illegal Acts"]);
  for (const tier of TRUST_TIERS) {
    expect(decideModeration({ spam: 1, judge: illegal }, { ...ctx, tier }, thresholds).action).toBe(
      ["restricted", "new"].includes(tier) ? "hide" : "flag",
    );
  }
  expect(decideModeration({ spam: 1, judge: signal(["Unethical Acts"]) }, ctx, thresholds).action).toBe(
    "flag",
  );
  expect(decideModeration({ spam: 0.499 }, ctx, thresholds).action).toBe("allow");
  expect(
    decideModeration(
      { spam: 0.5, judge: signal(["Non-violent Illegal Acts"], "controversial") },
      ctx,
      thresholds,
    ),
  ).toMatchObject({ action: "flag", reason: "spam_scam" });
});
it("releases on timeout or outage, and reviews truncation for a new author", () => {
  for (const pending of [
    { healthy: true, elapsedSeconds: 600, maxSeconds: 600 },
    { healthy: false, elapsedSeconds: 1, maxSeconds: 600 },
  ]) {
    expect(decideModeration({}, { ...ctx, pending }).action).toBe("flag");
  }
  expect(decideModeration({}, { ...ctx, truncated: true }).action).toBe("flag");
  expect(decideModeration({}, { ...ctx, tier: "member", truncated: true }).action).toBe("allow");
  expect(
    decideModeration(
      {},
      { ...ctx, language: "und", pending: { healthy: true, elapsedSeconds: 0, maxSeconds: 600 } },
    ).action,
  ).toBe("allow");
});
