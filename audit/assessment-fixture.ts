import { uniformWeights } from "@ideaproxima/domain";
import { eq } from "drizzle-orm";
import { loadConfig } from "../apps/api/src/config";
import { openDatabase } from "../apps/api/src/db/client";
import { comments, ideas } from "../apps/api/src/db/schema";
import { claimJobs, completeJob } from "../apps/api/src/modules/jobs/queue";
import { assess, assessmentPayload } from "../apps/api/src/modules/moderation/assess";
import { fake } from "../apps/api/src/modules/moderation/classifiers/types";

/** Run one real assessment job with deterministic classifiers in the throwaway audit DB. */
export async function seedAssessmentCase(url: string) {
  const database = await openDatabase(url, { moderationAiMode: "flag" });
  try {
    const ctx = { db: database.db, actor: null, weights: uniformWeights };
    const [idea] = await ctx.db.select().from(ideas).where(eq(ideas.slug, "water-cleaning-nanorobots"));
    await ctx.db.insert(comments).values({
      id: "00000000-0000-4000-8000-000000000024",
      ideaId: idea!.id,
      authorId: idea!.proposedBy,
      kind: "comment",
      language: "en",
      body: "[unsafe] Could the library publish the removed-books list?",
    });
    const [job] = await claimJobs(ctx, "browser-fixture", ["moderation"], 1);
    if (!job) throw new Error("Missing browser assessment job");
    await assess(
      ctx,
      assessmentPayload.parse(job.payload),
      job,
      [
        fake,
        {
          ...fake,
          id: "shadow-judge",
          role: "judge",
          classify: async () => ({ label: "safe", categories: [], scores: {} }),
        },
      ],
      {
        ...loadConfig({}).moderation,
        mode: "flag",
        languages: { en: "flag" },
        routing: "screen_only",
        shadowClassifiers: ["judge"],
      },
    );
    await completeJob(ctx, job);
    await ctx.db.insert(comments).values({
      id: "00000000-0000-4000-8000-000000000025",
      ideaId: idea!.id,
      authorId: idea!.proposedBy,
      kind: "comment",
      language: "en",
      body: "Synthetic comment pending confirmation.",
    });
    const [candidate] = await claimJobs(ctx, "browser-fixture", ["moderation"], 1);
    if (!candidate) throw new Error("Missing browser enforcement job");
    const roles = ["screen", "judge"] as const;
    await assess(
      ctx,
      assessmentPayload.parse(candidate.payload),
      candidate,
      roles.map((role) => ({
        ...fake,
        role,
        id: "confirmation-fixture-" + role,
        classify: async () => ({
          label: "unsafe",
          categories: ["PII"],
          scores: { unsafe: 1, safe: 0, controversial: 0 },
        }),
      })),
      {
        ...loadConfig({}).moderation,
        mode: "enforce",
        languages: { en: "enforce" },
        cutoffs: { spamFlag: 0.5, hide: 0.98 },
        grants: [{ language: "en", reason: "privacy", tiers: ["new", "member", "established"] }],
      },
    );
    await completeJob(ctx, candidate);
  } finally {
    await database.close();
  }
}
