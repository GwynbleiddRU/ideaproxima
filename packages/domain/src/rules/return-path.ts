/** Preserve the original query and fragment when the destination stays inside the application. */
export function localReturnPath(input: unknown): string | undefined {
  if (typeof input !== "string" || input.length > 2048 || !input.startsWith("/")) return undefined;
  if (
    input.includes("\\") ||
    Array.from(input).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  )
    return undefined;
  const path = input.split(/[?#]/, 1)[0]!;
  let decoded = path;
  for (let pass = 0; pass < 5; pass++) {
    if (
      decoded.startsWith("//") ||
      decoded.includes("\\") ||
      Array.from(decoded).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) ||
      decoded.split("/").some((part) => part === "." || part === "..")
    )
      return undefined;
    if (!decoded.includes("%") || (pass > 0 && !/%[0-9a-f]{2}/i.test(decoded))) return input;
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return undefined;
    }
  }
  return undefined;
}
