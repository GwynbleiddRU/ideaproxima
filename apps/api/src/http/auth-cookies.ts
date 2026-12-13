import type { Context } from "hono";
import { setCookie } from "hono/cookie";
import { SESSION_COOKIE, type AppEnv } from "./env";

export const authCookieOptions = (c: Context<AppEnv>) => ({
  httpOnly: true,
  sameSite: "Lax" as const,
  secure: c.get("config").http.cookieSecure,
  path: "/",
});
export const federationCookieName = (c: Context<AppEnv>, name: string) =>
  (authCookieOptions(c).secure ? "__Host-" : "") + "ip_oauth_" + name;
export const setSessionCookie = (c: Context<AppEnv>, auth: { token: string; expiresAt: string | Date }) =>
  setCookie(c, SESSION_COOKIE, auth.token, { ...authCookieOptions(c), expires: new Date(auth.expiresAt) });
