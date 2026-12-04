import type { CaseDecision, CaseDetail, ModerationNotice, Page } from "@ideaproxima/contracts";
import type { z } from "zod";
import { infiniteQueryOptions } from "@tanstack/react-query";
import { http } from "./http";

export type ReviewCase = z.infer<typeof CaseDetail>;
export type Decision = z.infer<typeof CaseDecision>;
export type Notice = z.infer<typeof ModerationNotice>;

export function moderationPages<T>(viewer: string, path: string, filters: Record<string, string> = {}) {
  return infiniteQueryOptions({
    queryKey: ["moderation", viewer, path, filters],
    queryFn: ({ pageParam, signal }) => http.get<Page<T>>(path, { ...filters, cursor: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 0,
  });
}
