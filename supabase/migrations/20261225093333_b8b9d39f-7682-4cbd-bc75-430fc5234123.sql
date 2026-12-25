revoke all on public.explore_dashboards, public.explore_dashboard_tiles from anon;

create or replace function app_private.explore_from(ds jsonb, _enrol boolean) returns text
language plpgsql immutable set search_path=public as $$
declare s text; scoped text := 'true'; hb boolean := ds->>'ben' is not null; hh text := ds->>'hh'; p text := ds->>'prog'; pj text := ds->>'proj'; org text := ds->>'org';
begin
 s := ds->>'src';
 if hb then
  s := s || ' left join public.beneficiaries b on b.id=(' || (ds->>'ben') || ') and b.deleted_at is null';
  scoped := '((b.id is not null and app_private.effective_beneficiary_visibility(auth.uid(),b.id,'||org||'))';
  if hh is not null then scoped:=scoped||' or ('||hh||' is not null and app_private.effective_household_visibility(auth.uid(),'||hh||','||org||'))'; end if;
  scoped := scoped || ')';
 elsif ds->>'key'='households' then
  scoped := 'app_private.effective_household_visibility(auth.uid(),t.id,'||org||')';
 end if;
 if p is not null or pj is not null then
  scoped := '('||scoped||') and app_private.row_in_scope(auth.uid(),'||org||','||coalesce(p,'null::uuid')||','||coalesce(pj,'null::uuid')||',''programs'')';
 end if;
 if ds->>'key'='indicator_values' then
  scoped := scoped || ' and (app_private.user_has_org_reach(auth.uid(),'||org||',''indicators'') or i.program_ids && app_private.user_scope_program_ids(auth.uid(),'||org||'))';
 end if;
 if ds->>'key'='home_visits' then
  scoped := scoped || ' and public.user_has_permission(auth.uid(),'||org||',''visitations'',''view'',''visits'')';
 end if;
 s := s || ' join lateral (select 1 where '||scoped||') explore_scope on true';
 if _enrol then s:=s||' left join public.beneficiary_services es on es.beneficiary_id=b.id and lower(es.status)=''active'' and app_private.row_in_scope(auth.uid(),es.organization_id,es.program_id,es.project_id,''programs'')'; end if;
 return s;
end $$;

create or replace function public.explore_catalogue(_org uuid) returns jsonb
language plpgsql stable set search_path=public as $$
declare k text; ds jsonb; out jsonb:='[]'; n bigint; last_at timestamptz;
begin
 if auth.uid() is null or not(public.user_belongs_to_org(auth.uid(),_org) or public.has_role(auth.uid(),'admin'::public.user_role)) then raise exception 'Not allowed' using errcode='42501'; end if;
 foreach k in array app_private.explore_dataset_keys(_org) loop
  ds:=app_private.explore_dataset(_org,k); continue when ds is null;
  execute format('select count(*), max((%s)::timestamptz) from %s where (%s)=$1 and (%s)',coalesce(ds->>'date','null'),app_private.explore_from(ds,false),ds->>'org',ds->>'cond') into n,last_at using _org;
  out:=out||(app_private.explore_public_dataset(ds)||jsonb_build_object('row_count',case when ds->>'people' is not null and n between 1 and 4 then null else n end,'count_suppressed',ds->>'people' is not null and n between 1 and 4,'last_updated',case when n between 1 and 4 then null else last_at end));
 end loop;
 return out;
end $$;

create or replace function public.explore_dataset_profile(_org uuid,_dataset text) returns jsonb
language plpgsql stable set search_path=public as $$
declare ds jsonb; f jsonb; parts text:='''{}''::jsonb'; res jsonb; filled jsonb; n bigint;
begin
 if auth.uid() is null or not(public.user_belongs_to_org(auth.uid(),_org) or public.has_role(auth.uid(),'admin'::public.user_role)) then raise exception 'Not allowed' using errcode='42501'; end if;
 ds:=app_private.explore_dataset(_org,_dataset); if ds is null then raise exception 'Unknown dataset' using errcode='22023'; end if;
 for f in select x from jsonb_array_elements(ds->'fields') x loop
  parts:=parts||format(' || jsonb_build_object(%L,%s)',f->>'key',case f->>'type' when 'multi' then format('count(*) filter(where jsonb_typeof(%1$s)=''array'' and jsonb_array_length(%1$s)>0)',f->>'expr') when 'category' then format('count(nullif(btrim((%s)::text),''''))',f->>'expr') when 'text' then format('count(nullif(btrim((%s)::text),''''))',f->>'expr') else format('count(%s)',f->>'expr') end);
 end loop;
 execute format('select jsonb_build_object(''rows'',count(*),''filled'',%s) from %s where (%s)=$1 and (%s)',parts,app_private.explore_from(ds,false),ds->>'org',ds->>'cond') into res using _org;
 n:=(res->>'rows')::bigint;
 if ds->>'people' is not null then
  select coalesce(jsonb_object_agg(key,case when n between 1 and 4 or (value::text)::bigint between 1 and 4 or n-(value::text)::bigint between 1 and 4 then 'null'::jsonb else value end),'{}') into filled from jsonb_each(res->'filled');
  res:=jsonb_build_object('rows',case when n between 1 and 4 then null else n end,'filled',filled);
 end if;
 return res;
end $$;

create or replace function app_private.explore_shares_team(_owner uuid,_org uuid) returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and public.user_belongs_to_org(auth.uid(),_org) and (
 exists(select 1 from public.department_members a join public.department_members o on o.department_id=a.department_id where a.organization_id=_org and a.user_id=auth.uid() and o.user_id=_owner and a.start_date<=current_date and o.start_date<=current_date and (a.end_date is null or a.end_date>current_date) and (o.end_date is null or o.end_date>current_date))
 or exists(select 1 from public.programme_team a join public.programme_team o on o.program_id=a.program_id where a.org_id=_org and a.staff_id=auth.uid() and o.staff_id=_owner and a.start_date<=current_date and o.start_date<=current_date and (a.end_date is null or a.end_date>current_date) and (o.end_date is null or o.end_date>current_date))
 or exists(select 1 from public.project_team_members a join public.project_team_members o on o.project_id=a.project_id join public.projects pj on pj.id=a.project_id where pj.organization_id=_org and a.user_id=auth.uid() and o.user_id=_owner and a.start_date<=current_date and o.start_date<=current_date and (a.end_date is null or a.end_date>current_date) and (o.end_date is null or o.end_date>current_date)))
$$;
revoke all on function app_private.explore_shares_team(uuid,uuid) from public,anon;
grant execute on function app_private.explore_shares_team(uuid,uuid) to authenticated;

create or replace function public.explore_validate_tile() returns trigger language plpgsql set search_path=public as $$
begin
 if not exists(select 1 from public.explore_dashboards d join public.analytics_saved_views v on v.id=new.view_id where d.id=new.dashboard_id and d.organization_id=new.organization_id and v.organization_id=new.organization_id and v.kind='explore') then raise exception 'The view and dashboard must be in your organisation and visible to you' using errcode='42501'; end if;
 return new;
end $$;
create trigger explore_validate_tile before insert or update on public.explore_dashboard_tiles for each row execute function public.explore_validate_tile();
NOTIFY pgrst,'reload schema';