-- UTC. 02:00 IST daily with two retry windows if no recent verified copy.
select cron.schedule('clinic-nightly-archive','30 20 * * *','select city_internal.run_backup()');
select cron.schedule('clinic-retry-archive','30 21,22 * * *',$job$
 select city_internal.run_backup() where not exists(
 select 1 from city_internal.backup_runs where status='verified' and finished>now()-interval '4 hours')
$job$);
