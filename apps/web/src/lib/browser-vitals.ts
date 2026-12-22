import { onCLS, onINP, onLCP, onTTFB, type Metric } from "web-vitals";
import type { BrowserReporter } from "./browser-telemetry";

export function watchVitals(reporter: BrowserReporter, route: string) {
  const timings: Record<"LCP" | "INP" | "CLS" | "TTFB", number | null> = {
    LCP: null,
    INP: null,
    CLS: null,
    TTFB: null,
  };
  const record = ({ name, value }: Metric) => {
    if (
      name in timings &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= (name === "CLS" ? 1000 : 3_600_000)
    )
      timings[name as keyof typeof timings] = value;
  };
  onCLS(record, { reportAllChanges: true });
  onINP(record, { reportAllChanges: true });
  onLCP(record, { reportAllChanges: true });
  onTTFB(record);
  const flush = () => {
    if (Object.values(timings).every((value) => value === null)) return;
    const navigatorWithConnection = navigator as Navigator & { connection?: { effectiveType?: string } };
    const type = navigatorWithConnection.connection?.effectiveType;
    const connection =
      type === "slow-2g" || type === "2g" || type === "3g" || type === "4g" ? type : "unknown";
    reporter.vitals({
      route,
      lcp: timings.LCP,
      inp: timings.INP,
      cls: timings.CLS,
      ttfb: timings.TTFB,
      connection,
    });
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  addEventListener("pagehide", flush, { once: true });
}
