import { TelemetryRequest } from "@ideaproxima/contracts";
import { Hono } from "hono";
import type { Logger } from "pino";
import { webCls, webErrors, webVitals } from "../../observability/metrics";
import type { AppEnv } from "../env";
import { jsonBody } from "../input";

export const telemetryRoutes = (logger: Logger) =>
  new Hono<AppEnv>().post("/telemetry", async (c) => {
    const report = await jsonBody(c, TelemetryRequest);
    const { route } = report;
    if (report.kind === "error") {
      // Only label metrics with release values controlled by the deployment.
      const currentRelease = c.get("config").commit;
      const release =
        report.release === "unknown" || report.release === currentRelease ? currentRelease : "unknown";
      webErrors.inc({ route, release });
      logger.warn({ ...report, release, requestId: c.get("requestId") }, "browser error");
    } else {
      for (const metric of ["lcp", "inp", "ttfb"] as const) {
        const value = report[metric];
        if (value !== null) webVitals.observe({ metric, route }, value / 1000);
      }
      if (report.cls !== null) webCls.observe({ route }, report.cls);
    }
    return c.json({ ok: true as const });
  });
