-- Anonymous, unfiltered first lens pages as served by listIdeas (moderation AI off).
-- Run outside the k6 statement window, in the same fixture database.
explain (analyze, buffers)
select i.id from ideas i
left join idea_metrics m on m.idea_id=i.id and m.metric='rating.impact'
left join idea_metrics m2 on m2.idea_id=i.id and m2.metric='attention'
where i.hidden_at is null and m.value>=0.6 and coalesce(m2.value,0)<=(
  select percentile_cont(0.5) within group (order by coalesce(x.value,0))
  from ideas i2 left join idea_metrics x on x.idea_id=i2.id and x.metric='attention'
  where i2.hidden_at is null)
order by coalesce(m2.value,0),m.value desc,i.id desc limit 21;

explain (analyze, buffers)
select i.id from ideas i
left join lateral (select count(*)::int as n from stances s where s.idea_id=i.id and s.kind='important'
  and s.retracted_at is null and s.created_at>now()-interval '30 days') g on true
left join idea_metrics m on m.idea_id=i.id and m.metric='attention'
where i.hidden_at is null order by g.n desc,coalesce(m.value,0) desc,i.created_at desc,i.id desc limit 21;

-- Last allowed offset for the attention lens before the keyset phase.
explain (analyze, buffers)
select i.id from ideas i
left join idea_metrics m on m.idea_id=i.id and m.metric='attention'
where i.hidden_at is null order by coalesce(m.value,0) desc,i.created_at desc,i.id desc
limit 21 offset 10000;

-- Topic counts returned by listTopics to anonymous readers.
explain (analyze, buffers)
select t.id as topic_id,count(distinct it.idea_id)::int as n
from topics t join topics c on c.id=t.id or c.parent_id=t.id
join idea_topics it on it.topic_id=c.id
join ideas i on i.id=it.idea_id and i.hidden_at is null
group by t.id;

-- First growth browse target (load-7920), before timeline hydration.
explain (analyze, buffers)
select a.* from activities a
where '00000000-0000-4000-8002-000000001ef0'::uuid = any(a.idea_ids)
  and (a.action like 'moderation.%' or not exists
    (select 1 from ideas h where h.id=any(a.idea_ids) and h.hidden_at is not null))
order by a.occurred_at desc,a.id desc limit 26;
