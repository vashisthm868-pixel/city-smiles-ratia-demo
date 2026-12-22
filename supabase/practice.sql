-- Apply after clinic.sql and access.sql. The API never accepts an actor or role from a browser.
alter table city_smiles.staff_access add column staff_role text not null default 'reception' check(staff_role in ('reception','dentist','owner')),
 add column account uuid unique, add column display_name text, add column registration text;
create table city_smiles.patients(
 id uuid primary key default gen_random_uuid(), chart_no bigint generated always as identity unique,
 name text not null check(length(trim(name)) between 2 and 80), phone text not null check(phone ~ '^91[6-9][0-9]{9}$'),
 dob date, address text not null default '' check(length(address)<=400),
 family uuid references city_smiles.patients, history text not null default '' check(length(history)<=5000),
 allergies text not null default '' check(length(allergies)<=1200),
 teeth jsonb not null default '{}', rev int not null default 1, created_at timestamptz default now(),
 check(id is distinct from family)
);
create index patients_phone on city_smiles.patients(phone);
alter table city_smiles.visits add column patient_id uuid references city_smiles.patients;
create index visits_patient on city_smiles.visits(patient_id,slot);
create table city_smiles.entries(
 id uuid primary key default gen_random_uuid(), patient_id uuid not null references city_smiles.patients,
 kind text not null check(kind in ('exam','rx','plan','lab','consent','file','history')),
 body jsonb not null check(jsonb_typeof(body)='object' and length(body::text)<=24000),
 actor uuid not null, author text not null, registration text, created_at timestamptz not null default now()
);
create index entries_by_patient on city_smiles.entries(patient_id,created_at);
create table city_smiles.documents(entry_id uuid primary key references city_smiles.entries, bytes bytea not null check(octet_length(bytes) between 12 and 2097152));
create table city_smiles.money(
 id uuid primary key, visit uuid references city_smiles.visits, actor uuid not null,
 kind text not null check(kind in ('payment','refund','expense','salary','commission','adjustment')),
 amount integer not null check(amount between -10000000 and 10000000), discount int not null default 0 check(discount between 0 and 10000000),
 method text not null check(method in ('Cash','UPI','Card','Bank')), memo text not null check(length(memo)<=300),
 created_at timestamptz not null default now()
);
create index money_day on city_smiles.money(created_at);
create table city_smiles.stock(id uuid primary key default gen_random_uuid(),item text not null check(length(item) between 1 and 120), qty integer not null check(qty>=0), minimum integer not null check(minimum>=0), rev integer not null default 1);
create table city_smiles.audit(id bigint generated always as identity primary key,actor uuid not null,action text not null,ref uuid,at timestamptz not null default now());
alter table city_smiles.patients enable row level security;
alter table city_smiles.entries enable row level security;
alter table city_smiles.documents enable row level security;
alter table city_smiles.money enable row level security;
alter table city_smiles.stock enable row level security;
alter table city_smiles.audit enable row level security;
revoke all on all tables in schema city_smiles from public,anon,authenticated;

