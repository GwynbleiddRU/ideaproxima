/** TanStack paths, relative to the root except for children of the idea layout. */
export const publicPages = {
  home: "/",
  explore: "explore",
  topics: "topics",
  activity: "activity",
  about: "about",
} as const;

export const policyPages = {
  content: "policies/content",
  terms: "policies/terms",
  privacy: "policies/privacy",
  contact: "contact",
  help: "help",
} as const;

export const entities = {
  topic: "topics/$slug",
  idea: "ideas/$idea",
  claim: "claims/$claim",
  source: "sources/$source",
  person: "people/$handle",
} as const;

export const ideaTabs = {
  ideaOverview: "/",
  ideaEvidence: "evidence",
  ideaDiscussion: "discussion",
  ideaConnections: "connections",
  ideaPractice: "practice",
  ideaHistory: "history",
} as const;

export const utilities = {
  ideaEdit: "ideas/$idea/edit",
  newIdea: "new",
  account: "account",
  inbox: "account/moderation",
  queue: "moderation/cases",
  case: "moderation/cases/$caseId",
  search: "search",
  signIn: "sign-in",
  federation: "federation",
  factor: "verify-factor",
  export: "account-export",
  deletion: "deletion-scheduled",
  join: "join",
  forgotPassword: "forgot-password",
  resetPassword: "reset-password",
  verifyEmail: "verify-email",
  changeEmail: "change-email",
  confirmEmailChange: "confirm-email-change",
} as const;
export type EntityKind = keyof typeof entities;
export function documentPaths() {
  return [
    ...Object.values(publicPages),
    ...Object.values(policyPages),
    ...Object.values(entities),
    ...Object.values(utilities),
    ...Object.values(ideaTabs)
      .filter((tab) => tab !== "/")
      .map((tab) => entities.idea + "/" + tab),
  ].map((path) => (path === "/" ? path : "/" + path));
}
