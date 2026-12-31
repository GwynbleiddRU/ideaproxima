# Edge and shared-cache requirements

The reference origin uses [Caddy's TLS defaults](https://caddyserver.com/docs/caddyfile/directives/tls)
and sends HSTS for one year over HTTPS. Review certificate
renewal and every subdomain before adding `includeSubDomains` and applying for preload. Keep HTTP
available for redirection and the selected certificate validation method.

## Before connecting a CDN

- Restrict the origin firewall to approved CDN ingress and operator paths. Authenticate CDN-to-origin
  traffic and require validated TLS. Keep the public health and home probes on the reader-facing hostname.
- Enable layer L0 protection for volumetric floods, connection exhaustion and HTTP floods. Start bot
  controls in observation mode, then validate them with ordinary readers, crawlers, sign-ins, mail links
  and API clients from target regions. Retain the application's own rate limits. Record the edge rules,
  exceptions and provider change history in the staging handoff.
- The direct-origin Caddyfile overwrites `X-Ideaproxima-Client-IP` with its socket peer. For a CDN,
  configure Caddy with the exact CDN proxy ranges, strict forwarded-address parsing and the provider's
  documented client address header. Change the upstream value to Caddy's verified client IP. Verify
  that submitted address headers cannot change the observed identity and that two distinct clients get
  distinct budgets. Keep raw client addresses and credentials out of logs.
- [Q80](../docs/agents/production/launch-infrastructure.md#public-delivery-options)
  limits launch caching to verified content-hashed scripts, styles and fonts from the active
  release and its rollback partner. Use the actual build inventory. A path prefix alone can
  include debug files and missing assets. Cache only successful public asset GETs of the
  expected type. Respect the origin lifetime, query string and encoding variants.
- Under [Q81](../docs/agents/production/launch-infrastructure.md#frontend-source-distribution)
  exclude source maps from the public build itself. Check known map paths return 404
  from the origin and edge after upgrade and rollback. Cache bypass alone allows downloads.
  Include `/assets/AboutPage-ZIay3dHN.js.map` from the old published image, both
  generations' chunk URLs with `.map` appended and any previously served map URLs.
  Require `404` and `Cache-Control: no-store` on GET and HEAD, with no source map
  headers on scripts. If exposed, stop promotion, record the digest, paths and
  cache evidence privately and notify the owner. Under approved incident procedures
  withdraw unsafe artifacts, purge all variants at every cache tier and repeat the
  probes. Browser caches and copies already downloaded may persist.
- Bypass lookup **and** storage for every other request, including HTML, previews, sitemaps,
  API reads and requests with any Cookie or Authorization header. Apply this at every tier
  even when origin headers permit shared caching. Reject private, no-store and Set-Cookie
  responses. Never store RateLimit, RateLimit-Policy or Retry-After. Disable stale replay
  on errors. Clear any old shared content before opening traffic.

## Purge bridge contract

Configure `CACHE_PURGE_URL` and `CACHE_PURGE_TOKEN` on the worker only. The HTTPS bridge accepts
`POST` with bearer authentication and JSON of the form `{"paths":["/ideas/example"]}`. It binds
each origin-relative path to the configured site and invalidates every cached query, locale and encoding
variant, including any regional or shield cache. Purge operations must be idempotent and support
retries after partially successful batches. Return HTTP 204 only once invalidation is effective. If the
provider has a batch or request-size limit, split requests inside the bridge. Scope its provider
credential to purging the one zone and alert on failed `cache.purge` jobs.

The following dynamic cache drill is mandatory on isolated staging. Passing it leaves the
static-only launch rule in effect. Keep synthetic content and cache namespaces isolated
from the public service. For this drill allow only explicitly public successful anonymous
GET responses. Honor the origin's shared TTL, every supported Vary dimension and the full
query string. Retain all credential, private-response and stale replay safeguards above.
Publish a synthetic idea. Warm the ID and slug URLs, their API equivalents and
the sitemap across representative query, locale and encoding variants. Verify hits through the
provider's cache status headers. Run anonymous, member and moderator reads in both fill orders using
Bearer and Cookie. Record hit and bypass status and verify that cookies and per-identity headers
are absent from cache hits. Hide the idea, record the committed hide timestamp and the time when every
warmed variant first reflects the hide. Verify that staff can still view the uncached record. Record
the slowest hide-to-purge interval and repeat on restore. If the bridge fails or completion is uncertain,
disable shared HTML and API caching and clear affected entries at the provider before re-enabling it.

No CDN or isolated staging purge facility is confirmed. The provider-specific bridge, L0 controls,
trusted-proxy evidence and warmed-response timing are launch prerequisites for the CDN.

## Vulnerability reports

Set `SECURITY_CONTACT` to an approved `mailto:` or HTTPS reporting address and `SECURITY_EXPIRES` to
an RFC 3339 timestamp within the next year. Verify both `/.well-known/security.txt` and its linked
policy over HTTPS and test delivery to the reporting contact. Assign someone to renew the metadata
before expiry. The contact route returns 404 until both settings are supplied.
