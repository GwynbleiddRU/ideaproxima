-- Run after the comparison browse workload on its own PostgreSQL copy.
-- Find a cursor at the historical offset outside the timed request.
select r.generation,r.value,r.idea_id from ranking_entries r
where r.generation=(select g.id from ranking_generations g where g.lens='attention'
  order by g.published_at desc limit 1)
order by r.value desc,r.idea_id desc offset 9999 limit 1
\gset
explain (analyze,buffers)
select i.id,r.value from ranking_entries r join ideas i on i.id=r.idea_id
where r.generation=:'generation' and (r.value,r.idea_id)<(:'value',:'idea_id') and i.hidden_at is null
order by r.value desc,r.idea_id desc limit 21;

-- Maintenance statements, rolled back after measurement.
begin;
explain (analyze,buffers)
insert into lens_statistics(metric,value,algorithm,computed_at)
select 'attention.median', percentile_cont(0.5) within group (order by coalesce(m.value,0)),
  'baseline-v0',now() from ideas i left join idea_metrics m on m.idea_id=i.id and m.metric='attention'
where i.hidden_at is null on conflict(metric) do update set
  (value,algorithm,computed_at)=(excluded.value,excluded.algorithm,excluded.computed_at);

select string_agg(quote_literal(k.id),',') as batch from (select a.id from ideas a order by a.id limit 200) k
\gset
explain (analyze,buffers)
insert into idea_metrics as m (idea_id,metric,value,algorithm)
select i.id,'attention.30d',count(s.id),'baseline-v0' from ideas i left join stances s
  on s.idea_id=i.id and s.kind='important' and s.retracted_at is null and s.created_at>now()-interval '30 days'
where i.id in (:batch) group by i.id
on conflict(idea_id,metric) do update set value=excluded.value, algorithm=excluded.algorithm, computed_at=now()
where (m.value,m.algorithm) is distinct from (excluded.value,excluded.algorithm);
rollback;
