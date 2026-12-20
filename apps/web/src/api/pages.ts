import { infiniteQueryOptions } from "@tanstack/react-query";
import type { Page } from "@ideaproxima/contracts";
import { http, type Query } from "./http";

export function pageOptions<T>(
  queryKey: readonly unknown[],
  path: string,
  query?: Query,
  first?: Page<T>,
  read = (cursor: string | undefined, signal: AbortSignal) =>
    http.get<Page<T>>(path, { ...query, cursor }, signal),
) {
  return infiniteQueryOptions({
    queryKey,
    queryFn: ({ pageParam, signal }) => read(pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: Page<T>) => last.nextCursor ?? undefined,
    initialData: first ? { pages: [first], pageParams: [undefined] } : undefined,
    select: (data) => data.pages.flatMap((p) => p.items),
  });
}
