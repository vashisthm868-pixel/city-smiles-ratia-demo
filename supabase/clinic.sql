-- Run once in a dedicated Supabase project. No patient data in the public schema.
begin;
create schema if not exists city_smiles;
revoke all on schema city_smiles from public,anon,authenticated;
set local search_path=city_smiles,pg_catalog;
create table visits (
 id uuid primary key default gen_random_uuid(),
 number bigint generated always as identity unique,
 patient text not null check(length(patient) between 2 and 80),
 phone text not null check(phone ~ '^91[6-9][0-9]{9}$'),
 dentist text not null check(dentist in ('Dr. Malika','Dr. Ravi Kant')),
 slot timestamptz not null, source text not null check(source in ('website','google','staff')),
 status text not null check(status in ('Pending','Confirmed','Completed','Cancelled')),
 consent_at timestamptz, fee int not null default 0 check(fee between 0 and 10000000),
 paid int not null default 0 check(paid between 0 and fee), due date,
 revision int not null default 1, bill_rev int not null default 0,
 created_at timestamptz not null default now()
);
create unique index single_slot on visits(dentist,slot) where status<>'Cancelled';
create table suppressed(phone text primary key);
create table changes (
 id bigint generated always as identity primary key, visit uuid references visits,
 actor text not null, action text not null, created_at timestamptz default now(), fee int, paid int
);
create table queue (
 id bigint generated always as identity primary key, visit uuid references visits,
 kind text not null, run_at timestamptz not null, rev int not null,
 state text default 'waiting', message_id text, detail text, changed timestamptz default now(),
 unique(visit,kind,rev)
);
create index ready_queue on queue(run_at) where state='waiting';
alter table visits enable row level security;
alter table queue enable row level security;
alter table changes enable row level security;
alter table suppressed enable row level security;

