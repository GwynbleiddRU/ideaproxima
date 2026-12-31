# Restore mail delivery

**Owner** · Worker operator and mail provider contact. Trigger on `MailAttemptFailures`, old `mail` jobs or missed synthetic messages.

1. Check queue age, worker queue configuration and failed `mail.send` jobs with `node apps/api/dist/jobs.js list --state failed`. Check the provider's status, SMTP credential, sender verification and TLS privately. Keep addresses, message bodies, URLs and provider credentials out of incident logs.
2. Correct the transport or credential and restart the mail worker as needed. Send a verification message to the approved fixture recipient and verify receipt and link consumption. For expired links ask users to initiate fresh requests. The worker skips token delivery when the token is expired, used or gone.
3. Retry relevant job IDs with `node apps/api/dist/jobs.js retry <id>`. Retries preserve Message-ID and can duplicate delivery after an ambiguous acknowledgement. Monitor new failures, age and delivery through the recovery window. Confirm the provider's queue and diagnostic expiry per [retention](retention.md).
4. Verify open and click tracking remain disabled after any configuration or provider change. Check controlled deliveries for added pixels or tracking redirects. Keep optional sent archives off. Never copy a bounce containing the original message or security token into diagnostics or tickets.
5. Recheck the [launch sender policy](../../agents/production/launch-remediation.md#mail-01) after provider changes. Verify that `no-reply@ideaproxima.org` uses send-only credentials without mailbox access. Open the prominent `mailto:support@ideaproxima.org` link and confirm it creates a fresh message with no subject, body or quoted security link. Test direct reply rejection and bounce handling separately. Neither may route to support.

**Rehearsal** · Interrupt the fixture SMTP endpoint, observe failed or retried attempts, restore the endpoint and verify a single live link can be consumed. Check the original retention deadline survives retries under [RET-10](../../agents/production/launch-remediation.md#ret-10).
