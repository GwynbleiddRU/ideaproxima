-- Input is generated in PostgreSQL so rows never cross the client connection.
-- Ordinals make the page sample and actor-to-idea assignment reproducible.
create function pg_temp.fixture_id(kind int, ordinal int) returns uuid
language sql immutable strict as $$
  select ('00000000-0000-4000-800' || kind || '-' || lpad(to_hex(ordinal), 12, '0'))::uuid
$$;
create temp table size on commit drop as select current_setting('ipx_load.ideas')::int as n;
create temp table words (lang text, phrase text, position serial) on commit drop;
insert into words(lang, phrase) values
  ('en','Rainwater storage'), ('zh-Hans','雨水收集'), ('es','Almacenamiento de agua'),
  ('ar','تخزين مياه الأمطار'), ('pt-BR','Armazenamento de água'), ('id','Penyimpanan air hujan'),
  ('fr','Stockage des eaux'), ('ja','雨水の貯留'), ('ru','Сбор дождевой воды'),
  ('de','Regenwasser speichern'), ('hi','वर्षा जल संचयन'), ('ko','빗물 저장');
create temp table taxonomy on commit drop as
  select topics.id, topics.slug, row_number() over(order by topics.position, topics.slug) as pos from topics;

insert into people(id,handle,display_name,created_at)
select pg_temp.fixture_id(1,s.i), 'load-' || s.i, 'Contributor ' || s.i, now()-interval '2 years'
from size cross join lateral generate_series(1,2*size.n) s(i);
insert into accounts(person_id,email,created_at,email_verified_at,established_at)
select p.id,p.handle || '@example.invalid',p.created_at,p.created_at,p.created_at from people p;

insert into ideas(id,slug,language,proposed_by,title,summary,created_at,updated_at,stage_changed_at)
select pg_temp.fixture_id(2,s.i),'load-' || s.i,w.lang,pg_temp.fixture_id(1,s.i),
  w.phrase || ' ' || s.i,w.phrase || ' · ' || (s.i%997) || ' · ' || w.phrase,
  dates.created,dates.created,dates.created
from size cross join lateral generate_series(1,size.n) s(i)
join words w on w.position=1+(s.i-1)%12
cross join lateral (select now()-interval '1 year'-s.i%180*interval '1 day' as created) dates;
insert into idea_topics(idea_id,topic_id)
select pg_temp.fixture_id(2,s.i),t.id from size cross join lateral generate_series(1,size.n) s(i)
join taxonomy t on t.pos=1+(s.i-1)%(select count(*) from taxonomy);
insert into idea_revisions(id,idea_id,number,author_id,status,decided_by,created_at,decided_at,content)
select pg_temp.fixture_id(3,substring(i.slug from 6)::int),i.id,1,i.proposed_by,'accepted',i.proposed_by,
  i.created_at,i.created_at,jsonb_build_object('language',i.language,'title',i.title,'summary',i.summary,
  'topics',jsonb_build_array(t.slug),'tags','[]'::jsonb,'sections',jsonb_build_object('overview',i.summary))
from ideas i join idea_topics it on it.idea_id=i.id join topics t on t.id=it.topic_id;
update ideas i set current_revision_id=r.id from idea_revisions r where r.idea_id=i.id;
insert into idea_stewards(idea_id,person_id,role,granted_at)
select i.id,i.proposed_by,'originator',i.created_at from ideas i;
insert into stage_transitions(idea_id,to_stage,rationale,decided_by,occurred_at)
select i.id,'imagined','Initial proposal',i.proposed_by,i.created_at from ideas i;

insert into claims(id,statement,language,created_by,created_at)
select pg_temp.fixture_id(4,s.i),w.phrase || ' · ' || s.i,w.lang,pg_temp.fixture_id(1,1+s.i%(2*size.n)),
  now()-interval '300 days' from size cross join lateral generate_series(1,4*size.n) s(i)
join words w on w.position=1+((s.i-1)%size.n)%12;
-- Four claims per idea, plus one link to the neighbouring idea's first claim.
insert into idea_claims(idea_id,claim_id,role,position,added_by,added_at)
select pg_temp.fixture_id(2,s.i),pg_temp.fixture_id(4,case when p.slot=4 then 1+s.i%size.n else s.i+p.slot*size.n end),
  'premise',p.slot,pg_temp.fixture_id(1,s.i),now()-interval '299 days'
