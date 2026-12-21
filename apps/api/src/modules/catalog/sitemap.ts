import { inArray, sql } from "drizzle-orm";
import { queryRows } from "../../db/client";
import { heldFromViewer, visibleIdea } from "../moderation/holds";
import { KNOWLEDGE_ACTIONS } from "../shared/activity";
import type { Ctx } from "../shared/context";

export const shardSize = 50_000;
const maxFiles = 50_000;
type Collection = "ideas" | "people" | "topics";
interface Entry {
  key: string | null;
  modified: Date | string;
}

const xml = (tag: string, body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</${tag}>`;
const location = (url: string) =>
  `<loc>${url.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</loc>`;

async function index(ctx: Ctx, origin: string) {
  const [counts] = await queryRows<Record<Collection, number>>(
    ctx.db,
    sql`select
    (select count(*) from ideas) as ideas,(select count(*) from people) as people,
    (select count(*) from topics) as topics`,
  );
  const links: string[] = [];
  for (const name of ["topics", "ideas", "people"] as const) {
    const pages = Math.ceil(Number(counts![name]) / shardSize);
    if (links.length + pages > maxFiles) throw new Error("Sitemap index limit exceeded");
    for (let n = 1; n <= pages; n++) {
      const suffix = name === "topics" && n === 1 ? "" : "-" + n;
      links.push("<sitemap>" + location(`${origin}/sitemaps/${name}${suffix}.xml`) + "</sitemap>");
    }
  }
  return xml("sitemapindex", links.join("\n"));
}

// Reuse the ledger's contribution vocabulary and anonymous parent/subject visibility. Registration,
// profile changes and moderation actions do not qualify. A link cannot stand in for a hidden claim.
function contributor(ctx: Ctx) {
  return sql`exists(select 1 from activities a where a.actor_id=p.id
   and ${inArray(sql`a.action`, [...KNOWLEDGE_ACTIONS, "source.registered"])}
   and not exists(select 1 from content_visibility v where v.subject_kind=a.subject_kind and v.subject_id=a.subject_id and v.field='')
   and not ${heldFromViewer(ctx, sql`a.subject_kind`, sql`a.subject_id`)}
   and not exists(select 1 from ideas i where i.id=any(a.idea_ids) and
      (i.hidden_at is not null or not ${visibleIdea(ctx, sql`i.current_revision_id`)}))
   and (a.subject_kind<>'idea_claim' or exists(select 1 from idea_claims l join claims c on c.id=l.claim_id
      where l.id=a.subject_id and l.removed_at is null and c.hidden_at is null and not ${heldFromViewer(ctx, "claim", sql`c.id`)})))`;
}

async function entries(ctx: Ctx, name: Collection, n: number) {
  const table = sql.identifier(name);
  // Resolve only the key at the numbered boundary. Seek from that key and cap recorded rows
  // before applying visibility, so even a completely obscured shard keeps its place.
  const start =
    n === 1
      ? sql``
      : sql`where t.id >= (
    select ranked.id from (select b.id,row_number() over(order by b.id) as position from ${table} b) ranked
    where ranked.position=${(n - 1) * shardSize + 1} limit 1)`;
  const fields = {
    ideas: sql`t.slug,t.updated_at,t.current_revision_id,t.hidden_at`,
    people: sql`t.handle,t.created_at,t.deactivated_at`,
    topics: sql`t.slug,t.created_at`,
  };
  const projection = {
    ideas: sql`case when p.hidden_at is null and ${visibleIdea(ctx, sql`p.current_revision_id`)} then p.slug end as key,p.updated_at as modified`,
    people: sql`case when p.deactivated_at is null and ${contributor(ctx)} then p.handle end as key,p.created_at as modified`,
    topics: sql`p.slug as key,p.created_at as modified`,
  };
  return queryRows<Entry>(
    ctx.db,
    sql`select ${projection[name]} from
    (select t.id,${fields[name]} from ${table} t ${start} order by t.id limit ${shardSize}) p order by p.id`,
  );
}

export async function sitemap(ctx: Ctx, path: string, origin: string) {
  if (path === "/sitemap.xml") return index(ctx, origin);
  const match = /^\/sitemaps\/(ideas|people|topics)-([1-9]\d{0,4})\.xml$/.exec(path);
  const topics = path === "/sitemaps/topics.xml";
  if (!topics && (!match || (match[1] === "topics" && match[2] === "1"))) return null;
  const name = topics ? "topics" : (match![1] as Collection);
  const n = topics ? 1 : Number(match![2]);
  if (n > maxFiles) return null;
  const rows = await entries(ctx, name, n);
  if (!rows.length) return null;
  return xml(
    "urlset",
    rows
      .map(({ key, modified }) =>
        key === null
          ? ""
          : `<url>${location(origin + "/" + name + "/" + encodeURIComponent(key))}<lastmod>${new Date(modified).toISOString()}</lastmod></url>`,
      )
      .join(""),
  );
}
