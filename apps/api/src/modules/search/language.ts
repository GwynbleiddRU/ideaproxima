import { detectLanguage } from "@ideaproxima/i18n/detect";
import { inArray } from "drizzle-orm";
import { canonicalLanguage, DomainError } from "@ideaproxima/domain";
import type { Database } from "../../db/client";
import { ideas } from "../../db/schema";

export function contributionLanguage(declared: string | undefined, text: string): string | undefined {
  if (declared === undefined) return detectLanguage(text);
  const tag = canonicalLanguage(declared);
  if (!tag) throw new DomainError("validation_failed", "invalid_request");
  return tag;
}

/** A shared claim can belong to ideas in different languages. Inherit only an unambiguous value. */
export async function inheritedLanguage(db: Database, ideaIds: string[]): Promise<string> {
  if (!ideaIds.length) return "und";
  const rows = await db
    .selectDistinct({ language: ideas.language })
    .from(ideas)
    .where(inArray(ideas.id, ideaIds))
    .limit(2);
  return rows.length === 1 ? rows[0]!.language : "und";
}
