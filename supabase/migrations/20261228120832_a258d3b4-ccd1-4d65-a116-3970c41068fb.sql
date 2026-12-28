do $test$
declare h uuid:='a0000000-0000-0000-0000-000000000001'; caller uuid:='1891477f-4639-4835-aec8-8366b14611d5'; r jsonb; permitted bigint; whole bigint; vid uuid; bid uuid; tid uuid; rejected boolean;
begin
 perform set_config('request.jwt.claim.sub',caller::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',caller,'role','authenticated')::text,true);
 perform set_config('role','authenticated',true);
 select count(*) into permitted from public.beneficiary_services es join public.beneficiaries b on b.id=es.beneficiary_id and b.deleted_at is null where es.organization_id=h and app_private.row_in_scope(auth.uid(),h,es.program_id,es.project_id,'programs') and app_private.effective_beneficiary_visibility(auth.uid(),b.id,h);
 r:=public.explore_run(h,'{"dataset":"enrolments","measure":{"type":"count"},"groups":[]}');
 if permitted>=5 or permitted=0 then
  if coalesce((r#>>'{total,value}')::bigint,-1)<>permitted then raise exception 'Programme manager count does not match assigned scope'; end if;
 elsif not (r#>>'{total,suppressed}')::boolean then raise exception 'Small scope count was not protected'; end if;
 perform set_config('role','none',true);
 select count(*) into whole from public.beneficiary_services where organization_id=h;
 if permitted=whole then raise exception 'Programme manager test had no scope difference'; end if;
 perform set_config('request.jwt.claim.sub','a6b2b9dc-69e6-49d0-a404-34b90b7a6e98',true);
 perform set_config('request.jwt.claims','{"sub":"a6b2b9dc-69e6-49d0-a404-34b90b7a6e98","role":"authenticated"}',true);
 perform set_config('role','authenticated',true);
 begin
  insert into public.analytics_saved_views(organization_id,user_id,name,params,kind,shared_with) values(h,auth.uid(),'Explore tile verification','{"dataset":"beneficiaries","measure":{"type":"count"},"groups":[],"filters":[]}','explore','me') returning id into vid;
  insert into public.explore_dashboards(organization_id,user_id,name) values(h,auth.uid(),'Explore tile verification') returning id into bid;
  insert into public.explore_dashboard_tiles(organization_id,dashboard_id,view_id,created_by) values(h,bid,vid,auth.uid()) returning id into tid;
  update public.analytics_saved_views set deleted_at=now(),updated_by=auth.uid() where id=vid;
  update public.explore_dashboard_tiles set deleted_at=now(),updated_by=auth.uid() where id=tid;
  if not exists(select 1 from public.explore_dashboard_tiles where id=tid and deleted_at is not null) then raise exception 'Orphan tile could not be archived'; end if;
  rejected:=false;
  begin insert into public.explore_dashboard_tiles(organization_id,dashboard_id,view_id,created_by) values(h,bid,vid,auth.uid()); exception when insufficient_privilege then rejected:=true; end;
  if not rejected then raise exception 'Archived view could be pinned'; end if;
  raise exception using errcode='P9999',message='ROLLBACK_TEST_ROWS';
 exception when sqlstate 'P9999' then null;
 end;
 perform set_config('role','none',true);
end $test$;
NOTIFY pgrst,'reload schema';