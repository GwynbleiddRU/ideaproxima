/** Qwen's byte-level tokenizer needs at most one token per UTF-8 byte of member text.
 * Prefer paragraph boundaries, including for scripts without word separators. */
export function chunkText(text: string, limit = 40) {
  const chunks: string[] = [];
  let current = "",
    bytes = 0;
  function flush() {
    chunks.push(current.trim());
    current = Array.from(current).slice(-24).join("");
    bytes = Buffer.byteLength(current);
  }
  for (const paragraph of text.split(/\n\s*\n/u)) {
    if (bytes && bytes + Buffer.byteLength(paragraph) + 2 > 1200) flush();
    if (current) {
      current += "\n\n";
      bytes += 2;
    }
    for (const char of paragraph) {
      const size = Buffer.byteLength(char);
      if (bytes + size > 1200) flush();
      if (chunks.length === limit) return { chunks, truncated: true };
      current += char;
      bytes += size;
    }
  }
  if (current.trim() && chunks.length < limit) {
    chunks.push(current.trim());
    return { chunks, truncated: false };
  }
  return { chunks, truncated: chunks.length === limit && !!current.trim() };
}
