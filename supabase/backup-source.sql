-- Private trigger and read-only package builder for the scheduled worker.
create table city_internal.backup_runs(
 id uuid primary key default gen_random_uuid(),started timestamptz default now(), finished timestamptz, status text default 'running', parts integer, version bigint
);
alter table city_internal.backup_runs enable row level security;
revoke all on city_internal.backup_runs from public,anon,authenticated;
do $$ begin
 perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'clinic_transfer');
 perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'clinic_backup_run');
end $$;
create function public.city_archive(mode text, args jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 run uuid; version_now bigint; row_count bigint; batch integer; t text; ordering text; data jsonb; manifest jsonb:='{}';
begin
 if mode='start' then
  if args->>'key' is null or not exists(select 1 from vault.decrypted_secrets where name='clinic_backup_run' and decrypted_secret=args->>'key') then raise exception 'Denied'; end if;
  perform pg_advisory_xact_lock(23017018);
  update city_internal.backup_runs set status='timeout' where status='running' and started<now()-interval '10 minutes';
  if exists(select 1 from city_internal.backup_runs where status='running') then raise exception 'Already running'; end if;
  select version into version_now from public.city_clock;
  insert into city_internal.backup_runs(version) values(version_now) returning id into run;
  for t,batch in select * from (values ('patients',100),('visits',200),('entries',40),('documents',1),('changes',500),('money',250),('stock',300),('audit',1000),('staff_access',100),('suppressed',500),('queue',300),('closed_tasks',300)) x loop
   execute format('select count(*) from city_smiles.%I',t) into row_count;
   manifest:=manifest||jsonb_build_object(t,jsonb_build_array(row_count,batch));
  end loop;
  return jsonb_build_object('id',run,'version',version_now,'tables',manifest,'token',(select decrypted_secret from vault.decrypted_secrets where name='clinic_transfer'));
 end if;
 run:=(args->>'id')::uuid;
 if mode='finish' then
  update city_internal.backup_runs set finished=now(),status=case when args->>'ok'='true' then 'verified' else 'failed' end,parts=(args->>'parts')::int where id=run and status='running';
  return '{}'::jsonb;
 end if;
 if not exists(select 1 from city_internal.backup_runs b join public.city_clock c on b.version=c.version where b.id=run and b.status='running' and b.started>now()-interval '6 minutes') then raise exception 'Snapshot changed'; end if;
 if mode='check' then return '{}'::jsonb; end if;
 t:=args->>'table';
 if mode<>'page' or t is null or t not in ('patients','visits','entries','documents','changes','money','stock','audit','staff_access','suppressed','queue','closed_tasks') then raise exception 'Invalid archive'; end if;
 ordering:=case t when 'documents' then 'entry_id' when 'staff_access' then 'email' when 'suppressed' then 'phone' when 'closed_tasks' then 'patient_id,task' else 'id' end;
 execute format('select coalesce(jsonb_agg(x),''[]'') from (select * from city_smiles.%I order by %s limit $1 offset $2) x',t,ordering)
 into data using (args->>'limit')::int,(args->>'offset')::bigint;
 return data;
end $$;
revoke all on function public.city_archive(text,jsonb) from public,anon,authenticated;
grant execute on function public.city_archive(text,jsonb) to service_role;
create function city_internal.run_backup() returns bigint language sql security definer set search_path=pg_catalog,pg_temp as $$
 select net.http_post(url:='https://zlcgdrcqcepazepeoywa.supabase.co/functions/v1/clinic-backup',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='clinic_backup_run')),body:='{}'::jsonb,timeout_milliseconds:=145000)
$$;
revoke all on function city_internal.run_backup() from public,anon,authenticated;
create function city_internal.health() returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('last',(select max(finished) from city_internal.backup_runs where status='verified'),'status',(select status from city_internal.backup_runs order by started desc limit 1))
 where city_internal.active_staff()
$$;
revoke all on function city_internal.health() from public,anon;
grant execute on function city_internal.health() to authenticated;
create function public.city_health() returns jsonb language sql security invoker set search_path=pg_catalog,pg_temp as $$select city_internal.health()$$;
revoke all on function public.city_health() from public,anon;
grant execute on function public.city_health() to authenticated;
