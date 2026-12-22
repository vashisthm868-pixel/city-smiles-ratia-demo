-- Only install in the recovery project. No browser access or outbound communications.
create schema recovery;
revoke all on schema recovery from public,anon,authenticated;
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'recovery_data_v1');
create table recovery.snapshots(id uuid primary key,created_at timestamptz default now(),manifest jsonb not null,verified_at timestamptz);
create table recovery.blocks(digest bytea primary key, encrypted bytea not null);
create table recovery.parts(snapshot uuid references recovery.snapshots on delete cascade, t text, part int, n int, digest bytea references recovery.blocks, primary key(snapshot,t,part));
create index block_refs on recovery.parts(digest);
alter table recovery.snapshots enable row level security;
alter table recovery.blocks enable row level security;
alter table recovery.parts enable row level security;
create function public.store_snapshot(op text,p jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare
 sid uuid:=(p->>'id')::uuid; m jsonb; t text:=p->>'table'; k text; d bytea; body text; count_rows int; batch int; part int; enc bytea;
begin
 if op='begin' then
  delete from recovery.snapshots where verified_at is null and created_at<now()-interval '1 day';
  insert into recovery.snapshots(id,manifest) values(sid,p->'tables');
  return '{}'::jsonb;
 end if;
 select manifest into m from recovery.snapshots where id=sid and verified_at is null for update;
 if not found then raise exception 'Unknown snapshot';end if;
 if op='put' then
  if not m?t or jsonb_typeof(p->'rows') is distinct from 'array' then raise exception 'Bad page';end if;
  part:=(p->>'part')::int;count_rows:=(m->t->>0)::int;batch:=(m->t->>1)::int;
  if part<0 or part*batch>=count_rows or jsonb_array_length(p->'rows')<>least(batch,count_rows-part*batch) then raise exception 'Page length'; end if;
  body:=(p->'rows')::text;
  d:=extensions.digest(body,'sha256');
  select decrypted_secret into strict k from vault.decrypted_secrets where name='recovery_data_v1';
  if not exists(select 1 from recovery.blocks where digest=d) then
   insert into recovery.blocks values(d,extensions.pgp_sym_encrypt(body,k,'cipher-algo=aes256,compress-algo=1')) on conflict do nothing;
  end if;
  select encrypted into strict enc from recovery.blocks where digest=d;
  if extensions.pgp_sym_decrypt(enc,k) is distinct from body then raise exception 'Content check failed';end if;
  insert into recovery.parts values(sid,t,part,jsonb_array_length(p->'rows'),d);
 elsif op='seal' then
  if (select count(*) from jsonb_object_keys(m))<>12 or exists(select from jsonb_each(m) x where (x.value->>0)::int <>
    (select coalesce(sum(a.n),0) from recovery.parts a where a.snapshot=sid and a.t=x.key)) then raise exception 'Incomplete snapshot'; end if;
  update recovery.snapshots set verified_at=now() where id=sid;
  delete from recovery.snapshots where verified_at is not null and verified_at<now()-interval '7 days' and id not in (select id from recovery.snapshots where verified_at is not null order by verified_at desc limit 2);
  delete from recovery.blocks b where not exists(select 1 from recovery.parts a where a.digest=b.digest);
 else raise exception 'Invalid operation';end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.store_snapshot(text,jsonb) from public,anon,authenticated;
grant execute on function public.store_snapshot(text,jsonb) to service_role;
create function recovery.read_page(sid uuid,relation_name text,part_index int)
returns jsonb language sql security definer set search_path=pg_catalog,pg_temp as $$
 select extensions.pgp_sym_decrypt(b.encrypted,(select decrypted_secret from vault.decrypted_secrets where name='recovery_data_v1'))::jsonb
 from recovery.parts p join recovery.blocks b using(digest) join recovery.snapshots s on p.snapshot=s.id
 where p.snapshot=sid and p.t=relation_name and p.part=part_index and s.verified_at is not null
$$;
revoke all on function recovery.read_page(uuid,text,int) from public,anon,authenticated,service_role;
