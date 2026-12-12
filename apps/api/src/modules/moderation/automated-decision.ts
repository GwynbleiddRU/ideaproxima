import { eq, sql } from "drizzle-orm";
import type { ModerationTarget } from "@ideaproxima/contracts";
import { AUTOMATED_POLICY_VERSION, moderationPriority, type ModerationReason } from "@ideaproxima/domain";
import { moderationCases as cases, moderationDecisions as decisions } from "../../db/schema";
import { uuidv7 } from "../../lib/ids";
import { recordActivity } from "../shared/activity";
import type { Ctx } from "../shared/context";
import { queueDecisionMail } from "./notices";
import { moderationIdeaIds } from "./service";
import { setVisibility } from "./visibility";

/** The caller holds the case, current surface and global enforcement locks. All effects commit with the assessments. */
export async function automatedHide(
  tx: Ctx,
  target: ModerationTarget,
  caseId: string,
  reason: ModerationReason,
  authorId: string | null,
  language: string,
) {
  const id = uuidv7();
  const outcome = target.field ? "redact" : "hide";
  const statement =
    "Automated screening temporarily hid this content for " +
    reason +
    ". A moderator must review this decision. You can appeal from your moderation inbox.";
  await tx.db.insert(decisions).values({
    id,
    caseId,
    outcome,
    reason,
    automated: true,
    statement,
    language: "en",
    basis: { target, policyVersion: AUTOMATED_POLICY_VERSION },
  });
  await setVisibility(tx, target, target.field ? "redacted" : "hidden", id);
  await recordActivity(tx, {
    id,
    action: target.field ? "moderation.redacted" : "moderation.hidden",
    subject: target,
    ideaIds: await moderationIdeaIds(tx, target.kind, target.id),
    note: statement,
    payload: { decisionId: id, automated: true, reason, field: target.field },
  });
  await tx.db
    .update(cases)
    .set({
      state: "decided",
      decidedAt: sql`clock_timestamp()`,
      decisionId: id,
      assignedTo: null,
      assignedUntil: null,
      authorId,
    })
    .where(eq(cases.id, caseId));
  await tx.db.insert(cases).values({
    subjectKind: target.kind,
    subjectId: target.id,
    field: target.field ?? "",
    authorId,
    language,
    origin: "automated",
    confirmationOf: id,
    noticeReason: reason,
    severity: "critical",
    priority: moderationPriority("critical", 0, null, 0),
  });
  await queueDecisionMail(tx, caseId, id, authorId);
}
