import { z } from "zod";
import { documentPaths } from "./routes";

const common = {
  route: z.enum(["unmatched", ...documentPaths()]),
  release: z.string().regex(/^(?:[0-9a-f]{7,64}|unknown)$/i),
};
const milliseconds = z.number().min(0).max(3_600_000).nullable();

export const TelemetryRequest = z.discriminatedUnion("kind", [
  z.strictObject({
    ...common,
    kind: z.literal("error"),
    // Controlled descriptions prevent messages and stacks carrying URLs, tokens or user text.
    message: z.enum(["Uncaught error", "Unhandled rejection", "Route error"]),
    asset: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,120}-[A-Za-z0-9_-]{8}\.js$/)
      .nullable(),
    line: z.int().min(0).max(1_000_000),
    column: z.int().min(0).max(1_000_000),
  }),
  z.strictObject({
    ...common,
    kind: z.literal("vitals"),
    lcp: milliseconds,
    inp: milliseconds,
    cls: z.number().min(0).max(1000).nullable(),
    ttfb: milliseconds,
    connection: z.enum(["slow-2g", "2g", "3g", "4g", "unknown"]),
  }),
]);
export type TelemetryReport = z.infer<typeof TelemetryRequest>;
