-- Operator only. Offline, empty, matching schema. See ops/README.md.
do $$
declare
 t text; c text; expected bigint; actual bigint; seq text; high bigint;
begin
 if (select count(*) from pg_temp.restore_manifest)<>1 then raise exception 'One manifest required'; end if;
 foreach t in array array['staff_access','patients','visits','suppressed','changes','queue','entries','documents','money','stock','audit','closed_tasks'] loop
  execute format('lock table city_smiles.%I in access exclusive mode',t);
  execute format('select count(*) from city_smiles.%I',t) into actual;
  if actual<>0 then raise exception 'Nonempty target %',t; end if;
  select (m->t->>0)::bigint into expected from pg_temp.restore_manifest;
  execute format('insert into city_smiles.%I overriding system value select r.* from pg_temp.restore_pages p cross join lateral jsonb_populate_recordset(null::city_smiles.%I,p.body) r where p.rel=$1',t,t) using t;
  get diagnostics actual=row_count;
  if actual is distinct from expected then raise exception 'Count mismatch %',t; end if;
  c:=case when t='patients' then 'chart_no' when t='visits' then 'number' when t in ('changes','queue','audit') then 'id' end;
  if c is not null and actual>0 then
   seq:=pg_get_serial_sequence('city_smiles.'||t,c);
   execute format('select max(%I) from city_smiles.%I',c,t) into high;
   execute format('alter sequence %s restart with %s',seq::regclass,high+1);
  end if;
 end loop;
 update city_smiles.staff_access set enabled=false,account=null;
 update city_smiles.queue set state='void' where state in ('waiting','sending');
end $$;
