create table city_smiles.staff_access(
 email text primary key check(email=lower(trim(email))),
 enabled boolean not null default true,
 created_at timestamptz not null default now()
);
alter table city_smiles.staff_access enable row level security;
create or replace function public.city_staff(uid uuid)
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from auth.users u join city_smiles.staff_access s on lower(u.email)=s.email
 where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null and s.enabled)
$$;
revoke all on function public.city_staff(uuid) from public,anon,authenticated;
grant execute on function public.city_staff(uuid) to service_role;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
do $$
begin
 if not exists(select 1 from vault.secrets where name='city_smiles_cron_secret') then
  perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'city_smiles_cron_secret');
 end if;
end $$;
create or replace function public.city_worker_valid(candidate text)
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from vault.decrypted_secrets where name='city_smiles_cron_secret' and candidate=decrypted_secret)
$$;
revoke all on function public.city_worker_valid(text) from public,anon,authenticated;
grant execute on function public.city_worker_valid(text) to service_role;
