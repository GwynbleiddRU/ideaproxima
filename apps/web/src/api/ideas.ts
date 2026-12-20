import { pageOptions } from "./pages";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type {
  ActivityDto,
  AppointStewardRequest,
  DecideRevisionRequest,
  IdeaDetail,
  IdeaListItem,
  ViewerState,
  Page,
  ProposeIdeaRequest,
  RevisionDto,
  RevisionSummaryDto,
  StageTransitionDto,
  StageTransitionRequest,
  StewardDto,
  SubmitRevisionRequest,
} from "@ideaproxima/contracts";
import type { IdeaStage, LensKey, RevisionStatus } from "@ideaproxima/domain";
import { activeLocale } from "@/locales/runtime";
import { http } from "./http";
import { keys } from "./keys";
import { useApiMutation } from "./mutation";

export type ViewedIdea = IdeaDetail & { viewer?: ViewerState };

export interface IdeaListParams {
  language?: string;
  lens?: LensKey;
  topic?: string;
  stage?: IdeaStage;
  tag?: string;
  q?: string;
  limit?: number;
}

const ideaPath = (ref: string) => `/ideas/${encodeURIComponent(ref)}`;

export const ideaQueries = {
  /** A paged discovery list (Explore, topic pages). */
  list: (params: IdeaListParams, locale = params.q ? activeLocale() : undefined) =>
    infiniteQueryOptions({
      queryKey: keys.ideas({ ...params, locale }),
      queryFn: ({ pageParam, signal }) =>
        http.get<Page<IdeaListItem>>("/ideas", { ...params, locale, cursor: pageParam }, signal),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
    }),
  /** The first few ideas of a lens (home page modules). */
  top: (
    lens: LensKey,
    limit: number,
    extra: Omit<IdeaListParams, "lens" | "limit"> = {},
    locale = extra.q ? activeLocale() : undefined,
  ) =>
    queryOptions({
      queryKey: keys.ideas({ ...extra, lens, limit, locale, top: true }),
      queryFn: ({ signal }) =>
        http.get<Page<IdeaListItem>>("/ideas", { ...extra, lens, limit, locale }, signal),
    }),
  viewer: (ref: string, actor: string | undefined) =>
    queryOptions({
      queryKey: keys.ideaPart(ref, "viewer", actor ?? null),
      queryFn: ({ signal }) => http.get<ViewerState>(ideaPath(ref) + "/viewer", undefined, signal),
      enabled: !!actor,
    }),
  detail: (ref: string) =>
    queryOptions({
      queryKey: keys.idea(ref),
      queryFn: ({ signal }) => http.get<IdeaDetail>(ideaPath(ref), undefined, signal),
    }),
  revisions: (ref: string, status?: RevisionStatus) =>
    pageOptions<RevisionSummaryDto>(
      keys.ideaPart(ref, "revisions", status ?? "all"),
      `${ideaPath(ref)}/revisions`,
      { status },
    ),
  revision: (ref: string, revisionId: string) =>
    queryOptions({
      queryKey: keys.ideaPart(ref, "revision", revisionId),
      queryFn: ({ signal }) =>
        http.get<RevisionDto>(`${ideaPath(ref)}/revisions/${revisionId}`, undefined, signal),
      staleTime: Infinity, // revisions are immutable
    }),
  stages: (ref: string) =>
    pageOptions<StageTransitionDto>(keys.ideaPart(ref, "stages"), `${ideaPath(ref)}/stages`),
  timeline: (ref: string) =>
    infiniteQueryOptions({
      queryKey: keys.ideaPart(ref, "timeline"),
      queryFn: ({ pageParam, signal }) =>
        http.get<Page<ActivityDto>>(`${ideaPath(ref)}/timeline`, { limit: 25, cursor: pageParam }, signal),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
    }),
};

export function useProposeIdea() {
  return useApiMutation(
    (input: ProposeIdeaRequest) => http.post<IdeaDetail>("/ideas", input),
    [keys.allIdeas, keys.topics],
    { inlineErrors: true, success: "toast.ideaProposed" },
  );
}

/** Stewards publish directly ("auto"); everyone else proposes a revision for the stewards to decide. */
export function useSubmitRevision(slug: string) {
  return useApiMutation(
    (input: SubmitRevisionRequest) => http.post<RevisionDto>(`${ideaPath(slug)}/revisions`, input),
    [keys.idea(slug), keys.allIdeas],
    { inlineErrors: true },
  );
}

export function useDecideRevision(slug: string) {
  return useApiMutation(
    ({ revisionId, ...input }: DecideRevisionRequest & { revisionId: string }) =>
      http.post<RevisionDto>(`${ideaPath(slug)}/revisions/${revisionId}/decision`, input),
    [keys.idea(slug), keys.allIdeas],
    { inlineErrors: true },
  );
}

export function useWithdrawRevision(slug: string) {
  return useApiMutation(
    (revisionId: string) => http.post<RevisionDto>(`${ideaPath(slug)}/revisions/${revisionId}/withdraw`),
    [keys.idea(slug)],
    { success: "toast.proposalWithdrawn" },
  );
}

export function useTransitionStage(slug: string) {
  return useApiMutation(
    (input: StageTransitionRequest) => http.post<StageTransitionDto>(`${ideaPath(slug)}/stages`, input),
    [keys.idea(slug), keys.allIdeas],
    { inlineErrors: true, success: "toast.stageRecorded" },
  );
}

export function useAppointSteward(slug: string) {
  return useApiMutation(
    (input: AppointStewardRequest) => http.post<StewardDto[]>(`${ideaPath(slug)}/stewards`, input),
    [keys.idea(slug)],
    { inlineErrors: true, success: "toast.stewardAppointed" },
  );
}
