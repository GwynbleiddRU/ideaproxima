import { createHash } from "node:crypto";
import { asc, desc, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { PageQuery } from "@ideaproxima/contracts";
import { isUuid } from "../../lib/ids";
import { DomainError } from "@ideaproxima/domain";

/** Search retains its bounded offset. Streams use time and ID; list scopes bind fact and ranking cursors. */
export type Cursor =
  { o: number } | { t: string; id: string } | { f: string; id: string; v?: number; g?: string };

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeCursor(raw: string | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Cursor;
    if ("f" in value && typeof value.f === "string" && typeof value.id === "string" && isUuid(value.id))
      return value;
    if ("o" in value && Number.isInteger(value.o) && value.o >= 0) return value;
    if ("t" in value && typeof value.t === "string" && typeof value.id === "string") return value;
  } catch {
    // fall through
  }
  throw new DomainError("validation_failed", "invalid_cursor");
}

export function offsetFrom(raw: string | undefined): number {
  const c = decodeCursor(raw);
  if (!c) return 0;
  if (!("o" in c)) throw new DomainError("validation_failed", "wrong_cursor_type");
  if (c.o > 10_000) throw new DomainError("validation_failed", "offset_limit_exceeded");
  return c.o;
}

export function keysetFrom(raw: string | undefined): { t: Date; id: string } | null {
  const c = decodeCursor(raw);
  if (!c) return null;
  if (!("t" in c)) throw new DomainError("validation_failed", "wrong_cursor_type");
  return { t: new Date(c.t), id: c.id };
}

/** Given `limit + 1` fetched rows, returns the page and whether there is more. */
export function splitPage<T>(rows: T[], limit: number): { items: T[]; hasMore: boolean } {
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

export const fingerprint = (values: unknown[]) =>
  createHash("sha256").update(JSON.stringify(values)).digest("base64url");

export function scopedCursor(raw: string | undefined, scope: string) {
  const cursor = decodeCursor(raw);
  if (cursor && (!("f" in cursor) || cursor.f !== scope))
    throw new DomainError("validation_failed", "invalid_cursor");
  return cursor;
}

/** Facts keep their IDs and ordering columns even after withdrawal. Looking up the anchor
 * in SQL preserves PostgreSQL's timestamp precision. The last column is always the unique ID. */
export function factPage(query: PageQuery, scope: string, columns: AnyPgColumn[], descending = false) {
  const id = columns[columns.length - 1]!;
  const cursor = scopedCursor(query.cursor, scope);
  const keys = sql.join(
    columns.map((c) => sql`${c.table}.${sql.identifier(c.name)}`),
    sql`, `,
  );
  const after: SQL | undefined = cursor
    ? sql`(${keys}) ${descending ? sql`<` : sql`>`} (select ${keys} from ${id.table} where ${id.table}.${sql.identifier(id.name)} = ${cursor.id})`
    : undefined;
  return {
    after,
    order: columns.map((c) => (descending ? desc(c) : asc(c))),
    take: query.limit + 1,
    slice<T>(rows: T[], key: (row: T) => string) {
      const { items, hasMore } = splitPage(rows, query.limit);
      return {
        items,
        nextCursor: hasMore ? encodeCursor({ f: scope, id: key(items[items.length - 1]!) }) : null,
      };
    },
  };
}
