begin;
do $$
declare
 s uuid:=gen_random_uuid(); m jsonb; batch jsonb; i integer; d jsonb; restored int:=0; mismatch boolean;
begin
 select jsonb_object_agg(t,jsonb_build_array(case t when 'patients' then 5000 when 'documents' then 1 else 0 end,100)) into m from unnest(array['patients','documents','entries','audit','visits','staff_access','queue','closed_tasks','money','stock','suppressed','changes']) t;
 perform public.store_snapshot('begin',jsonb_build_object('id',s,'tables',m));
 for i in 0..49 loop
  select jsonb_agg(jsonb_build_object('name','Synthetic Patient '||j,'chart_no',j,'phone','0000000000','allergies','Dummy only','teeth',jsonb_build_object('12','Watch'),'note','परीक्षण')) into batch from generate_series(i*100+1,(i+1)*100) j;
  perform public.store_snapshot('put',jsonb_build_object('id',s,'table','patients','part',i,'rows',batch));
 end loop;
 begin
  perform public.store_snapshot('seal',jsonb_build_object('id',s));
  raise exception 'Incomplete snapshot incorrectly accepted';
 exception when others then
  if sqlerrm<>'Incomplete snapshot' then raise; end if;
 end;
 d:=jsonb_build_array(jsonb_build_object('bytes',convert_to(repeat('demo',524288),'UTF8')));
 perform public.store_snapshot('put',jsonb_build_object('id',s,'table','documents','part',0,'rows',d));
 perform public.store_snapshot('seal',jsonb_build_object('id',s));
 for i in 0..49 loop
  select jsonb_agg(jsonb_build_object('name','Synthetic Patient '||j,'chart_no',j,'phone','0000000000','allergies','Dummy only','teeth',jsonb_build_object('12','Watch'),'note','परीक्षण')) into batch from generate_series(i*100+1,(i+1)*100) j;
  if recovery.read_page(s,'patients',i) is distinct from batch then raise exception 'Mismatch';end if;
  restored:=restored+jsonb_array_length(batch);
 end loop;
 if restored<>5000 or recovery.read_page(s,'documents',0) is distinct from d then raise exception 'Restore failed';end if;
end $$;
rollback;
