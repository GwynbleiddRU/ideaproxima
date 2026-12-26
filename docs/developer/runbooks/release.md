# Deploy and roll back

**Owner** · Release operator. Use the reviewed artifact and the [release procedure](../../../deploy/README.md).

1. Record the serving and candidate digests. Check migration and queued-payload compatibility with the serving revision, remote backup health and free space. Confirm the release is the only one in flight.
2. Run the approved workflow. It validates the local preflight archive listing, applies migrations, replaces the worker and API, then checks the public site and worker. If the run reports rollback, check that the prior digest is serving and the failed migration boundary matches the report.
3. If rollback is incomplete, fence unhealthy instances. Preserve the running revisions, the database and the incident timestamps. Reconcile them privately before retrying. Leave applied migrations and history guards in place. Use [database recovery](database-recovery.md) for a database outage.
4. Verify readiness, an anonymous read, an open tab navigating to a lazy route, and recent purge jobs. Record the verified serving digest and update the browser release pair in [monitoring](../../../deploy/observability/README.md#operator-inputs).

**Rehearsal** · Run `node deploy/rehearse.mjs` with the two disposable images in the release guide. The synthetic bad release must fail smoke and leave the prior digest available.
