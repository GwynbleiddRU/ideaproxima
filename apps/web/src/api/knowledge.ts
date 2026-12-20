import { pageOptions } from "./pages";
import { queryOptions } from "@tanstack/react-query";
import type {
  AddClaimRequest,
  ArgumentDetailDto,
  ArgumentDto,
  AttachEvidenceRequest,
  ClaimDetailDto,
  CreateArgumentRequest,
  EvidenceDto,
  IdeaClaimDto,
  Page,
  SourceDetailDto,
} from "@ideaproxima/contracts";
import { http } from "./http";
import { keys } from "./keys";
import { useApiMutation } from "./mutation";

const ideaPath = (ref: string) => `/ideas/${encodeURIComponent(ref)}`;

export const knowledgeQueries = {
  evidence: (id: string, first?: ClaimDetailDto["evidence"]) =>
    pageOptions<EvidenceDto>([...keys.claim(id), "evidence"], `/claims/${id}/evidence`, undefined, first),
  claimArguments: (id: string, first?: ClaimDetailDto["arguments"]) =>
    pageOptions<ArgumentDto>([...keys.claim(id), "arguments"], `/claims/${id}/arguments`, undefined, first),
  replies: (id: string) =>
    pageOptions<ArgumentDto>(
      [...keys.argument(id), "replies"],
      `/arguments/${id}`,
      undefined,
      undefined,
      async (cursor, signal) =>
        (await http.get<ArgumentDetailDto>(`/arguments/${id}`, { cursor }, signal)).replies,
    ),
  linkedClaim: (ref: string, claim: string | null) =>
    queryOptions({
      queryKey: keys.ideaPart(ref, "claim-anchor", claim),
      queryFn: ({ signal }) => http.get<Page<IdeaClaimDto>>(`${ideaPath(ref)}/claims`, { claim }, signal),
      enabled: !!claim,
    }),
  ideaClaims: (ref: string) =>
    pageOptions<IdeaClaimDto>(keys.ideaPart(ref, "claims"), `${ideaPath(ref)}/claims`),
  claim: (id: string) =>
    queryOptions({
      queryKey: keys.claim(id),
      queryFn: ({ signal }) => http.get<ClaimDetailDto>(`/claims/${id}`, undefined, signal),
    }),
  source: (id: string) =>
    queryOptions({
      queryKey: keys.source(id),
      queryFn: ({ signal }) => http.get<SourceDetailDto>(`/sources/${id}`, undefined, signal),
    }),
  ideaArguments: (ref: string) =>
    pageOptions<ArgumentDto>(keys.ideaPart(ref, "arguments"), `${ideaPath(ref)}/arguments`),
};

export function useAddClaim(slug: string) {
  return useApiMutation(
    (input: AddClaimRequest) => http.post<IdeaClaimDto>(`${ideaPath(slug)}/claims`, input),
    [keys.idea(slug)],
    { inlineErrors: true, success: "toast.claimAdded" },
  );
}

export function useUnlinkClaim(slug: string) {
  return useApiMutation(
    (linkId: string) => http.post<{ ok: true }>(`${ideaPath(slug)}/claims/${linkId}/unlink`),
    [keys.idea(slug)],
    { success: "toast.claimUnlinked" },
  );
}

/** Evidence changes a claim's status everywhere it is used, so the claim and the current idea refresh. */
export function useAttachEvidence(claimId: string, slug?: string) {
  return useApiMutation(
    (input: AttachEvidenceRequest) => http.post<EvidenceDto>(`/claims/${claimId}/evidence`, input),
    slug ? [keys.claim(claimId), keys.idea(slug)] : [keys.claim(claimId)],
    { inlineErrors: true, success: "toast.evidenceAttached" },
  );
}

export function useWithdrawEvidence(claimId: string, slug?: string) {
  return useApiMutation(
    ({ evidenceId, reason }: { evidenceId: string; reason: string }) =>
      http.post<EvidenceDto>(`/evidence/${evidenceId}/withdraw`, { reason }),
    slug ? [keys.claim(claimId), keys.idea(slug)] : [keys.claim(claimId)],
    { inlineErrors: true, success: "toast.evidenceWithdrawn" },
  );
}

export function useCreateArgument(invalidate: readonly (readonly unknown[])[]) {
  return useApiMutation(
    (input: CreateArgumentRequest) => http.post<ArgumentDto>("/arguments", input),
    invalidate.map((k) => [...k]),
    { inlineErrors: true, success: "toast.argumentAdded" },
  );
}

export function useWithdrawArgument(invalidate: readonly (readonly unknown[])[]) {
  return useApiMutation(
    ({ argumentId, reason }: { argumentId: string; reason: string }) =>
      http.post<ArgumentDto>(`/arguments/${argumentId}/withdraw`, { reason }),
    invalidate.map((k) => [...k]),
    { inlineErrors: true, success: "toast.argumentWithdrawn" },
  );
}
