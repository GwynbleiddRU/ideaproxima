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
- Leave shared HTML and API caching off until the real provider tests pass. Configure lookup and storage
  bypass for **any** Cookie or Authorization header. Store only explicitly public successful GET
  responses, respect the origin's shared TTL and every supported Vary dimension, and include the query
  string in the key. Respect private and no-store, reject responses with Set-Cookie, and exclude
  RateLimit, RateLimit-Policy and Retry-After from stored responses. Disable stale replay for moderated
  content, including stale on errors. Keep immutable hashed assets on their origin cache policy.

## Purge bridge contract

Configure `CACHE_PURGE_URL` and `CACHE_PURGE_TOKEN` on the worker only. The HTTPS bridge accepts
`POST` with bearer authentication and JSON of the form `{"paths":["/ideas/example"]}`. It binds
each origin-relative path to the configured site and invalidates every cached query, locale and encoding
variant, including any regional or shield cache. Purge operations must be idempotent and support
retries after partially successful batches. Return HTTP 204 only once invalidation is effective. If the
provider has a batch or request-size limit, split requests inside the bridge. Scope its provider
credential to purging the one zone and alert on failed `cache.purge` jobs.

On isolated staging, publish a synthetic idea. Warm the ID and slug URLs, their API equivalents and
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