create or replace function public.city_action(op text, p jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,city_smiles as $$
declare
 v visits; old visits; job queue; at_local timestamp; event text; result jsonb;
 actor text:=coalesce(p->>'actor','public'); india text:='Asia/Kolkata'; t timestamptz:=clock_timestamp();
begin
 if op='slots' then
  return coalesce((select jsonb_agg(to_char(slot at time zone india,'HH24:MI')) from visits
   where status<>'Cancelled' and dentist=p->>'dentist' and (slot at time zone india)::date=(p->>'date')::date),'[]');
 elsif op='list' then
  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into result from
   (select a.*,coalesce((select jsonb_agg(jsonb_build_object('kind',q.kind,'state',q.state,'id',q.id,'run_at',q.run_at,'detail',q.detail) order by q.id desc)
    from queue q where q.visit=a.id and q.state<>'void'),'[]') messages
    from visits a where (case when p->>'view'='due' then a.fee>a.paid and status<>'Cancelled'
    when p->>'view'='requests' then status='Pending'
    else (slot at time zone india)::date=(p->>'date')::date end)
    order by a.slot limit 250) x;
  return result;
 elsif op='stop' then
  insert into suppressed values(p->>'phone') on conflict do nothing;
  update visits set consent_at=null,revision=revision+1 where phone=p->>'phone' and consent_at is not null;
  update queue set state='void' where state='waiting' and kind<>'staff_alert' and visit in(select id from visits where phone=p->>'phone');
  return '{}'::jsonb;
 elsif op='status' then
  update queue set state=p->>'state',changed=t where message_id=p->>'mid' and
   (state='accepted' or (state='sent' and p->>'state' in ('delivered','read','failed')) or (state='delivered' and p->>'state'='read'));
  return '{}'::jsonb;
 elsif op='claim' then
  -- An uncertain handoff must be reviewed rather than automatically duplicated.
  update queue set state='review',detail='Check delivery before retrying' where state='sending' and changed<t-interval '10 minutes';
  for job in select * from queue where state='waiting' and run_at<=t order by run_at limit 20 for update skip locked loop
   select * into v from visits where id=job.visit;
   if (job.kind<>'staff_alert' and (v.consent_at is null or exists(select 1 from suppressed where phone=v.phone))) or (job.kind='staff_alert' and v.status<>'Pending')
    or (job.kind='request' and v.status<>'Pending')
    or (job.kind in ('confirmation','rescheduled','tomorrow') and (v.status<>'Confirmed' or v.slot<=t))
    or (job.kind in ('due','overdue') and (v.fee<=v.paid or v.status='Cancelled'))
    or (job.kind in ('invoice','receipt','due','overdue') and (v.bill_rev<>job.rev or v.status='Cancelled'))
    or (job.kind='cancelled' and v.status<>'Cancelled') then
     update queue set state='void' where id=job.id;
   else
    update queue set state='sending',changed=t where id=job.id;
    return jsonb_build_object('id',job.id,'kind',job.kind,'visit',to_jsonb(v));
   end if;
  end loop;
  return 'null'::jsonb;
 elsif op='current' then
  return to_jsonb(exists(select 1 from queue q join visits a on a.id=q.visit
    where q.id=(p->>'id')::bigint and q.state='sending' and (a.consent_at is not null or q.kind='staff_alert')
    and case when q.kind in ('invoice','receipt','due','overdue') then a.bill_rev=q.rev and a.status='Completed'
     else q.rev=a.revision end));
 elsif op='invoice' then
  return (select to_jsonb(a) from visits a where a.id=(p->>'id')::uuid and fee>0);
 elsif op='finish' then
  update queue set state=p->>'state',message_id=p->>'mid',detail=p->>'detail',changed=t where id=(p->>'id')::bigint and state='sending';
  return '{}'::jsonb;
 end if;

 if op in ('create','reschedule') then
  at_local:=((p->>'date')||' '||(p->>'time'))::timestamp;
  if at_local at time zone india<=t or at_local at time zone india>t+interval '180 days'
    or extract(minute from at_local) not in (0,30) or extract(second from at_local)<>0 or
    (case when extract(dow from at_local)=0 then at_local::time<time '10:00' or at_local::time>=time '14:00'
      else at_local::time<time '09:00' or at_local::time>=time '19:00' end) then raise exception 'invalid slot'; end if;
 end if;
 if op='create' then
  insert into visits(patient,phone,dentist,slot,source,status,consent_at)
  values(trim(p->>'name'),p->>'phone',p->>'dentist',at_local at time zone india,p->>'source',
   case when p->>'source'='staff' then 'Confirmed' else 'Pending' end,
   case when p->'consent'='true'::jsonb and not exists(select 1 from suppressed where phone=p->>'phone') then t end)
  returning * into v;
  event:=case when v.status='Pending' then 'request' else 'confirmation' end;
 else
  select * into old from visits where id=(p->>'id')::uuid for update;
  if not found or old.revision is distinct from (p->>'revision')::int then raise exception 'stale visit'; end if;
  if op='bill' and old.status in ('Confirmed','Completed') then
   if (p->>'fee')::int<1 or (p->>'paid')::int<old.paid or (p->>'due')::date is null
    or (p->>'due')::date<(old.slot at time zone india)::date then raise exception 'invalid amount or due date'; end if;
   if old.fee=(p->>'fee')::int and old.paid=(p->>'paid')::int and old.due=(p->>'due')::date then return to_jsonb(old); end if;
   update visits set fee=(p->>'fee')::int,paid=(p->>'paid')::int,due=(p->>'due')::date,
     status='Completed',bill_rev=bill_rev+1,revision=revision+1 where id=old.id returning * into v;
   event:=case when v.paid=v.fee then 'receipt' else 'invoice' end;
  elsif op='confirm' and old.status='Pending' and old.slot>t then
   update visits set status='Confirmed',revision=revision+1 where id=old.id returning * into v;
   event:='confirmation';
  elsif op='reschedule' and old.status in ('Confirmed','Pending') then
   update visits set dentist=p->>'dentist',slot=at_local at time zone india,status='Confirmed',revision=revision+1 where id=old.id returning * into v;
   event:='rescheduled';
  elsif op='cancel' and old.status in ('Pending','Confirmed') then
   update visits set status='Cancelled',revision=revision+1 where id=old.id returning * into v;
   event:='cancelled';
  else raise exception 'invalid transition'; end if;
  update queue set state='void' where visit=v.id and state='waiting';
 end if;
 insert into changes(visit,actor,action,fee,paid) values(v.id,actor,op,v.fee,v.paid);
 if v.status='Pending' and p->'notifyStaff'='true'::jsonb then
  insert into queue(visit,kind,run_at,rev) values(v.id,'staff_alert',t,v.revision);
 end if;
 if v.consent_at is not null then
  insert into queue(visit,kind,run_at,rev) values(v.id,event,t,case when op='bill' then v.bill_rev else v.revision end);
  if v.status='Confirmed' and v.slot>t+interval '24 hours' then
   insert into queue(visit,kind,run_at,rev) values(v.id,'tomorrow',v.slot-interval '24 hours',v.revision);
  elsif op='bill' and v.fee>v.paid then
   if (v.due+time '10:00') at time zone india>t then
    insert into queue(visit,kind,run_at,rev) values(v.id,'due',(v.due+time '10:00') at time zone india,v.bill_rev);
   end if;
   if ((v.due+3)+time '10:00') at time zone india>t then
    insert into queue(visit,kind,run_at,rev) values(v.id,'overdue',((v.due+3)+time '10:00') at time zone india,v.bill_rev);
   end if;
  end if;
 end if;
 return to_jsonb(v);
end $$;
revoke all on function public.city_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.city_action(text,jsonb) to service_role;
commit;
