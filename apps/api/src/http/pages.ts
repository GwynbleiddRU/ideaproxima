import { DomainError } from "@ideaproxima/domain";
import { pageMessages as messages } from "@ideaproxima/i18n";
import { documentPaths, entities, utilities, type EntityKind } from "@ideaproxima/contracts/routes";
import { isUuid } from "../lib/ids";
import { getTopic } from "../modules/catalog/service";
import { findIdea } from "../modules/ideas/queries";
import { getPublicPerson } from "../modules/identity/service";
import { findClaim, getSource } from "../modules/knowledge/service";
import type { Ctx } from "../modules/shared/context";
import { personRefs, topicRefsByIdea } from "../modules/shared/refs";

const patterns = documentPaths().map((path) => ({
  pattern: new RegExp("^" + path.replace(/\$\w+/g, "([^/]+)") + "/?$"),
  kind: (Object.keys(entities) as EntityKind[]).find((key) => "/" + entities[key] === path),
  utility: Object.values(utilities).some((route) => "/" + route === path),
}));

export function matchPage(path: string) {
  for (const { pattern, kind, utility } of patterns) {
    const match = pattern.exec(path);
    if (!match) continue;
    if (!kind) return utility ? "utility" : "shell";
    try {
      const ref = decodeURIComponent(match[1]!);
      if (!/[/\0]/.test(ref)) return { kind, ref };
    } catch {
      /* malformed URL */
    }
    break;
  }
  return "missing";
}

export function robots(origin: string) {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /v1/",
    ...Object.values(utilities).map((route) => "Disallow: /" + route.replace(/\$\w+/g, "*")),
    "Sitemap: " + origin + "/sitemap.xml",
    "",
  ].join("\n");
}

interface Preview {
  path: string;
  title: string;
  summary: string;
  language?: string;
  topics?: { slug: string; name: string }[];
  schema?: Record<string, unknown>;
  idPath?: string;
}

// Use the API's visibility lookups and projected fields. Avoid loading discussions, profile histories or ratings.
export async function preview(ctx: Ctx, kind: EntityKind, ref: string): Promise<Preview | null> {
  try {
    switch (kind) {
      case "idea": {
        const idea = await findIdea(ctx, ref);
        const [authors, topics] = await Promise.all([
          personRefs(ctx, [idea.proposedBy]),
          topicRefsByIdea(ctx.db, [idea.id]),
        ]);
        const author = authors.get(idea.proposedBy);
        return {
          path: "/ideas/" + encodeURIComponent(idea.slug),
          idPath: "/ideas/" + idea.id,
          title: idea.title,
          summary: idea.summary,
          language: idea.language,
          topics: topics.get(idea.id) ?? [],
          schema: {
            "@type": "CreativeWork",
            dateCreated: idea.createdAt,
            dateModified: idea.updatedAt,
            author: author ? [{ "@type": "Person", name: author.displayName }] : [],
          },
        };
      }
      case "topic": {
        const topic = await getTopic(ctx, ref, "en");
        return {
          path: "/topics/" + encodeURIComponent(topic.slug),
          title: topic.name,
          summary: topic.description,
          topics: topic.children,
          language: "en",
        };
      }
      case "person": {
        const person = await getPublicPerson(ctx, ref);
        return {
          path: "/people/" + encodeURIComponent(person.handle),
          title: person.displayName,
          summary: person.bio || person.affiliation || "@" + person.handle,
          schema: { "@type": "Person", alternateName: person.handle },
        };
      }
      case "claim": {
        if (!isUuid(ref)) return null;
        const claim = await findClaim(ctx, ref);
        return {
          path: "/claims/" + claim.id,
          title: claim.statement,
          summary: claim.statement,
          language: claim.language,
        };
      }
      case "source": {
        if (!isUuid(ref)) return null;
        const source = await getSource(ctx, ref);
        return {
          path: "/sources/" + source.id,
          title: source.title,
          summary: [source.authors, source.venue, source.year].filter(Boolean).join(" · ") || source.title,
        };
      }
    }
  } catch (error) {
    if (error instanceof DomainError && error.code === "not_found") return null;
    throw error;
  }
}

const html = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const jsonLd = (data: unknown) =>
  JSON.stringify(data).replace(
    /[<>&\u2028\u2029]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );

function excerpt(text: string) {
  const chars = Array.from(text.trim().replace(/\s+/gu, " "));
  if (chars.length <= 160) return chars.join("");
  const first = chars.slice(0, 159).join("");
  const words = chars[159] === " " ? first : first.replace(/\s+\S*$/u, "");
  return (words.length >= 110 ? words : first) + "…";
}

export function renderPage(template: string, origin: string, page?: Preview | "utility" | "missing") {
  const noindex = typeof page === "string";
  const item = noindex ? undefined : page;
  const title = item?.title ?? messages.site;
  const description = excerpt(item?.summary || messages.description);
  const url = origin + (item?.path ?? "/");
  const language = item?.language !== "und" ? item?.language : undefined;
  const head = [`<title data-preview>${html(title)}${item ? " · " + messages.site : ""}</title>`];
  if (noindex) head.push('<meta name="robots" content="noindex" data-preview>');
  else {
    head.push(
      `<meta name="description" content="${html(description)}" data-preview>`,
      '<meta name="twitter:card" content="summary" data-preview>',
    );
    if (item) head.push(`<link rel="canonical" href="${html(url)}" data-preview>`);
    const og = {
      type: item?.schema?.["@type"] === "Person" ? "profile" : item?.idPath ? "article" : "website",
      title,
      description,
      site_name: messages.site,
      image: origin + "/preview.png",
      url: item ? url : undefined,
      locale: language?.replaceAll("-", "_"),
    };
    for (const [name, value] of Object.entries(og)) {
      if (value) head.push(`<meta property="og:${name}" content="${html(value)}" data-preview>`);
    }
    if (item) {
      const data = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        url,
        name: title,
        description,
        inLanguage: language,
        about: item.topics?.map((t) => t.name),
        ...item.schema,
      };
      head.push(`<script type="application/ld+json" data-preview>${jsonLd(data)}</script>`);
    }
  }
  const topics = item?.topics
    ?.map((t) => `<a href="/topics/${html(encodeURIComponent(t.slug))}">${html(t.name)}</a>`)
    .join(" · ");
  const body = item
    ? [
        `<main data-preview dir="auto"${language ? ' lang="' + html(language) + '"' : ""}>`,
        `<h1>${html(title)}</h1>`,
        item.summary && item.summary !== title ? `<p>${html(item.summary)}</p>` : "",
        topics ? `<p>${topics}</p>` : "",
        `<a lang="en" href="${html(url)}">${html(messages.open)}</a></main>`,
      ].join("")
    : "";
  return template.replace(/<!--page-head-->[\s\S]*?<!--\/page-head-->|<!--page-body-->/g, (marker) =>
    marker === "<!--page-body-->" ? body : head.join("\n"),
  );
}
