import { sql } from "drizzle-orm";
import { KNOWLEDGE_ACTIONS } from "../shared/activity";
import type { Ctx } from "../shared/context";

/** Establishment considers the current disposition. An overturned hide disappears from the sparse projection. */
export async function recomputeTrust(ctx: Ctx) {
  const contributions = sql.join(
    KNOWLEDGE_ACTIONS.map((action) => sql`${action}`),
    sql`, `,
  );
  await ctx.db.execute(sql`
    with affected as (
      select p.id as person_id from people p where p.deactivated_at > now() - interval '90 days'
      union
      select c.author_id from content_visibility v
      join moderation_decisions d on d.id=v.decision_id
      join moderation_cases c on c.id=d.case_id
      where v.since > now() - interval '90 days'
      union
      select a.actor_id from content_visibility v
      join activities a on a.subject_kind=v.subject_kind and a.subject_id=v.subject_id
      where v.decision_id is null and v.since > now() - interval '90 days' and a.action in (${contributions})
    ), eligibility as (
      select a.person_id, (a.created_at <= now() - interval '30 days'
        and not exists (select 1 from affected d where d.person_id = a.person_id)
        and exists (select 1 from activities c where c.actor_id = a.person_id and c.action in (${contributions}) offset 9)
      ) as eligible from accounts a
    )
    update accounts set established_at = case when e.eligible then now() else null end
    from eligibility e where accounts.person_id = e.person_id and (accounts.established_at is not null) <> e.eligible
  `);
}
