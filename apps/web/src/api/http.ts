import { isLocale } from "@ideaproxima/i18n/locales";
import { formatList } from "@/lib/format";
import { message } from "@/locales/runtime";

/**
 * The one place the web app talks HTTP. Same-origin requests to /v1; the session is the HttpOnly cookie the API
 * sets on login, so no token is ever readable by scripts.
 */

export class ApiError extends Error {
  readonly retryAfterSeconds: number | undefined;
  readonly retryAt: number | undefined;

  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
    const seconds = (details as { retryAfterSeconds?: unknown } | null)?.retryAfterSeconds;
    if (status === 429 && typeof seconds === "number" && Number.isSafeInteger(seconds) && seconds > 0) {
      this.retryAfterSeconds = seconds;
      this.retryAt = Date.now() + seconds * 1000;
    }
  }

  /** Field path → message, from a `validation_failed` response (`details.issues`). */
  get fieldErrors(): Record<string, string> {
    const issues = (this.details as { issues?: { path: string; message: string }[] } | undefined)?.issues;
    const out: Record<string, string> = {};
    for (const issue of issues ?? []) out[issue.path] ??= issue.message;
    return out;
  }
}

export const isApiError = (e: unknown, status?: number): e is ApiError =>
  e instanceof ApiError && (status === undefined || e.status === status);

/** A message fit for a person: the API's own message, or a calm fallback for network failures. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return message("error.signIn");
    if (error.status === 429)
      return error.retryAfterSeconds
        ? message("error.retryAfter", { seconds: error.retryAfterSeconds })
        : message("auth.rateLimit");
    const issues = Object.entries(error.fieldErrors);
    if (error.code === "validation_failed" && issues.length) {
      const fields = issues.map(([path, detail]) =>
        message("error.fieldIssue", { field: humanizePath(path), detail }),
      );
      return message("error.validation", { issues: formatList(fields) });
    }
    return error.message;
  }
  return message("auth.network");
}

/** "source.title" → "source title", "sections.overview" → "sections overview". */
const humanizePath = (path: string) => (path ? path.replace(/[._]/g, " ") : message("error.request"));

type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

function url(path: string, query?: Query): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return `/v1${path}${qs ? `?${qs}` : ""}`;
}

async function request<T>(
  method: string,
  path: string,
  options: { body?: unknown; query?: Query; signal?: AbortSignal } = {},
): Promise<T> {
  const hasBody = options.body !== undefined;
  const language = typeof document === "undefined" ? "" : document.documentElement.lang;
  const headers = new Headers();
  if (hasBody) headers.set("content-type", "application/json");
  if (isLocale(language)) headers.set("accept-language", language);
  const response = await fetch(url(path, options.query), {
    method,
    credentials: "same-origin",
    // A query refetch must see current visibility and credentials. The browser may otherwise
    // serve an anonymous stale-while-revalidate entry even after a moderator hides its text.
    cache: method === "GET" ? "no-cache" : "default",
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (
      data as { error?: { code?: string; message?: string; details?: unknown; requestId?: string } } | null
    )?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "http_error",
      error?.message ?? message("error.httpStatus", { status: response.status }),
      error?.details,
      error?.requestId ?? response.headers.get("X-Request-Id") ?? undefined,
    );
  }
  return data as T;
}

export const http = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>("GET", path, { query, signal }),
  post: <T>(path: string, body: unknown = {}) => request<T>("POST", path, { body }),
  put: <T>(path: string, body: unknown = {}) => request<T>("PUT", path, { body }),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, { body }),
  delete: <T>(path: string, body?: unknown) => request<T>("DELETE", path, { body }),
};
