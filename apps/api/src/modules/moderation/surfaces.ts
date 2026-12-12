import { eq, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn, AnyPgTable } from "drizzle-orm/pg-core";
import { DomainError, notFound } from "@ideaproxima/domain";
import type { ModeratableKind, ModerationTarget } from "@ideaproxima/contracts";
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
  author: AnyPgColumn | SQL;
  fieldAuthors?: Record<string, AnyPgColumn | SQL>;
  otherWholeAuthor?: AnyPgColumn | SQL;
  fieldLanguages?: Record<string, SQL>;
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
    author: ideas.proposedBy,
    fieldAuthors: Object.fromEntries(
      ["title", "summary", "tags"].map((field) => [
        field,
        sql`(select r.author_id from idea_revisions r where r.id=ideas.current_revision_id)`,
      ]),
    ),
    otherWholeAuthor: sql`(select r.author_id from idea_revisions r where r.id = ideas.current_revision_id)`,
    language: ideas.language,
    whole: { title: ideas.title, summary: ideas.summary, tags: ideas.tags },
  },
  revision: {
    table: ideaRevisions,
    id: ideaRevisions.id,
    author: ideaRevisions.authorId,
    fieldAuthors: { decisionNote: ideaRevisions.decidedBy },
    otherWholeAuthor: ideaRevisions.decidedBy,
    language: sql`coalesce(${ideaRevisions.content}->>'language', 'und')`,
    whole: { content: ideaRevisions.content },
    fields: { changeNote: ideaRevisions.changeNote, decisionNote: ideaRevisions.decisionNote },
  },
  claim: {
    table: claims,
    id: claims.id,
    author: claims.createdBy,
    language: claims.language,
    whole: { statement: claims.statement },
  },
  evidence: {
    table: evidence,
    id: evidence.id,
    author: evidence.contributedBy,
    fieldAuthors: {
      withdrawnReason: sql`coalesce((select a.actor_id from activities a where a.action = 'evidence.withdrawn' and a.subject_kind = 'evidence' and a.subject_id = evidence.id order by a.id desc limit 1),evidence.contributed_by)`,
    },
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
    author: argumentsTable.authorId,
    language: argumentsTable.language,
    whole: { title: argumentsTable.title, body: argumentsTable.body },
  },
  comment: {
    table: comments,
    id: comments.id,
    author: comments.authorId,
    language: comments.language,
    whole: { body: comments.body },
  },
  source: {
    table: sources,
    id: sources.id,
    author: sources.registeredBy,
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
    author: initiatives.createdBy,
    language: initiatives.language,
    whole: { title: initiatives.title, description: initiatives.description },
    fields: { organization: initiatives.organization, url: initiatives.url },
  },
  outcome: {
    table: outcomes,
    id: outcomes.id,
    author: outcomes.recordedBy,
    language: outcomes.language,
    whole: { summary: outcomes.summary, lessons: outcomes.lessons },
  },
  evaluation_submission: {
    table: evaluations,
    id: evaluations.submissionId,
    author: evaluations.evaluatorId,
    fields: { rationale: evaluations.rationale },
  },
  relation: {
    table: ideaRelations,
    id: ideaRelations.id,
    author: ideaRelations.proposedBy,
    fields: { rationale: ideaRelations.rationale },
  },
  involvement: {
    table: involvements,
    id: involvements.id,
    author: involvements.personId,
    fields: { note: involvements.note },
  },
  stage_transition: {
    table: stageTransitions,
    id: stageTransitions.id,
    author: stageTransitions.decidedBy,
    fields: { rationale: stageTransitions.rationale },
  },
  person: {
    table: people,
    id: people.id,
    author: people.id,
    fields: { displayName: people.displayName, bio: people.bio, affiliation: people.affiliation },
  },
  expertise: {
    table: personExpertise,
    id: personExpertise.id,
    author: personExpertise.personId,
    fields: { note: personExpertise.note },
  },
  activity_note: {
    table: activityNotes,
    id: activityNotes.id,
    author: sql`(select a.actor_id from activities a where a.id = activity_notes.activity_id)`,
    fieldLanguages: {
      note: sql`coalesce((select d.language from moderation_decisions d where d.id = activity_notes.activity_id), 'und')`,
    },
    fields: { note: activityNotes.note },
  },
};

/** Notes without a recorded language use und. Each rating in a submission records the same rationale. */
export async function loadSurface(
  db: Database,
  kind: ModeratableKind,
  id: string,
  field: string,
  lock = false,
) {
  const group = surfaces[kind];
  const column = Object.entries({ ...group.whole, ...group.fields }).find(([key]) => key === field)?.[1];
  if (!column) return null;
  const language = surfaceLanguage(group, field);
  const text =
    kind === "idea" && field === "tags" ? sql`array_to_string(${column}, E'\\n')` : sql`${column}::text`;
  const query = db
    .select({
      revision: kind === "idea" ? sql<string | null>`ideas.current_revision_id` : sql<null>`null::uuid`,
      text: sql<string | null>`${text}`,
      language: sql<string>`${language ?? sql`'und'`}`,
      authorId: sql<string | null>`${group.fieldAuthors?.[field] ?? group.author}`,
    })
    .from(group.table)
    .where(eq(group.id, id))
    .limit(1);
  const [row] = await (lock ? query.for("share") : query);
  return row ?? null;
}

function surfaceLanguage(group: SurfaceGroup, field: string) {
  return (
    group.fieldLanguages?.[field] ??
    (group.fields && Object.hasOwn(group.fields, field) && !group.languageFields?.includes(field)
      ? undefined
      : group.language)
  );
}

/** Resolve authorship and language from the selected field, including a reviewer's revision decision note. */
export async function caseSubject(db: Database, target: ModerationTarget, snapshot = false) {
  const group = surfaces[target.kind];
  const field = target.field ?? "";
  if (field ? !group.fields || !Object.hasOwn(group.fields, field) : !group.whole && target.kind !== "person")
    throw new DomainError("validation_failed", "invalid_visibility_target");
  const columns = field ? { [field]: group.fields![field]! } : { ...group.whole, ...group.fields };
  const fields = snapshot
    ? Object.entries(columns).map(([key, column]) => sql`${key}::text, ${column}::text`)
    : [];
  const wholeHidden = group.whole ? sql`${group.table.hiddenAt} is not null` : sql`false`;
  const fieldHidden = field
    ? sql`exists(select 1 from content_visibility v where v.subject_kind=${target.kind} and v.subject_id=${target.id} and v.field=${field})`
    : sql`false`;
  const [row] = await db
    .select({
      authorId: sql<string | null>`${group.fieldAuthors?.[field] ?? group.author}`,
      otherAuthorId: sql<string | null>`${(!field && group.otherWholeAuthor) || sql`null`}`,
      language: sql<string>`${surfaceLanguage(group, field) ?? sql`'und'`}`,
      snapshot: sql<Record<string, string | null>>`jsonb_build_object(${sql.join(fields, sql`, `)})`,
      hidden: sql<boolean>`${wholeHidden} or ${fieldHidden}`,
    })
    .from(group.table)
    .where(eq(group.id, target.id))
    .limit(1);
  if (!row) throw notFound("visibility_subject_not_found");
  return row;
}
