import { createHash, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import * as oidc from "openid-client";
import { FederationProvider } from "@ideaproxima/contracts";
import { federationClients } from "../src/modules/identity/federation";
import { loadConfig } from "../src/config";

type User = { subject: string; email?: string; verified?: boolean; nonce?: string };
/** In-process authorization, token, JWKS and profile endpoints. All HTTP exchanges stay in the fixture. */
export function fakeProviders(authorizationOrigin?: string) {
  const clients = federationClients(
    loadConfig({
      GOOGLE_CLIENT_ID: "google",
      GOOGLE_CLIENT_SECRET: "fixture",
      GITHUB_CLIENT_ID: "github",
      GITHUB_CLIENT_SECRET: "fixture",
      YANDEX_CLIENT_ID: "yandex",
      YANDEX_CLIENT_SECRET: "fixture",
      OAUTH_COOKIE_SECRET: "fixture-cookie-key-only-used-in-tests",
    }),
  );
  clients.orcid = new oidc.Configuration(
    {
      issuer: "https://orcid.example",
      authorization_endpoint: "https://orcid.example/authorize",
      token_endpoint: "https://orcid.example/token",
      jwks_uri: "https://orcid.example/jwks",
      code_challenge_methods_supported: ["S256"],
    },
    "orcid",
    "fixture",
  );
  oidc.enableNonRepudiationChecks(clients.orcid);
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const codes = new Map<string, { request: URL; user: User }>();
  const tokens = new Map<string, User>();
  for (const provider of FederationProvider.options) {
    if (authorizationOrigin) {
      const { issuer, token_endpoint, jwks_uri, code_challenge_methods_supported } =
        clients[provider]!.serverMetadata();
      clients[provider] = new oidc.Configuration(
        {
          issuer,
          token_endpoint,
          jwks_uri,
          code_challenge_methods_supported,
          authorization_endpoint: authorizationOrigin + "/authorize/" + provider,
        },
        provider,
        "fixture",
      );
      oidc.allowInsecureRequests(clients[provider]!);
      if (provider === "google" || provider === "orcid") oidc.enableNonRepudiationChecks(clients[provider]!);
    }
    const config = clients[provider]!;
    const metadata = config.serverMetadata();
    config[oidc.customFetch] = async (url, opts) => {
      if (url === metadata.jwks_uri)
        return Response.json({
          keys: [{ ...publicKey.export({ format: "jwk" }), alg: "RS256", kid: "fixture" }],
        });
      if (url === metadata.token_endpoint) {
        const body = new URLSearchParams(String(opts.body));
        const code = body.get("code") ?? "";
        const flow = codes.get(code);
        codes.delete(code);
        if (
          !flow ||
          body.get("client_id") !== provider ||
          body.get("client_secret") !== "fixture" ||
          flow.request.searchParams.get("redirect_uri") !== body.get("redirect_uri") ||
          createHash("sha256")
            .update(body.get("code_verifier") ?? "")
            .digest("base64url") !== flow.request.searchParams.get("code_challenge")
        )
          return Response.json({ error: "invalid_grant" }, { status: 400 });
        const token = randomUUID();
        tokens.set(token, flow.user);
        const now = Math.floor(Date.now() / 1000);
        const encoded = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
        const payload =
          encoded({ alg: "RS256", kid: "fixture" }) +
          "." +
          encoded({
            iss: metadata.issuer,
            aud: provider,
            iat: now,
            exp: now + 60,
            sub: flow.user.subject,
            email: flow.user.email,
            email_verified: flow.user.verified,
            nonce: flow.user.nonce ?? flow.request.searchParams.get("nonce"),
          });
        return Response.json({
          access_token: token,
          token_type: "Bearer",
          ...(provider === "google" || provider === "orcid"
            ? {
                id_token:
                  payload + "." + sign("RSA-SHA256", Buffer.from(payload), privateKey).toString("base64url"),
              }
            : {}),
        });
      }
      const auth = opts.headers.authorization ?? "";
      const user = tokens.get(auth.split(" ")[1] ?? "");
      if (!user) return new Response(null, { status: 401 });
      if (provider === "github" && auth.startsWith("Bearer ")) {
        if (url === "https://api.github.com/user") return Response.json({ id: Number(user.subject) });
        if (url === "https://api.github.com/user/emails")
          return Response.json(
            user.email ? [{ email: user.email, verified: !!user.verified, primary: true }] : [],
          );
      }
      if (
        provider === "yandex" &&
        auth.startsWith("OAuth ") &&
        url === "https://login.yandex.ru/info?format=json"
      )
        return Response.json({ id: user.subject, client_id: "yandex", default_email: user.email });
      return new Response(null, { status: 404 });
    };
  }
  return {
    clients,
    authorize(url: string, user: User) {
      const request = new URL(url);
      if (
        request.searchParams.get("code_challenge_method") !== "S256" ||
        !request.searchParams.get("code_challenge")
      )
        throw new Error("Missing S256");
      const code = randomUUID();
      codes.set(code, { request, user });
      const callback = new URL(request.searchParams.get("redirect_uri")!);
      callback.search = new URLSearchParams({ code, state: request.searchParams.get("state")! }).toString();
      return callback;
    },
  };
}
