import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { Counter, Histogram } from "prom-client";
import { z } from "zod";
import { MODERATABLE_KINDS } from "@ideaproxima/contracts";
import { isLocale } from "@ideaproxima/i18n";
import { AUTOMATED_POLICY_VERSION, type StoredIdeaContent } from "@ideaproxima/domain";
import { ideaRevisions, moderationAssessments as facts } from "../../db/schema";
import { registry } from "../../observability/metrics";
import type { Ctx } from "../shared/context";
import { inTransaction } from "../shared/context";
import { extendLease, type Claim } from "../jobs/queue";
import { loadSurface } from "./surfaces";
import { chunkText } from "./chunks";
import { postingContext } from "./posting-context";
import type { ClassifierResult, ModerationClassifier, PostingContext } from "./classifiers/types";

export const assessmentPayload = z.strictObject({
  kind: z.enum(MODERATABLE_KINDS),
  id: z.uuid(),
  field: z.string(),
});
type Subject = z.infer<typeof assessmentPayload>;
const policyVersion = AUTOMATED_POLICY_VERSION;
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const normalize = (text: string) => text.normalize("NFC").replace(/\r\n?/g, "\n").trim();
const assessments = new Counter({
  name: "moderation_assessments_total",
  help: "Committed shadow assessments.",
  labelNames: ["classifier", "label", "language"],
  registers: [registry],
});
const latency = new Histogram({
  name: "moderation_inference_seconds",
  help: "Classifier time per chunk.",
  labelNames: ["classifier"],
  registers: [registry],
  buckets: [0.1, 0.5, 1, 2, 5, 10, 20, 30],
});
const severity = { safe: 0, controversial: 1, unsafe: 2 };

function revisionFields(content: StoredIdeaContent): Record<string, string> {
  return {
    title: content.title,
    summary: content.summary,
    tags: content.tags.join("\n"),
    ...content.sections,
  };
}

async function inputs(ctx: Ctx, subject: Subject, text: string) {
  if (subject.kind !== "revision" || subject.field !== "content")
    return [{ surface: subject.kind + "." + subject.field, full: text, changed: text }];
  const [base] = await ctx.db
    .select({ base: ideaRevisions.baseRevisionId })
    .from(ideaRevisions)
    .where(eq(ideaRevisions.id, subject.id));
  const [previous] = base?.base
    ? await ctx.db
        .select({ content: ideaRevisions.content })
        .from(ideaRevisions)
        .where(eq(ideaRevisions.id, base.base))
    : [];
  const content = JSON.parse(text) as StoredIdeaContent;
  const before =
    previous && previous.content.language === content.language ? revisionFields(previous.content) : {};
  return Object.entries(revisionFields(content)).map(([key, full]) => {
    const existing = new Set((before[key] ?? "").split(/\n\s*\n/u).map(normalize));
    const changed = full
      .split(/\n\s*\n/u)
      .filter((p) => !existing.has(normalize(p)))
      .join("\n\n");
    return { surface: "revision.content." + key, full, changed };
  });
}

async function classifyChunks(
  classifier: ModerationClassifier,
  chunks: string[],
  language: string,
  surface: string,
  renew: () => Promise<void>,
  posting?: PostingContext,
) {
  let worst: (ClassifierResult & { chunk: number }) | undefined;
  let inputTokens = 0;
  let counted = true;
  for (const [chunk, text] of chunks.entries()) {
    await renew();
    const stop = latency.startTimer({ classifier: classifier.id });
    const result = await classifier.classify({ text, language, surface, posting }).finally(stop);
    if (!result) return null;
    counted &&= result.inputTokens !== undefined;
    inputTokens += result.inputTokens ?? 0;
    if (
      !worst ||
      severity[result.label] > severity[worst.label] ||
      (result.label === worst.label &&
        (result.scores[result.label] ?? result.scores.spam ?? 0) >
          (worst.scores[worst.label] ?? worst.scores.spam ?? 0))
    )
      worst = { ...result, chunk };
  }
  return worst ? { ...worst, inputTokens: counted ? inputTokens : null } : null;
}

export async function assess(
  ctx: Ctx,
  subject: Subject,
  job: Claim,
  classifiers: readonly ModerationClassifier[],
) {
  const read = (ctx: Ctx, lock = false) => loadSurface(ctx.db, subject.kind, subject.id, subject.field, lock);
  const original = await read(ctx);
  if (!original?.text) return;
  const posting =
    original.authorId && classifiers.some((c) => c.usesPostingContext)
      ? await postingContext(ctx.db, original.authorId, subject)
      : undefined;
  const changedFields = (await inputs(ctx, subject, original.text)).filter((field) => field.changed.trim());
  let remaining = 40;
  for (const [index, { surface, full, changed }] of changedFields.entries()) {
    if (!remaining) break;
    const part = chunkText(normalize(changed), remaining);
    const chunks = part.chunks;
    remaining -= chunks.length;
    const truncated = part.truncated || (remaining === 0 && index < changedFields.length - 1);
    // A revision's remaining budget can change which chunks of the same field reach a model.
    const inputHash = hash(JSON.stringify(chunks));
    const contentHash = hash(normalize(full));
    const language = original.language;
    for (const classifier of classifiers) {
      // Posting history and account age are specific to this subject and change between jobs.
      const [cached] = classifier.usesPostingContext
        ? []
        : await ctx.db
            .select({
              label: facts.label,
              categories: facts.categories,
              scores: facts.scores,
              chunk: facts.chunk,
              inputTokens: facts.inputTokens,
            })
            .from(facts)
            .where(
              and(
                eq(facts.inputHash, inputHash),
                eq(facts.surface, surface),
                eq(facts.language, language),
                eq(facts.policyVersion, policyVersion),
                eq(facts.classifier, classifier.id),
              ),
            )
            .limit(1);
      const start = performance.now();
      const result =
        cached ??
        (await classifyChunks(
          classifier,
          chunks,
          language,
          surface,
          async () => {
            if (!(await extendLease(ctx, job))) throw new Error("Assessment lease expired");
          },
          classifier.usesPostingContext ? posting : undefined,
        ));
      if (!result) continue;
      const latencyMs = Math.round(performance.now() - start);
      const inserted = await inTransaction(ctx, async (tx) => {
        // Compare under a row lock after inference. Shadow has no path to a moderation decision.
        const current = await read(tx, true);
        if (
          current?.text !== original.text ||
          current.language !== language ||
          current.authorId !== original.authorId
        )
          return [];
        return tx.db
          .insert(facts)
          .values({
            ...result,
            jobId: job.id,
            subjectKind: subject.kind,
            subjectId: subject.id,
            field: subject.field,
            surface,
            language,
            classifier: classifier.id,
            policyVersion,
            contentHash,
            inputHash,
            chunks: chunks.length,
            truncated,
            cached: !!cached,
            latencyMs,
          })
          .onConflictDoNothing()
          .returning({ id: facts.id });
      });
      if (inserted.length)
        assessments.inc({
          classifier: classifier.id,
          label: result.label,
          language: isLocale(language) || language === "und" ? language : "other",
        });
    }
  }
}
