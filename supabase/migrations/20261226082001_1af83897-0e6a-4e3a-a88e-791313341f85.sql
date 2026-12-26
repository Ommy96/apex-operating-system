alter table public.analytics_saved_views add column if not exists deleted_at timestamptz, add column if not exists updated_by uuid;
alter table public.explore_dashboards add column if not exists deleted_at timestamptz, add column if not exists updated_by uuid;
alter table public.explore_dashboard_tiles add column if not exists deleted_at timestamptz, add column if not exists updated_by uuid, add column if not exists updated_at timestamptz not null default now();
create trigger explore_views_updated_at before update on public.analytics_saved_views for each row execute function public.update_updated_at_column();
create trigger explore_tiles_updated_at before update on public.explore_dashboard_tiles for each row execute function public.update_updated_at_column();
drop index if exists public.explore_dashboards_admin_unique;
create unique index explore_dashboards_admin_unique on public.explore_dashboards(organization_id) where placement='admin' and deleted_at is null;
drop index if exists public.explore_dashboards_program_unique;
create unique index explore_dashboards_program_unique on public.explore_dashboards(program_id) where placement='program' and deleted_at is null;
alter table public.explore_dashboard_tiles drop constraint explore_dashboard_tiles_dashboard_id_view_id_key;
create unique index explore_tiles_active_view_unique on public.explore_dashboard_tiles(dashboard_id,view_id) where deleted_at is null;

-- Extend the existing definitions in place; no old engine or catalogue copy is retained.
do $patch$
declare def text; old text;
begin
 select pg_get_functiondef('app_private.explore_execute(uuid,jsonb)'::regprocedure) into def;
 old:=def;
 def:=replace(def,'meas text; people text;', 'meas text; people text; support text := ''null::bigint''; support_other text := ''null::bigint'';');
 def:=replace(def,'  people := case when hb then', $new$
  if hb and mt in ('pct_yes','pct_category') then
    if mt='pct_yes' then
      support:=format('count(distinct case when (%s) then (%s) end)',raw,ds->>'ben');
      support_other:=format('count(distinct case when not (%s) then (%s) end)',raw,ds->>'ben');
    elsif ty='category' then
      support:=format('count(distinct case when %s=($2 #>> ''{measure,value}'') then (%s) end)',x->>'expr',ds->>'ben');
      support_other:=format('count(distinct case when %s<>($2 #>> ''{measure,value}'') then (%s) end)',x->>'expr',ds->>'ben');
    elsif ty='multi' then
      support:=format('count(distinct case when (%s) ? ($2 #>> ''{measure,value}'') then (%s) end)',raw,ds->>'ben');
      support_other:=format('count(distinct case when jsonb_typeof(%s)=''array'' and not ((%s) ? ($2 #>> ''{measure,value}'')) then (%s) end)',raw,raw,ds->>'ben');
    end if;
  end if;
  people := case when hb then$new$);
 def:=replace(def,'(people is not null and people > 0 and people < $5) as sup', '(people is not null and ((people < $5 and n>0) or (support between 1 and $5-1) or (support_other between 1 and $5-1))) as sup');
 def:=replace(def,'count(*) as n from %s where %s group by', 'count(*) as n, (%s) as support, (%s) as support_other from %s where %s group by');
 def:=replace(def,'g1, g2, meas, people, from_sql, where_sql);','g1, g2, meas, people, support, support_other, from_sql, where_sql);');
 def:=replace(def,'  d_to := app_private.explore_safe_date(_spec->>''date_to'');', '  d_to := app_private.explore_safe_date(_spec->>''date_to''); if d_from is not null and d_to is not null and d_to < d_from then raise exception ''The end date must be on or after the start date'' using errcode=''22023''; end if;');
 if def=old then raise exception 'Engine patch did not match'; end if;
 execute def;

 select pg_get_functiondef('app_private.explore_dataset(uuid,text)'::regprocedure) into def;
 def:=replace(def,'typ := case lower(f.field_type)', 'continue when (coalesce(f.field_key,'''')||'' ''||coalesce(f.field_label,'''')) ~* ''(cost|budget|amount|payment|currency|balance|income|revenue|financial|hiv|medical|diagnosis|safeguard)''; typ := case lower(f.field_type)');
 def:=replace(def,'typ := case lower(f.question_type)', 'continue when coalesce(f.question_text,'''') ~* ''(cost|budget|amount|payment|currency|balance|income|revenue|financial|hiv|medical|diagnosis|safeguard)''; typ := case lower(f.question_type)');
 def:=replace(def,'typ := case lower(coalesce(cf->>''type'',''text''))', 'continue when (nm||'' ''||coalesce(cf->>''label'','''')) ~* ''(cost|budget|amount|payment|currency|balance|income|revenue|financial|hiv|medical|diagnosis|safeguard)''; typ := case lower(coalesce(cf->>''type'',''text''))');
 def:=replace(def,'  return ds;', '  if _key=''home_visits'' then ds:=jsonb_set(ds,''{fields}'',(select coalesce(jsonb_agg(v),''[]''::jsonb) from jsonb_array_elements(ds->''fields'') v where v->>''key''<>''health_status'')); end if; return ds;');
 execute def;
end $patch$;

create or replace function public.explore_run(_org uuid,_spec jsonb) returns jsonb
language plpgsql stable set search_path=public set statement_timeout='5s' as $$
begin
 if auth.uid() is null or not(public.user_belongs_to_org(auth.uid(),_org) or public.has_role(auth.uid(),'admin'::public.user_role)) then raise exception 'Not allowed' using errcode='42501'; end if;
 if jsonb_typeof(_spec) is distinct from 'object' or exists(select 1 from jsonb_object_keys(_spec) k where k not in ('dataset','measure','groups','filters','date_from','date_to','program_id','project_id','county','compare','minimum_cell_size')) then raise exception 'Invalid request: only catalogue fields are accepted' using errcode='22023'; end if;
 if jsonb_typeof(_spec->'measure') is distinct from 'object' or exists(select 1 from jsonb_object_keys(_spec->'measure') k where k not in ('type','field','value')) then raise exception 'Invalid measure' using errcode='22023'; end if;
 return app_private.explore_execute(_org,_spec);
end $$;

create or replace function public.explore_validate_tile() returns trigger language plpgsql set search_path=public as $$
begin
 if not exists(select 1 from public.explore_dashboards d join public.analytics_saved_views v on v.id=new.view_id where d.id=new.dashboard_id and d.organization_id=new.organization_id and v.organization_id=new.organization_id and v.kind='explore' and d.deleted_at is null and v.deleted_at is null) then raise exception 'The view and dashboard must be active, in your organisation and visible to you' using errcode='42501'; end if;
 return new;
end $$;
NOTIFY pgrst,'reload schema';