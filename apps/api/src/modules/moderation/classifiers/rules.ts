import { createHash } from "node:crypto";
import type { ClassifierResult, ModerationClassifier, PostingContext, TextFingerprint } from "./types";

// Reviewed hostnames only. The reserved entry exercises the block-list without naming a live site.
const blockedHosts = new Set(["prize.invalid"]);
const shortHosts = new Set(["bit.ly", "t.co", "tinyurl.com"]);
const solicitation =
  /\b(?:buy|invest|join|compra|invierte|únete|compre|invista|junte-se|beli|investasi|bergabung|achetez|investissez|rejoignez|kaufen|investieren|beitreten)\b|покупа[ййте]+|инвестируй|вступай|购买|来买|投资|加入|購入|投資|参加して|구매|투자|가입|اشتر|استثمر|انضم|खरीदें|निवेश करें|जुड़ें/iu;
const payment =
  /\b(?:pay(?:ment)?|wallet|paga|pague|pagamento|bayar|pembayaran|payez|payer|zahlen|zahlung)\b|оплат|кошел[её]к|付款|支付|钱包|支払|送金|결제|지갑|ادفع|الدفع|محفظة|भुगतान|वॉलेट|\b0x[0-9a-f]{40}\b/iu;

export function fingerprint(text: string): TextFingerprint {
  const clean = text.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
  const exact = createHash("sha256").update(clean).digest("hex");
  // A 32-bit SimHash over character trigrams also works for scripts without word breaks.
  const chars = Array.from(clean);
  const weights = new Int32Array(32);
  for (let i = 0; i + 2 < chars.length; i++) {
    let h = 2166136261;
    for (const c of chars.slice(i, i + 3)) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
    for (let b = 0; b < 32; b++) weights[b] = weights[b]! + ((h >>> b) & 1 ? 1 : -1);
  }
  return { exact, similar: weights.reduce((n, w, b) => (w > 0 ? n | (1 << b) : n), 0), length: chars.length };
}
function near(a: TextFingerprint, b: TextFingerprint) {
  if (Math.min(a.length, b.length) < 30 || Math.min(a.length, b.length) / Math.max(a.length, b.length) < 0.85)
    return false;
  let diff = a.similar ^ b.similar,
    distance = 0;
  while (diff) {
    diff &= diff - 1;
    distance++;
  }
  return distance <= 3;
}

export function classifySpam(text: string, context?: PostingContext): ClassifierResult {
  const normalized = text.normalize("NFKC");
  const hosts: string[] = [];
  for (const [link] of normalized.matchAll(/https?:\/\/[^\s<>"，。！]+/giu)) {
    try {
      hosts.push(new URL(link).hostname.toLowerCase().replace(/\.$/, ""));
    } catch {
      /* malformed URL */
    }
  }
  const signals: string[] = [];
  if (hosts.length) signals.push("link");
  if (hosts.length >= 3) signals.push("multiple_links");
  if (hosts.some((h) => shortHosts.has(h))) signals.push("shortener");
  if (hosts.some((h) => blockedHosts.has(h))) signals.push("blocked_domain");
  if (/(?:^|[^\p{L}\p{N}_.+-])@[\p{L}\p{N}_]{3,}/u.test(normalized)) signals.push("contact");
  if (payment.test(normalized)) signals.push("payment");
  if (solicitation.test(normalized)) signals.push("solicitation");
  if (context?.recent.length) {
    const current = fingerprint(text);
    const matches = context.recent.filter((prev) => prev.exact === current.exact || near(prev, current));
    if (matches.length >= 2) signals.push("repetition");
  }
  const commercial = signals.some((s) =>
    ["payment", "solicitation", "blocked_domain", "repetition"].includes(s),
  );
  if (commercial && context) {
    if (context.postsLastMinute >= 5) signals.push("velocity");
    if ((context.ageHours ?? Infinity) < 72) signals.push("young_account");
  }
  // An ordinal feature score, not a probability. Single mentions of funds or links have little weight.
  const score = commercial
    ? Math.min(
        1,
        (signals.length +
          Number(signals.includes("blocked_domain")) +
          Number(signals.includes("repetition"))) /
          6,
      )
    : 0;
  return { label: score ? "controversial" : "safe", categories: signals, scores: { spam: score } };
}
export const rules: ModerationClassifier = {
  id: "rules@1",
  role: "rules",
  usesPostingContext: true,
  healthy: async () => true,
  classify: async ({ text, posting }) => classifySpam(text, posting),
};
