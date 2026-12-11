import { uniformWeights } from "@ideaproxima/domain";
import { eq } from "drizzle-orm";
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
      { mode: "flag", languages: { en: "flag" }, routing: "screen_only", shadowClassifiers: ["judge"] },
    );
    await completeJob(ctx, job);
  } finally {
    await database.close();
  }
}
