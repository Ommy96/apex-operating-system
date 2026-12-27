do $test$
declare h uuid:='a0000000-0000-0000-0000-000000000001'; u uuid:='79996490-a5d9-463c-a86c-fe6b64d8d9d2'; r jsonb; cat jsonb; ds jsonb; k text; rejected boolean; fid uuid; aid uuid; bids uuid[]; label text:='Explore temporary verification';
begin
 perform set_config('request.jwt.claim.sub','a6b2b9dc-69e6-49d0-a404-34b90b7a6e98',true);
 perform set_config('request.jwt.claims','{"sub":"a6b2b9dc-69e6-49d0-a404-34b90b7a6e98","role":"authenticated"}',true);
 perform set_config('role','authenticated',true);
 cat:=public.explore_catalogue(h);
 if jsonb_array_length(cat)<15 then raise exception 'Catalogue missing core datasets'; end if;
 for k in select jsonb_array_elements_text('["beneficiaries","households","enrolments","attendance","activities","academics","school_visits","home_visits","vulnerability","needs","distributions","cases","complaints","tasks","indicator_values"]') loop
  r:=public.explore_run(h,jsonb_build_object('dataset',k,'measure',jsonb_build_object('type','count'),'groups','[]'::jsonb));
  if r is null then raise exception 'Empty engine response for %',k; end if;
  perform public.explore_dataset_profile(h,k);
 end loop;
 r:=public.explore_run(h,'{"dataset":"needs","measure":{"type":"pct_category","field":"status","value":"met"},"groups":["f:need_type"]}');
 r:=public.explore_run(h,'{"dataset":"enrolments","measure":{"type":"distinct_beneficiaries"},"groups":["d:programme","t:year"],"date_from":"2026-01-01","date_to":"2026-12-31","compare":true}');
 perform public.explore_field_values(h,'beneficiaries','d:sex');
 rejected:=false;
 begin perform public.explore_run(h,'{"dataset":"beneficiaries","measure":{"type":"count"},"sql":"select 1"}'); exception when sqlstate '22023' then rejected:=true; end;
 if not rejected then raise exception 'Raw SQL key accepted'; end if;
 rejected:=false;
 begin perform public.explore_run(h,'{"dataset":"beneficiaries","measure":{"type":"count"},"groups":["f:institution_name"]}'); exception when sqlstate '22023' then rejected:=true; end;
 if not rejected then raise exception 'Free text grouping accepted'; end if;
 begin
  insert into public.me_forms(organization_id,name,status,requires_beneficiary_link) values(h,label,'draft',true) returning id into fid;
  insert into public.me_form_fields(organization_id,form_id,field_label,field_key,field_type) values(h,fid,'Attended','attended','boolean');
  cat:=public.explore_catalogue(h);
  if not exists(select 1 from jsonb_array_elements(cat) d where d->>'key'='form:'||fid::text and d->'fields' @> '[{"key":"attended","type":"yesno"}]') then raise exception 'New M&E form not discovered'; end if;
  perform public.explore_run(h,jsonb_build_object('dataset','form:'||fid,'measure',jsonb_build_object('type','pct_yes','field','attended'),'groups','[]'::jsonb));
  select array_agg(id) into bids from (select id from public.beneficiaries where organization_id=h and deleted_at is null order by id limit 3) b;
  insert into public.activities(organization_id,program_id,project_id,name,type,status,scheduled_at) values(h,'7ba5b377-b882-4ad0-af70-ec1dc1d5f7ec','b105bfcf-bdc7-4d55-ae28-b874e26c3777',label,'event','planned',now()) returning id into aid;
  insert into public.activity_participants(organization_id,activity_id,beneficiary_id,attended) select h,aid,b,true from unnest(bids) b;
  r:=public.explore_run(h,jsonb_build_object('dataset','attendance','measure',jsonb_build_object('type','pct_yes','field','attended'),'groups',jsonb_build_array('f:activity'),'filters',jsonb_build_array(jsonb_build_object('field','f:activity','op','eq','value',label))));
  if jsonb_array_length(r->'cells')<>1 or not (r#>>'{cells,0,suppressed}')::boolean or r#>>'{cells,0,value}' is not null then raise exception '3-person cell was not protected'; end if;
  raise exception using errcode='P9999',message='ROLLBACK_TEST_ROWS';
 exception when sqlstate 'P9999' then null;
 end;
 perform set_config('request.jwt.claim.sub','3a5cfe63-2725-4ba8-b8eb-2b112e59c24e',true);
 perform set_config('request.jwt.claims','{"sub":"3a5cfe63-2725-4ba8-b8eb-2b112e59c24e","role":"authenticated"}',true);
 cat:=public.explore_catalogue(u);
 r:=public.explore_run(u,'{"dataset":"beneficiaries","measure":{"type":"count"},"groups":["d:county"]}');
 rejected:=false;
 begin perform public.explore_run(h,'{"dataset":"beneficiaries","measure":{"type":"count"}}'); exception when insufficient_privilege then rejected:=true; end;
 if not rejected then raise exception 'Umazi caller could read H2HO'; end if;
 perform set_config('role','none',true);
end $test$;
NOTIFY pgrst,'reload schema';