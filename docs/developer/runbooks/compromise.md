# Respond to suspected account or key compromise

**Owner** · Security on-call and account operator. Trigger on a user report, an unusual sign-in or a suspected credential disclosure.

1. Record affected accounts, key type, times and responsible systems privately. Preserve the minimum necessary security-event and request references. Restore control of the mailbox or identity provider. A password reset revokes existing sessions. From a clean signed-in session use **Sign out other sessions**, then sign out if that session also needs replacement. Re-enrol the second factor if compromised.
2. For a service key, contain access to the affected service and follow [secret rotation](secret-rotation.md). Block use of the old credential at its issuer when the replacement is healthy. If a credible compromise requires immediate revocation, accept and record the interruption, then verify the affected paths.
3. Confirm an old session or credential is rejected from every instance and check sign-in and queue health with synthetic accounts. Review affected staff actions and visibility decisions with a second operator. Keep incident evidence restricted and apply the [retention procedure](retention.md).

**Rehearsal** · Use a disposable member with multiple sessions and distinct API instances. Reset the password or revoke all sessions and check that every old session is rejected.
