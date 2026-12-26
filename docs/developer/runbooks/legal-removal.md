# Handle legal removal and account erasure

**Owner** · Designated legal operator, moderation lead and authorised erasure operator. The owner supplies the jurisdiction-specific instructions and contact details.

1. Receive the request through the private operator channel. Record when it arrived, the target and a non-identifying sender reference. Refer questions of validity, scope, reporting and preservation to the operator. For suspected child-safety material, restrict access immediately and escalate without copying or redistributing material. Keep references and handling records under restricted access and follow the approved preservation procedure.
2. Use the [moderation workflow](../operations.md#moderator-handbook) for a visibility action. Check the origin, search and anonymous sitemap. Where an approved CDN is active, verify warmed variants were evicted by `cache.purge`. If acknowledgement or eviction is uncertain, disable shared HTML and API caching using the [edge procedure](../../../deploy/edge.md).
3. For account erasure, verify the owner and request scope. Confirm the self-service deadline or run `node apps/api/dist/erase-account.js <person-uuid>` under the worker's journal configuration on explicit legal authority. Check credentials and exports are gone, public attribution is pseudonymous, and the independent receipt is acknowledged. Follow [recovery](database-recovery.md) on any replay gap. Never use general-purpose SQL to rewrite facts or disable history guards.
4. Record the outcome and restricted case reference. The account mechanism leaves contributed text and moderation facts in history. If the order requires removing text from storage, escalate the specific demand to the authorised operator for a reviewed procedure.

**Rehearsal** · Use a synthetic visibility case and disposable account. Verify hidden content stays unavailable and post-backup erasure survives restore. Use no real notice or sensitive material.
