select current_setting('server_version') as postgres, pg_database_size(current_database()) as bytes;
select (select count(*) from accounts) as accounts, (select count(*) from ideas) as ideas,
       (select count(*) from claims) as claims, (select count(*) from evaluations) as evaluations,
       (select count(*) from stances) as stances, (select count(*) from comments) as comments,
       (select count(*) from activities) as activities, (select count(*) from idea_metrics) as metrics,
       (select count(*) from search_documents) as search_documents;
select i.language,count(*) from ideas i group by i.language order by i.language;
select count(*) as shared_claims from (
  select ic.claim_id from idea_claims ic group by ic.claim_id having count(*)>1
) shared;
select min(m.value) as min, percentile_cont(0.5) within group (order by m.value) as median,
       percentile_cont(0.99) within group (order by m.value) as p99, max(m.value) as max
from idea_metrics m where m.metric='attention';
