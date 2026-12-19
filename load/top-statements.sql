-- Run in the fixture database after resetting statistics immediately before a workload.
select s.queryid, s.calls, round((s.total_exec_time / 1000)::numeric,3) as total_seconds,
       round(s.mean_exec_time::numeric,2) as mean_ms, s.shared_blks_read, s.temp_blks_written,
       regexp_replace(s.query, '\s+', ' ', 'g') as statement
from pg_stat_statements s
where s.dbid = (select d.oid from pg_database d where d.datname=current_database())
  and s.query not like '%pg_stat_statements%'
order by s.total_exec_time desc limit 10;
