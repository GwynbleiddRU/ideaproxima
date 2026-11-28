import { eq, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn, AnyPgTable } from "drizzle-orm/pg-core";
import type { ModeratableKind } from "@ideaproxima/contracts";
import type { Database, Schema } from "../../db/client";
import {
  activityNotes,
  argumentsTable,
  claims,
  comments,
  evaluations,
  evidence,
  ideaRelations,
  ideaRevisions,
  ideas,
  initiatives,
  involvements,
  outcomes,
  people,
  personExpertise,
  sources,
  stageTransitions,
} from "../../db/schema";

type HideableTable = Extract<Schema[keyof Schema], { hiddenAt: AnyPgColumn }>;
type SurfaceGroup = (
  { table: HideableTable; whole: Record<string, AnyPgColumn> } | { table: AnyPgTable; whole?: undefined }
) & {
  id: AnyPgColumn;
  language?: AnyPgColumn | SQL;
  fields?: Record<string, AnyPgColumn>;
  /** Independently redactable fields covered by the contribution’s recorded language. */
  languageFields?: readonly string[];
};

/** A whole-subject hide covers every column in `whole` as well as independently redactable fields. */
export const surfaces: Record<ModeratableKind, SurfaceGroup> = {
  idea: {
    table: ideas,
    id: ideas.id,
    language: ideas.language,
    whole: { title: ideas.title, summary: ideas.summary, tags: ideas.tags },
  },
  revision: {
    table: ideaRevisions,
    id: ideaRevisions.id,
    language: sql`coalesce(${ideaRevisions.content}->>'language', 'und')`,
    whole: { content: ideaRevisions.content },
    fields: { changeNote: ideaRevisions.changeNote, decisionNote: ideaRevisions.decisionNote },
  },
  claim: { table: claims, id: claims.id, language: claims.language, whole: { statement: claims.statement } },
  evidence: {
    table: evidence,
    id: evidence.id,
    language: evidence.language,
    languageFields: ["limitations"],
    whole: { summary: evidence.summary },
    fields: {
      limitations: evidence.limitations,
      locator: evidence.locator,
      withdrawnReason: evidence.withdrawnReason,
    },
  },
  argument: {
    table: argumentsTable,
    id: argumentsTable.id,
    language: argumentsTable.language,
    whole: { title: argumentsTable.title, body: argumentsTable.body },
  },
  comment: { table: comments, id: comments.id, language: comments.language, whole: { body: comments.body } },
  source: {
    table: sources,
    id: sources.id,
    whole: {
      title: sources.title,
      authors: sources.authors,
      venue: sources.venue,
      doi: sources.doi,
      url: sources.url,
    },
  },
  initiative: {
    table: initiatives,
    id: initiatives.id,
    language: initiatives.language,
    whole: { title: initiatives.title, description: initiatives.description },
    fields: { organization: initiatives.organization, url: initiatives.url },
  },
  outcome: {
    table: outcomes,
    id: outcomes.id,
    language: outcomes.language,
    whole: { summary: outcomes.summary, lessons: outcomes.lessons },
  },
  evaluation_submission: {
    table: evaluations,
    id: evaluations.submissionId,
    fields: { rationale: evaluations.rationale },
  },
  relation: { table: ideaRelations, id: ideaRelations.id, fields: { rationale: ideaRelations.rationale } },
  involvement: { table: involvements, id: involvements.id, fields: { note: involvements.note } },
  stage_transition: {
    table: stageTransitions,
    id: stageTransitions.id,
    fields: { rationale: stageTransitions.rationale },
  },
  person: {
    table: people,
    id: people.id,
    fields: { displayName: people.displayName, bio: people.bio, affiliation: people.affiliation },
  },
  expertise: { table: personExpertise, id: personExpertise.id, fields: { note: personExpertise.note } },
  activity_note: { table: activityNotes, id: activityNotes.id, fields: { note: activityNotes.note } },
};

/** Notes without a recorded language use und. Each rating in a submission records the same rationale. */
export async function loadSurface(db: Database, kind: ModeratableKind, id: string, field: string) {
  const group = surfaces[kind];
  const column = Object.entries({ ...group.whole, ...group.fields }).find(([key]) => key === field)?.[1];
  if (!column) return null;
  const language =
    group.fields?.[field] && !group.languageFields?.includes(field) ? undefined : group.language;
  const [row] = await db
    .select({ text: sql<string | null>`${column}::text`, language: sql<string>`${language ?? sql`'und'`}` })
    .from(group.table)
    .where(eq(group.id, id))
    .limit(1);
  return row ?? null;
}
