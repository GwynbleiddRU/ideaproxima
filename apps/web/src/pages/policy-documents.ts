import { policyPages } from "@ideaproxima/contracts/routes";

export const policyFiles = {
  content: "content-policy",
  terms: "terms",
  privacy: "privacy",
  contact: "contact",
  help: "user-guide",
} satisfies Record<keyof typeof policyPages, string>;

const documentLinks = new Map(
  (Object.keys(policyFiles) as (keyof typeof policyFiles)[]).map((key) => [
    policyFiles[key] + ".md",
    "/" + policyPages[key],
  ]),
);

/** Rewrites links and adds anchors after CommonMark has escaped the document. */
export function policyHtml(html: string): string {
  return html
    .replace(/(<a href=")([^"]+)"/g, (original, opening: string, href: string) => {
      if (href.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(href)) return original;
      const [file, fragment] = href.replace(/^\.\//, "").split("#", 2);
      const route = documentLinks.get(file!);
      if (!route) throw new Error(`Policy link has no public document: ${href}`);
      return opening + route + (fragment ? "#" + fragment : "") + '"';
    })
    .replace(/<h([2-6])>(.*?)<\/h\1>/g, (_, level: string, heading: string) => {
      const slug = heading
        .toLowerCase()
        .replace(/<[^>]+>/g, "")
        .replace(/[^\p{L}\p{N}\p{M}\- _]/gu, "")
        .replace(/ /g, "-");
      return `<h${level} id="${slug}">${heading}</h${level}>`;
    });
}

/** Policy Markdown uses pipe tables with explicit leading and trailing separators. */
export function splitPolicy(source: string): (string | { head: string[]; rows: string[][] })[] {
  const cells = (line: string) =>
    line
      .trim()
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim());
  return source
    .split(/(^\|[^\n]+\|(?:\r?\n\|[^\n]+\|)+\r?$)/m)
    .filter((part) => part.trim())
    .map((part) => {
      const [head, separator, ...rows] = part.trim().split(/\r?\n/);
      if (!head?.startsWith("|") || !separator || !cells(separator).every((cell) => /^:?-{3,}:?$/.test(cell)))
        return part;
      return { head: cells(head), rows: rows.map(cells) };
    });
}
