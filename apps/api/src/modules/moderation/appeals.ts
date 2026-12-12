import { eq, sql } from "drizzle-orm";
import type { z } from "zod";
import type { AppealRequest, ExternalNoticeRequest } from "@ideaproxima/contracts";
import { authorize, DomainError, notFound, REASON_SEVERITY } from "@ideaproxima/domain";
import { appeals, people, moderationCases as cases, moderationDecisions as decisions } from "../../db/schema";
import { contributionLanguage } from "../search/language";
import { inTransaction, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { caseDto, openCase } from "./cases";

export async function fileAppeal(
  ctx: Ctx,
  id: string,
  input: z.infer<typeof AppealRequest>,
  received?: { appellantId: string; reference: string },
) {
  authorize(ctx.actor, "account.manage");
  const actor = ctx.actor;
  return inTransaction(ctx, async (tx) => {
    await lockKey(tx, "appeal", id);
    const [original] = await tx.db
      .select({ row: cases, expired: sql<boolean>`now() > ${decisions.createdAt} + interval '6 months'` })
      .from(decisions)
      .innerJoin(cases, eq(cases.id, decisions.caseId))
      .where(eq(decisions.id, id));
    if (!original) throw notFound("moderation_decision_not_found");
    const appellant = received?.appellantId ?? actor.id;
    const [external] = received
      ? await tx.db.select({ disabled: people.deactivatedAt }).from(people).where(eq(people.id, appellant))
      : [];
    authorize(actor, "moderation.appeal", {
      isCreator: !received && original.row.authorId === actor.id,
      receivedFromDeactivatedAuthor: !!external?.disabled && original.row.authorId === appellant,
    });
    if (original.expired) throw new DomainError("conflict", "appeal_window_closed");
    if ((await tx.db.select({ id: appeals.id }).from(appeals).where(eq(appeals.decisionId, id))).length)
      throw new DomainError("conflict", "already_appealed");
    const { subjectKind, subjectId, field, authorId, severity, language, priority } = original.row;
    const [confirmation] = await tx.db.select().from(cases).where(eq(cases.confirmationOf, id)).for("update");
    // One human review resolves both the mandatory confirmation and an appeal filed while it is pending.
    const [row] =
      confirmation && confirmation.state !== "decided"
        ? await tx.db
            .update(cases)
            .set({
              origin: "appeal",
              state: "open",
              assignedTo: null,
              assignedUntil: null,
              reference: received?.reference,
            })
            .where(eq(cases.id, confirmation.id))
            .returning()
        : await tx.db
            .insert(cases)
            .values({
              subjectKind,
              subjectId,
              field,
              authorId,
              severity,
              language,
              priority,
              origin: "appeal",
              reference: received?.reference,
            })
            .returning();
    await tx.db.insert(appeals).values({
      decisionId: id,
      caseId: row!.id,
      appellantId: appellant,
      receivedBy: received ? actor.id : null,
      statement: input.statement,
      language: contributionLanguage(input.language, input.statement) ?? "und",
    });
    return caseDto(row!);
  });
}

export async function recordExternalNotice(ctx: Ctx, input: z.infer<typeof ExternalNoticeRequest>) {
  authorize(ctx.actor, "moderation.review");
  if ("decisionId" in input) return fileAppeal(ctx, input.decisionId, input, input);
  return inTransaction(ctx, async (tx) =>
    caseDto((await openCase(tx, input.target, "notice", REASON_SEVERITY[input.reason], input)).row),
  );
}
