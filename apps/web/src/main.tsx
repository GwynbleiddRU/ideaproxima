import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/literata/wght.css";
import "@fontsource-variable/literata/wght-italic.css";
import "./styles/global.scss";

import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createQueryClient } from "./app/query-client";
import { createAppRouter } from "./app/router";
import { readLocalePreference } from "./locales/preferences";
import { activateLocale, resolveDisplayLocale } from "./locales/runtime";
import { startBrowserTelemetry } from "./lib/browser-telemetry";

// Handle missing chunks before locale or route imports. Suppress Vite's rethrow
// even on failure so the router cannot start a second reload for the same tab.
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  try {
    const key = "ipx:preload-reload";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    location.reload();
  } catch {
    // Without a persistent guard, reloading could loop.
  }
});

const queryClient = createQueryClient();
const router = createAppRouter(queryClient);
const initialPath = location.pathname;
startBrowserTelemetry(
  () => router.state.matches.at(-1)?.fullPath,
  () => router.matchRoutes(initialPath).at(-1)?.fullPath,
);

const explicit = new URLSearchParams(location.search).get("hl") ?? undefined;
const locale = resolveDisplayLocale(explicit, readLocalePreference(), undefined, navigator.languages);
try {
  await activateLocale(locale);
} catch (error) {
  if (locale === "en") throw error;
  await activateLocale("en");
}

// React owns the title. Keep canonical and robots metadata until leaving the original document.
document.querySelector("title")?.remove();
const stop = router.subscribe("onResolved", () => {
  if (location.pathname === initialPath) return;
  document.head.querySelectorAll("[data-preview]").forEach((node) => node.remove());
  stop();
});
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
