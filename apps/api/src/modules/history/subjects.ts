import { heldFromViewer, visibleIdea } from "../moderation/holds";
import { inArray, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn, AnyPgTable } from "drizzle-orm/pg-core";
import {
  type activities,
  activityNotes,
  argumentsTable,
  claims,
  comments,
  contentVisibility,
  evaluations,
  evidence,
  ideaClaims,
  ideaRelations,
  ideaRevisions,
  ideas,
  ideaStewards,
  initiatives,
  involvements,
  outcomes,
  people,
  personExpertise,
  sources,
  stageTransitions,
  stances,
  topics,
} from "../../db/schema";
import { isModerator, type Ctx } from "../shared/context";
import type { SubjectKind } from "../shared/activity";

interface LabelSource {
  table: AnyPgTable;
  id: AnyPgColumn;
  label: AnyPgColumn | SQL;
  language?: AnyPgColumn | SQL;
  parentHidden?: SQL | ((ctx: Ctx) => SQL);
}

/** Labels follow the subject, including claim links and outcomes embedded under an initiative. */
const labels: Record<SubjectKind, LabelSource> = {
  idea: {
    table: ideas,
    id: ideas.id,
    label: ideas.title,
    language: ideas.language,
    parentHidden: (ctx) => sql`not ${visibleIdea(ctx, sql`ideas.current_revision_id`)}`,
  },
  revision: {
    table: ideaRevisions,
    id: ideaRevisions.id,
    label: sql`concat('Revision ', ${ideaRevisions.number})`,
  },
  claim: { table: claims, id: claims.id, label: claims.statement, language: claims.language },
  idea_claim: {
    table: ideaClaims,
    id: ideaClaims.id,
    label: sql`(select c.statement from claims c where c.id = idea_claims.claim_id)`,
    language: sql`(select c.language from claims c where c.id = idea_claims.claim_id)`,
    parentHidden: (ctx) =>
      sql`exists(select 1 from claims c where c.id = idea_claims.claim_id and (c.hidden_at is not null or ${heldFromViewer(ctx, "claim", sql`c.id`)}))`,
  },
  evidence: { table: evidence, id: evidence.id, label: evidence.summary, language: evidence.language },
  argument: {
    table: argumentsTable,
    id: argumentsTable.id,
    label: argumentsTable.title,
    language: argumentsTable.language,
  },
  comment: { table: comments, id: comments.id, label: comments.body, language: comments.language },
  relation: { table: ideaRelations, id: ideaRelations.id, label: ideaRelations.type },
  source: { table: sources, id: sources.id, label: sources.title },
  initiative: {
    table: initiatives,
    id: initiatives.id,
    label: initiatives.title,
    language: initiatives.language,
  },
  outcome: {
    table: outcomes,
    id: outcomes.id,
    label: outcomes.summary,
    language: outcomes.language,
    parentHidden: (ctx) =>
      sql`exists(select 1 from initiatives i where i.id = outcomes.initiative_id and (i.hidden_at is not null or ${heldFromViewer(ctx, "initiative", sql`i.id`)}))`,
  },
  stage_transition: { table: stageTransitions, id: stageTransitions.id, label: stageTransitions.toStage },
  evaluation_submission: { table: evaluations, id: evaluations.submissionId, label: evaluations.rationale },
  involvement: { table: involvements, id: involvements.id, label: involvements.capacity },
  person: { table: people, id: people.id, label: people.displayName },
  topic: { table: topics, id: topics.id, label: topics.name },
  expertise: {
    table: personExpertise,
    id: personExpertise.id,
    label: sql`(select t.name from topics t where t.id = person_expertise.topic_id)`,
  },
  stance: { table: stances, id: stances.id, label: stances.kind },
  steward: { table: ideaStewards, id: ideaStewards.id, label: ideaStewards.role },
  activity_note: { table: activityNotes, id: activityNotes.id, label: sql`null::text` },
};

export async function activitySubjects(ctx: Ctx, items: (typeof activities.$inferSelect)[]) {
  const result = new Map<string, { label: string | null; hidden: boolean; language?: string }>();
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const ids = groups.get(item.subjectKind);
    if (ids) ids.push(item.subjectId);
    else groups.set(item.subjectKind, [item.subjectId]);
  }
  await Promise.all(
    [...groups].map(async ([kind, ids]) => {
      if (!Object.hasOwn(labels, kind)) return;
      const { table, id, label, language, parentHidden } = labels[kind as SubjectKind];
      // Use qualified outer columns even in a single-table Drizzle select (correlated subqueries).
      const outerId = sql`${table}.${sql.identifier(id.name)}`;
      const hidden = isModerator(ctx)
        ? sql`false`
        : sql`(exists(select 1 from ${contentVisibility} v where v.subject_kind = ${kind} and v.subject_id = ${outerId}) or ${heldFromViewer(ctx, kind, outerId)} or ${(typeof parentHidden === "function" ? parentHidden(ctx) : parentHidden) ?? sql`false`})`;
      const rows = await ctx.db
        .selectDistinct({
          id,
          hidden: sql<boolean>`${hidden}`,
          label: sql<string | null>`left(${label}, 200)`,
          language: sql<string | null>`${language ?? sql`null::text`}`,
        })
        .from(table)
        .where(inArray(id, ids));
      for (const row of rows)
        result.set(kind + ":" + row.id, {
          label: row.hidden ? null : row.label,
          hidden: row.hidden,
          ...(!row.hidden && row.language && { language: row.language }),
        });
    }),
  );
  return result;
}