from size cross join lateral generate_series(1,size.n) s(i) cross join generate_series(0,4) p(slot);

insert into evaluations(submission_id,evaluator_id,idea_id,dimension,value,created_at)
select gen_random_uuid(),pg_temp.fixture_id(1,1+(s.i+r.slot)%(2*size.n)),pg_temp.fixture_id(2,s.i),
  (array['impact','evidence','feasibility'])[1+r.slot%3],1+(s.i+r.slot/12)%5,
  now()-(r.slot*3+s.i%20)*interval '1 day'
from size cross join lateral generate_series(1,size.n) s(i) cross join generate_series(0,29) r(slot);

-- Disjoint rank bands get 20%, 20%, 20% and 40% of all votes. Within a band distribute
-- the remainder exactly, with distinct actors per idea, including on the smallest fixture.
with widths as (select greatest(8,size.n/1000) as hot,greatest(16,size.n/100) as warm,
  greatest(24,size.n/10) as mid,size.n from size),
bands as (select b.* from widths w cross join lateral (values
 (0,w.hot,16*w.n),(w.hot,w.warm,16*w.n),(w.hot+w.warm,w.mid,16*w.n),
 (w.hot+w.warm+w.mid,w.n-w.hot-w.warm-w.mid,32*w.n)) b(base,width,votes))
insert into stances(person_id,idea_id,kind,created_at,retracted_at)
select pg_temp.fixture_id(1,1+(s.i/b.width+s.i%b.width)%(2*size.n)),pg_temp.fixture_id(2,1+b.base+s.i%b.width),
  'important',dates.created, case when (s.i+(s.i/4)%4)%4<>0 then dates.created+interval '1 hour' end
from bands b cross join size cross join lateral generate_series(0,b.votes-1) s(i)
cross join lateral (select now()-interval '2 hours'-((s.i/b.width+s.i%b.width)%120)*interval '1 day' as created) dates;
insert into comments(idea_id,author_id,kind,body,language,created_at)
select pg_temp.fixture_id(2,1+(s.i-1)%size.n),pg_temp.fixture_id(1,1+(s.i+(s.i-1)/size.n)%(2*size.n)),
  'question',w.phrase || ' ' || s.i || '?', w.lang,now()-s.i%60*interval '1 day'
from size cross join lateral generate_series(1,10*size.n) s(i)
join words w on w.position=1+((s.i-1)%size.n)%12;

insert into activities(occurred_at,actor_id,idea_ids,action,subject_kind,subject_id,payload)
select i.created_at,i.proposed_by,array[i.id],'idea.proposed','idea',i.id,'{}'::jsonb from ideas i
union all select c.created_at,c.created_by,array[l.idea_id],'claim.stated','claim',c.id,'{}'
  from claims c join idea_claims l on l.claim_id=c.id and l.position<4
union all select l.added_at,l.added_by,array[l.idea_id],'claim.linked','idea_claim',l.id,'{}' from idea_claims l
union all select e.created_at,e.evaluator_id,array[e.idea_id],'evaluation.submitted','evaluation_submission',e.submission_id,
  jsonb_build_object('target',jsonb_build_object('kind','idea','id',e.idea_id),'dimensions',jsonb_build_array(e.dimension))
  from evaluations e
union all select s.created_at,s.person_id,array[s.idea_id],'stance.taken','stance',s.id,'{"kind":"important"}' from stances s
union all select s.retracted_at,s.person_id,array[s.idea_id],'stance.retracted','stance',s.id,'{"kind":"important"}'
  from stances s where s.retracted_at is not null
union all select c.created_at,c.author_id,array[c.idea_id],'comment.posted','comment',c.id,'{"kind":"question","parentId":null}'
  from comments c
union all select p.created_at,p.id,'{}'::uuid[],'person.registered','person',p.id,'{}' from people p
union all select p.created_at+v.i*interval '1 week',p.id,'{}'::uuid[],'person.profile_updated','person',p.id,'{}'
  from people p cross join generate_series(1,4) v(i);
