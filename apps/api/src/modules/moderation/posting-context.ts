import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import type { ModeratableKind } from "@ideaproxima/contracts";
import type { Database } from "../../db/client";
import { accounts, activities } from "../../db/schema";
import { KNOWLEDGE_ACTIONS } from "../shared/activity";
import { fingerprint } from "./classifiers/rules";
import type { PostingContext } from "./classifiers/types";
import { surfaces } from "./surfaces";

/** Bound work per subject. Compare distinct recent posts of the same kind and field. */
export async function postingContext(
  db: Database,
  author: string,
  subject: { kind: ModeratableKind; field: string; id: string },
): Promise<PostingContext> {
  const now = Date.now();
  const [[account], events] = await Promise.all([
    db.select({ createdAt: accounts.createdAt }).from(accounts).where(eq(accounts.personId, author)),
    db
      .select({ kind: activities.subjectKind, id: activities.subjectId, time: activities.occurredAt })
      .from(activities)
      .where(
        and(
          eq(activities.actorId, author),
          gt(activities.occurredAt, new Date(now - 3600000)),
          inArray(activities.action, KNOWLEDGE_ACTIONS),
        ),
      )
      .orderBy(desc(activities.occurredAt))
      .limit(20),
  ]);
  const ids = [
    ...new Set(events.filter((e) => e.kind === subject.kind && e.id !== subject.id).map((e) => e.id)),
  ];
  const group = surfaces[subject.kind];
  const column = { ...group.whole, ...group.fields }[subject.field];
  const authorColumn = group.fieldAuthors?.[subject.field] ?? group.author;
  const previous =
    ids.length && column
      ? await db
          .select({ text: sql<string | null>`left(${column}::text,1200)` })
          .from(group.table)
          .where(and(inArray(group.id, ids), sql`${authorColumn} = ${author}`))
          .limit(20)
      : [];
  return {
    recent: previous.flatMap((p) => (p.text ? [fingerprint(p.text)] : [])),
    postsLastMinute: events.filter((e) => e.time.getTime() >= now - 60000).length,
    ageHours: account ? (now - account.createdAt.getTime()) / 3600000 : undefined,
  };
}
