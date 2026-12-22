import { documentPaths } from "@ideaproxima/contracts/routes";
import type { TelemetryReport } from "@ideaproxima/contracts";

type ErrorReport = Extract<TelemetryReport, { kind: "error" }>;
type VitalsReport = Extract<TelemetryReport, { kind: "vitals" }>;
type Diagnostics = Pick<ErrorReport, "asset" | "line" | "column">;
const positions = (value: number) =>
  Number.isInteger(value) && value >= 0 && value <= 1_000_000 ? value : 0;
const allowedRoutes = new Set(documentPaths());

function reportRoute(matched: string | undefined) {
  if (!matched) return "unmatched";
  const pattern = matched.replace(/\/$/, "") || "/";
  return allowedRoutes.has(pattern) ? pattern : "unmatched";
}

export function createBrowserReporter(
  routePattern: () => string | undefined,
  release: string,
  beacon: (body: Blob) => boolean,
) {
  const sent = new Set<TelemetryReport["kind"]>();
  function send(report: TelemetryReport) {
    if (sent.has(report.kind)) return;
    sent.add(report.kind);
    try {
      beacon(new Blob([JSON.stringify(report)], { type: "application/json" }));
    } catch {
      // The beacon is best-effort. Never fall back to another request or report a reporting error.
    }
  }
  return {
    error(message: ErrorReport["message"], diagnostics?: Diagnostics) {
      send({
        kind: "error",
        message,
        route: reportRoute(routePattern()),
        release,
        asset: diagnostics?.asset ?? null,
        line: diagnostics?.line ?? 0,
        column: diagnostics?.column ?? 0,
      });
    },
    vitals(values: Omit<VitalsReport, "kind" | "release">) {
      send({ kind: "vitals", release, ...values });
    },
  };
}

export type BrowserReporter = ReturnType<typeof createBrowserReporter>;

export function watchBrowserErrors(reporter: BrowserReporter, browser: Window) {
  const error = (event: ErrorEvent) => {
    let asset: string | null = null;
    try {
      const url = new URL(event.filename);
      if (url.origin === browser.location.origin && !url.search && !url.hash)
        asset = /^\/assets\/([A-Za-z0-9_-]{1,120}-[A-Za-z0-9_-]{8}\.js)$/.exec(url.pathname)?.[1] ?? null;
    } catch {
      // Inline and unavailable filenames do not identify a build asset.
    }
    reporter.error("Uncaught error", {
      asset,
      line: asset ? positions(event.lineno) : 0,
      column: asset ? positions(event.colno) : 0,
    });
  };
  const rejection = () => reporter.error("Unhandled rejection");
  browser.addEventListener("error", error);
  browser.addEventListener("unhandledrejection", rejection);
  return () => {
    browser.removeEventListener("error", error);
    browser.removeEventListener("unhandledrejection", rejection);
  };
}

export const reportRouteError = () => browserReporter?.error("Route error");
let browserReporter: BrowserReporter | undefined;

export function startBrowserTelemetry(
  routePattern: () => string | undefined,
  initialRoutePattern: () => string | undefined,
) {
  if (!navigator.sendBeacon) return;
  const reporter = createBrowserReporter(routePattern, import.meta.env.VITE_APP_COMMIT ?? "unknown", (body) =>
    navigator.sendBeacon("/v1/telemetry", body),
  );
  browserReporter = reporter;
  watchBrowserErrors(reporter, window);
  if (Math.random() < 0.1) {
    const route = reportRoute(initialRoutePattern());
    void import("./browser-vitals").then(({ watchVitals }) => watchVitals(reporter, route)).catch(() => {});
  }
}
