-- One opaque clock. No clinical rows or user identifiers in the publication.
create table public.city_clock (id smallint primary key check(id=1), version bigint not null);
insert into public.city_clock values (1,0);
alter table public.city_clock enable row level security;
revoke all on public.city_clock from public,anon,authenticated;
grant select on public.city_clock to authenticated;
create function city_internal.active_staff() returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(auth.jwt()->>'aal'='aal2' and exists(
 select 1 from auth.sessions ss join auth.users u on u.id=ss.user_id
 join city_smiles.staff_access a on a.account=u.id and a.email=lower(u.email)
 where ss.id=(auth.jwt()->>'session_id')::uuid and u.id=auth.uid() and a.enabled
 and u.email_confirmed_at is not null and u.deleted_at is null),false)
$$;
revoke all on function city_internal.active_staff() from public,anon;
grant execute on function city_internal.active_staff() to authenticated;
create policy active_staff_read on public.city_clock for select to authenticated using ((select city_internal.active_staff()));
create function city_internal.changed() returns trigger language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if exists(select 1 from affected) then
   update public.city_clock set version=version+1 where id=1;
 end if;
 return null;
end $$;
revoke all on function city_internal.changed() from public,anon,authenticated;
do $$
declare t text;
begin
 foreach t in array array['patients','visits','entries','money','stock','staff_access','queue','closed_tasks','suppressed'] loop
  execute format('create trigger clock_insert after insert on city_smiles.%I referencing new table as affected for each statement execute function city_internal.changed()',t);
  execute format('create trigger clock_update after update on city_smiles.%I referencing new table as affected for each statement execute function city_internal.changed()',t);
  execute format('create trigger clock_delete after delete on city_smiles.%I referencing old table as affected for each statement execute function city_internal.changed()',t);
 end loop;
end $$;
alter publication supabase_realtime add table public.city_clock;