-- Additional desk tasks never release outbound messages.
alter table city_smiles.patients add column greeting_at timestamptz, add column review_at timestamptz;
create table city_smiles.closed_tasks(
 patient_id uuid references city_smiles.patients,task text not null, actor uuid not null,closed_at timestamptz default now(),primary key(patient_id,task)
);
alter table city_smiles.closed_tasks enable row level security;
revoke all on city_smiles.closed_tasks from public,anon,authenticated;
-- Only the invoker wrapper lives in the PostgREST schema.
create schema city_internal;
revoke all on schema city_internal from public,anon,authenticated;
grant usage on schema city_internal to authenticated;
create or replace function city_internal.desk(op text,p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,city_smiles,pg_temp as $$
declare
 who uuid:=auth.uid(); s staff_access; clinical boolean; day date:=(now() at time zone 'Asia/Kolkata')::date;
 pid uuid:=(p->>'pid')::uuid; person patients; v visits; r jsonb; info jsonb:=p->'body';
 k text:=p->>'kind'; entry uuid; amount int; discount int; startday date; endday date; raw bytea; item stock;
begin
 if who is null or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Second factor required'; end if;
 if not exists(select 1 from auth.sessions ss where ss.user_id=who and ss.id=(auth.jwt()->>'session_id')::uuid) then raise exception 'Session expired'; end if;
 select a.* into s from staff_access a join auth.users u on u.id=a.account and lower(u.email)=a.email
 where a.account=who and a.enabled and u.email_confirmed_at is not null and u.deleted_at is null;
 if not found then raise exception 'Staff access required'; end if;
 clinical:=s.staff_role in ('dentist','owner');
 if op='me' then
  insert into audit(actor,action) values(who,'login');
  return jsonb_build_object('name',s.display_name,'role',s.staff_role,'registration',s.registration);
 end if;
 if op in ('report','audit','expense','team','refund','roster') and s.staff_role<>'owner' then raise exception 'Owner only'; end if;
 if op in ('entry','file','labs') and not clinical then raise exception 'Dentist only'; end if;
 if op in ('create','link','patient','edit','entry') then
  select * into person from patients where id=pid for update;
  if not found then raise exception 'Select a patient'; end if;
 end if;
 if op='search' then
  select coalesce(jsonb_agg(x),'[]') into r from (select id,chart_no,name,phone,dob from patients
   where position(lower(trim(coalesce(p->>'q',''))) in lower(name||' '||phone||' '||chart_no))>0 order by chart_no desc limit 60) x;
 elsif op='preferences' then
  update patients set greeting_at=case when p->'greeting'='true'::jsonb then now() end,
   review_at=case when p->'review'='true'::jsonb then now() end,rev=rev+1 where id=pid and rev=(p->>'rev')::int;
  if not found then raise exception 'Reload patient before editing'; end if;
  r:='{}';
 elsif op='close_task' then
  insert into closed_tasks(patient_id,task,actor) values(pid,left(p->>'task',100),who) on conflict do nothing;
  r:='{}';
 elsif op='tasks' then
  with work as (
   select a.id,a.name,a.phone,'Birthday' as reason,day as due,'birthday-'||day as task from patients a
   where a.greeting_at is not null and to_char(a.dob,'MM-DD')=to_char(day,'MM-DD')
   union all
   select a.id,a.name,a.phone,'Review request', (x.slot at time zone 'Asia/Kolkata')::date+1,'review-'||x.id from patients a
   join visits x on x.patient_id=a.id where a.review_at is not null and x.status='Completed'
   and (x.slot at time zone 'Asia/Kolkata')::date between day-7 and day-1
   and not exists(select from visits later where later.patient_id=a.id and later.slot>x.slot and later.status='Completed')
   union all
   select a.id,a.name,a.phone,'Six-month recall', ((x.slot at time zone 'Asia/Kolkata')+interval '6 months')::date,'recall-'||x.id
   from patients a join visits x on x.patient_id=a.id where x.status='Completed' and x.follow_date is null and x.consent_at is not null
    and ((x.slot at time zone 'Asia/Kolkata')+interval '6 months')::date<=day
    and not exists(select from visits later where later.patient_id=a.id and later.slot>x.slot and later.status<>'Cancelled')
   union all
   select a.id,a.name,a.phone,'Follow-up due',x.follow_date,'follow-'||x.id||'-'||x.follow_rev
    from patients a join visits x on x.patient_id=a.id where x.follow_date<=day and x.consent_at is not null
    and not exists(select from visits later where later.patient_id=a.id and later.slot>x.slot and later.status in ('Confirmed','Completed'))
  )
  select coalesce(jsonb_agg(w order by w.due),'[]') into r from work w where not exists(select from suppressed b where b.phone=w.phone)
   and not exists(select from closed_tasks c where c.patient_id=w.id and c.task=w.task);
 elsif op='patient' then
  r:=(case when clinical then to_jsonb(person) else to_jsonb(person)-'history'-'allergies'-'teeth' end)
   ||jsonb_build_object('entries',case when clinical then (select coalesce(jsonb_agg(e order by e.created_at desc),'[]') from entries e where e.patient_id=pid) else '[]'::jsonb end,
   'visits',(select coalesce(jsonb_agg(x order by x.slot desc),'[]') from visits x where x.patient_id=pid),
   'payments',(select coalesce(jsonb_agg(m order by m.created_at desc),'[]') from money m join visits a on a.id=m.visit where a.patient_id=pid),
   'relatives',(select coalesce(jsonb_agg(jsonb_build_object('name',b.name,'id',b.id)),'[]') from patients b where b.id<>pid and coalesce(b.family,b.id)=coalesce(person.family,pid)));
 elsif op in ('register','edit') then
  if (p->>'dob')::date>day then raise exception 'Check birth date'; end if;
  if op='register' then
   insert into patients(name,phone,dob,address,family) values(trim(p->>'name'),p->>'phone',(p->>'dob')::date,coalesce(p->>'address',''),
    case when pid is null then null else (select coalesce(family,id) from patients where id=pid) end) returning * into person;
   pid:=person.id;
  else
   if person.rev is distinct from (p->>'rev')::int then raise exception 'Reload patient before editing'; end if;
   if person.phone<>p->>'phone' and exists(select from visits a where a.patient_id=pid and (a.status in ('Pending','Confirmed') or a.fee>a.paid or a.follow_date is not null or exists(select from queue q where q.visit=a.id and q.state in ('waiting','sending')))) then raise exception 'Resolve open visits and messages before changing phone'; end if;
   update patients set greeting_at=case when phone=p->>'phone' then greeting_at end, review_at=case when phone=p->>'phone' then review_at end,name=trim(p->>'name'),phone=p->>'phone',dob=(p->>'dob')::date,address=coalesce(p->>'address',''),rev=rev+1 where id=pid;
  end if;
  r:=jsonb_build_object('id',pid);
 elsif op='entry' then
  if person.rev is distinct from (p->>'rev')::int then raise exception 'Reload patient before editing'; end if;
  if k='history' then
   update patients set history=info->>'history',allergies=info->>'allergies' where id=pid;
  elsif k='exam' then
   if jsonb_typeof(info->'teeth') is distinct from 'object' or exists(select from jsonb_each_text(info->'teeth') a where a.key !~ '^[1-4][1-8]$' or a.value is null or a.value not in ('Watch','Decay','Filling','Crown','Missing','Implant','Root canal','Bridge')) then raise exception 'Invalid chart'; end if;
   update patients set teeth=info->'teeth' where id=pid;
  elsif k='rx' then
   if nullif(trim(s.registration),'') is null or nullif(trim(s.display_name),'') is null or nullif(trim(info->>'medicines'),'') is null then raise exception 'Registration and prescription required'; end if;
   info:=info||jsonb_build_object('patient',person.name,'chart_no',person.chart_no,'dob',person.dob);
  elsif k='plan' then
   if coalesce((info->>'cost')::int,-1)<0 or coalesce((info->>'sessions')::int,0)<1 or nullif(trim(info->>'title'),'') is null then raise exception 'Check treatment plan'; end if;
  elsif k='consent' then
   if nullif(trim(info->>'text'),'') is null or nullif(trim(info->>'signer'),'') is null then raise exception 'Consent details required'; end if;
  elsif k='file' then
   raw:=decode(p->>'data','base64');
   if not coalesce(case info->>'mime' when 'application/pdf' then substring(raw,1,5)=decode('255044462d','hex') when 'image/png' then substring(raw,1,8)=decode('89504e470d0a1a0a','hex') when 'image/jpeg' then substring(raw,1,3)=decode('ffd8ff','hex') else false end,false) then raise exception 'Invalid document'; end if;
  end if;
  insert into entries(patient_id,kind,body,actor,author,registration) values(pid,k,info,who,coalesce(s.display_name,'Clinic staff'),s.registration) returning id into entry;
  if k='file' then insert into documents values(entry,raw); end if;
  update patients set rev=rev+1 where id=pid;
  r:=jsonb_build_object('id',entry);
 elsif op='file' then
  select jsonb_build_object('data',encode(d.bytes,'base64'),'mime',e.body->>'mime') into r from documents d join entries e on d.entry_id=e.id where e.id=(p->>'id')::uuid and e.patient_id=pid;
 elsif op='labs' then
  select coalesce(jsonb_agg(x),'[]') into r from (select distinct on(e.patient_id,e.body->>'order') e.patient_id,a.name,e.body,e.created_at from entries e join patients a on a.id=e.patient_id where e.kind='lab' order by e.patient_id,e.body->>'order',e.created_at desc) x;
 elsif op='create' then
  r:=public.city_action('create',jsonb_build_object('actor',who,'source','staff','name',person.name,'phone',person.phone,'dentist',p->>'dentist','date',p->>'date','time',p->>'time','consent',p->'consent'));
  update visits set patient_id=pid where id=(r->>'id')::uuid;
 elsif op='link' then
  update visits set patient_id=pid where id=(p->>'id')::uuid and phone=person.phone and patient_id is null;
  if not found then raise exception 'Check phone and patient link'; end if;
  r:='{}';
 elsif op='list' then
  r:=public.city_action('list',p);
 elsif op in ('cancel','confirm','reschedule','follow','reviewed','stop') then
  r:=public.city_action(op,p||jsonb_build_object('actor',who));
 elsif op in ('bill','refund') then
  select * into v from visits where id=(p->>'id')::uuid for update;
  if not found or v.patient_id is null or v.revision is distinct from (p->>'revision')::int then raise exception 'Link patient or refresh visit'; end if;
  discount:=coalesce((p->>'discount')::int,0);
  amount:=(p->>'amount')::int;
  if amount<0 or amount is null or discount<0 then raise exception 'Invalid payment'; end if;
  if op='refund' then
   if amount<=0 or amount>v.paid or nullif(trim(p->>'memo'),'') is null then raise exception 'Check refund and reason'; end if;
   amount:=-amount;
   update visits set paid=paid+amount where id=v.id;
   select coalesce((select m.discount from money m where m.visit=v.id order by created_at desc limit 1),0) into discount;
   -- Reissue the document with a new bill revision and outstanding balance.
   update visits set due=null where id=v.id;
  end if;
  if op='bill' and v.fee>0 and (p->>'fee')::int-discount<>v.fee and (s.staff_role<>'owner' or nullif(trim(p->>'memo'),'') is null) then raise exception 'Owner and reason required for fee correction'; end if;
  r:=public.city_action('bill',jsonb_build_object('actor',who,'id',v.id,'revision',v.revision,'fee',case when op='refund' then v.fee else (p->>'fee')::int-discount end,'paid',v.paid+amount,'due',case when op='refund' then v.due else (p->>'due')::date end));
  if (r->>'revision')::int=v.revision then raise exception 'No change'; end if;
  insert into money values((p->>'request')::uuid,v.id,who,case when op='refund' then 'refund' when amount=0 then 'adjustment' else 'payment' end,amount,discount,p->>'method',coalesce(p->>'memo',''),now());
 elsif op='expense' then
  if k not in ('expense','commission','salary') or (p->>'amount')::int<=0 then raise exception 'Check expense'; end if;
  insert into money values((p->>'request')::uuid,null,who,k,-(p->>'amount')::int,0,p->>'method',p->>'memo',now());
  r:='{}';
 elsif op='report' then
  startday:=(p->>'start')::date; endday:=(p->>'end')::date;
  if endday<startday or endday-startday>366 then raise exception 'Check period'; end if;
  select coalesce(jsonb_agg(x),'[]') into r from (select m.created_at,m.amount,m.kind,m.method,m.memo,m.discount,vv.number,vv.dentist from money m left join visits vv on vv.id=m.visit where (m.created_at at time zone 'Asia/Kolkata')::date between startday and endday order by m.created_at desc) x;
 elsif op='audit' then
  select coalesce(jsonb_agg(x),'[]') into r from (select a.at,a.action,a.ref,b.display_name from audit a left join staff_access b on b.account=a.actor order by a.id desc limit 200) x;
 elsif op='roster' then
  if nullif(trim(p->>'name'),'') is null or p->>'role' not in ('dentist','reception') or lower(p->>'email') !~ '^[^ @]+@[^ @]+[.][^ @]+$' then raise exception 'Invalid team member'; end if;
  insert into staff_access(email,staff_role,display_name,registration,enabled,account)
   values(lower(trim(p->>'email')),p->>'role',trim(p->>'name'),nullif(trim(p->>'registration'),''),(p->>'enabled')::boolean,
   (select id from auth.users where lower(email)=lower(trim(p->>'email')) and email_confirmed_at is not null and deleted_at is null))
   on conflict(email) do update set staff_role=excluded.staff_role,display_name=excluded.display_name,
    registration=excluded.registration,enabled=excluded.enabled,account=coalesce(staff_access.account,excluded.account)
   where staff_access.staff_role<>'owner';
  if not found then raise exception 'Owner access cannot be edited here'; end if;
  r:='{}';
 elsif op='team' then
  select coalesce(jsonb_agg(jsonb_build_object('email',a.email,'registration',a.registration,'name',a.display_name,'role',a.staff_role,'enabled',a.enabled,'linked',a.account is not null)),'[]') into r from staff_access a;
 elsif op='stock' then
  select coalesce(jsonb_agg(b order by b.item),'[]') into r from stock b;
 elsif op='adjust' then
  if p->>'id' is null then
   insert into stock(item,qty,minimum) values(trim(p->>'item'),(p->>'qty')::int,(p->>'minimum')::int) returning * into item;
  else
   update stock set qty=qty+(p->>'qty')::int,rev=rev+1 where id=(p->>'id')::uuid and rev=(p->>'rev')::int returning * into item;
   if not found then raise exception 'Reload stock'; end if;
  end if;
  r:=to_jsonb(item);
 else raise exception 'Unknown operation'; end if;
 insert into audit(actor,action,ref) values(who,case when op='entry' then k else op end,coalesce(pid,(p->>'id')::uuid));
 return r;
end $$;
revoke all on function city_internal.desk(text,jsonb) from public,anon;
grant execute on function city_internal.desk(text,jsonb) to authenticated;
create or replace function public.city_desk(op text,p jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=pg_catalog,pg_temp as $$
begin
 if auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Second factor required'; end if;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>2900000 then raise exception 'Invalid request'; end if;
 return city_internal.desk(op,p);
end $$;
revoke all on function public.city_desk(text,jsonb) from public,anon;
grant execute on function public.city_desk(text,jsonb) to authenticated;
