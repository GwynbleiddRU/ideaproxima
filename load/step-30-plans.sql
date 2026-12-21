-- Read-only plans on the growth copy. The last three subject types are sparse in this fixture.
select i.id as idea, i.proposed_by as author from ideas i where i.slug = 'load-90000'
\gset
-- Visibility preflight before and after the purge enqueue needs the contributor.
explain (analyze,buffers) select ideas.id from ideas where ideas.id=:'idea' limit 1;
explain (analyze,buffers) select ideas.proposed_by from ideas where ideas.id=:'idea' limit 1;
-- Session invalidation recipients. NOTIFY itself runs at the write transaction's commit.
explain (analyze,buffers) select s.id from sessions s where s.person_id=:'author'
  and s.revoked_at is null and s.expires_at>now();
-- Path and shard resolution runs only in the worker when an edge adapter is installed.
explain (analyze,buffers) select ideas.id,ideas.slug from ideas where ideas.id=any(
  array(select jsonb_array_elements_text(jsonb_build_array(:'idea'::text))::uuid));
explain (analyze,buffers) select 1+count(*)/50000 from ideas where ideas.id<:'idea';
explain (analyze,buffers) select people.handle,
  (select 1+count(*)/50000 from people p where p.id<people.id)
  from people where people.id=:'author';
explain (analyze,buffers) select evidence.claim_id from evidence where evidence.id=:'idea';
explain (analyze,buffers) select arguments.claim_id,arguments.parent_argument_id from arguments where arguments.id=:'idea';
explain (analyze,buffers) select outcomes.initiative_id from outcomes where outcomes.id=:'idea';
