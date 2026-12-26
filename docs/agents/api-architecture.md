# API architecture — design rules for agents

The authoritative, always-current list of endpoints, parameters and fields is **generated**:
[`../developer/api-reference.md`](../developer/api-reference.md) (human) and [`../developer/api/openapi.json`](../developer/api/openapi.json)
(machine), from `packages/contracts`. Conventions for clients (auth, errors, pagination, idempotency) are in the
[developer guide](../developer/developer-guide.md#api-conventions). This document records the _design rules_ to follow
when changing the API, and why.

## Design rules

1. **Domain operations, not CRUD.** Reads are resource-oriented. Writes are named operations: propose a revision,
   decide on it, transition a stage, withdraw evidence, retract a relation. There is deliberately no generic
   `PATCH /ideas/:id`: content changes are revisions (history), stage changes are transitions (proof), and opinion
   changes supersede (history). A new write endpoint should name the domain act it records.
2. **Facts in, DTOs out.** A write records a fact (plus projections and a ledger entry) and returns the resulting
   DTO. It never returns internal rows.
3. **Derived values are labelled.** Anything computed lives under `signals` / `derived` with an `algorithm`. Absent
   data is `null`/absent, never `0`.
4. **Errors are codes.** Services throw `DomainError(code, …)`. The HTTP layer maps codes in one place. Use
   `invariant_violated` (422) for well-formed requests that break a domain rule, and `conflict` (409) for
   duplicates and concurrent modification. Put what the client needs to recover in `details` (e.g.
   `currentRevisionId`, `requirement`).
5. **Idempotency where the user's intent is a state.** "I hold this stance", "I am involved as a funder", "my
   rating is 4" are states: PUT/DELETE or no-op resubmission, safe under double submission (advisory locks).
   "Record this evidence" is an event, and duplicates are conflicts.
6. **Optimistic concurrency for narrative.** Revisions carry `baseRevisionId`. Never silently merge or overwrite.
7. **Public by default, private by exception.** The archive is a public good: contributions, evaluations and
   stances are public and attributable. Credentials, emails, password events and reporter identities, report notes and internal decision notes are private. A report creates a private case without a ledger entry. Appeal statements and external notice references are private. Authors and reporters receive outcome notices in their respective inboxes.
   Public idea resources carry no viewer state. The signed-in reader retrieves their stances, ratings, stewardship and involvements from the private, no-store viewer sub-resource.
   Declare cache scope on every GET. Shared responses require an explicitly public anonymous success. Credentials, errors and responses setting a cookie receive `private, no-store`. Keep negotiated locale and encoding variants distinct at the proxy.
8. **Visibility follows the subject.** Moderation hides whole subjects or redacts registered fields. Public readers and authors see the same placeholders. Moderator reads can retrieve the recorded text. DTO builders batch field redactions, including nested references. Feeds resolve current subject labels and strip free text from historical payloads by action. The moderation log publishes the deciding moderator, statement, policy code and decision ID even for hidden subjects. Public statements can themselves be redacted. Both the inbox and the mail worker apply that redaction when reading a decision.
9. **Additive evolution.** [ADR-31](architecture.md#adr-31-the-frozen-v1-contract) protects `/v1`. Accept
   old requests and keep new responses readable by old clients. Extra fields break closed objects. Prefer
   a new endpoint there. Mark an operation with `deprecated` or a field with `.meta(deprecatedField(notice))`.
   Publish the dates and replacement in the reference and send `Deprecation` and `Sunset` headers.
   Keep serving deprecated shapes in v1. Removal requires an owner-approved parallel `/v2`.
10. **The contract leads.** Change `packages/contracts` first (schema + `ENDPOINTS`), then the service and route,
    then tests, then `npm run docs:api`. The suite enforces all four stay consistent (see ADR-14).

## How the contract is enforced

| Mechanism               | Where                                                | Fails when                                                                                                                                                    |
| ----------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request validation      | `apps/api/src/http/input.ts` (`jsonBody`, `queryOf`) | A request does not match its zod schema (400).                                                                                                                |
| Response contract check | `apps/api/test/harness.ts` (`assertContract`)        | A successful response does not deep-equal its schema-parsed form, has an undocumented status, or the route is not catalogued; or an error lacks the envelope. |
| Catalogue ↔ routes      | `apps/api/test/contract.test.ts`                     | A route exists without a catalogue entry, or vice versa.                                                                                                      |
| Docs freshness          | `apps/api/test/contract.test.ts`                     | The reference, changelog or OpenAPI differ from what `npm run docs:api` would generate.                                                                       |
| Released contracts      | `apps/api/test/compatibility.test.ts`                | The original snapshot changes or an operation breaks a released contract.                                                                                     |
| Endpoint coverage       | `scripts/run-tests.ts`                               | A full test run never exercised some catalogued endpoint.                                                                                                     |

## Known gaps

ORCID awaits verified S256 support. Follows, bookmarks and notifications; bulk data export (open
data dumps); webhooks. See [roadmap.md](roadmap.md).
