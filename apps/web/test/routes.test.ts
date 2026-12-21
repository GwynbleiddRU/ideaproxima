import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import { documentPaths } from "@ideaproxima/contracts/routes";
import { createAppRouter } from "../src/app/router";

it("matches every mounted browser path to a server document", () => {
  const router = createAppRouter(new QueryClient());
  const paths = Object.values(router.routesById).map((route) => route.fullPath.replace(/\/$/, "") || "/");
  expect(new Set(paths)).toEqual(new Set(documentPaths()));
});
