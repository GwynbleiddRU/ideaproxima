import { expect, it, vi } from "vitest";
import { createBrowserReporter, watchBrowserErrors } from "../src/lib/browser-telemetry";

it("reduces a thrown private error to one bounded report and never retries a failed beacon", async () => {
  const beacon = vi.fn<(body: Blob) => boolean>().mockReturnValue(false);
  const reporter = createBrowserReporter(() => "/ideas/$idea", "unknown", beacon);
  const events = Object.assign(new EventTarget(), { location: new URL("https://archive.example") });
  const stop = watchBrowserErrors(reporter, events as unknown as Window);
  try {
    throw new Error("private@example.test /ideas/private-id?secret=1");
  } catch (error) {
    events.dispatchEvent(
      Object.assign(new Event("error"), {
        message: String(error),
        filename: "https://archive.example/ideas/private-id?secret=1",
        lineno: 10,
        colno: 20,
      }),
    );
  }
  events.dispatchEvent(new Event("unhandledrejection"));
  reporter.error("Route error");
  expect(beacon).toHaveBeenCalledTimes(1);
  const json = await beacon.mock.calls[0]![0].text();
  expect(JSON.parse(json)).toEqual({
    kind: "error",
    route: "/ideas/$idea",
    release: "unknown",
    message: "Uncaught error",
    asset: null,
    line: 0,
    column: 0,
  });
  stop();
});
