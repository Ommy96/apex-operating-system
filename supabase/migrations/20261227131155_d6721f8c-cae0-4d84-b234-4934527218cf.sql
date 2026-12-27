create or replace function public.explore_validate_tile() returns trigger language plpgsql set search_path=public as $$
begin
 if new.deleted_at is not null then return new; end if;
 if not exists(select 1 from public.explore_dashboards d join public.analytics_saved_views v on v.id=new.view_id where d.id=new.dashboard_id and d.organization_id=new.organization_id and v.organization_id=new.organization_id and v.kind='explore' and d.deleted_at is null and v.deleted_at is null) then raise exception 'The view and dashboard must be active, in your organisation and visible to you' using errcode='42501'; end if;
 return new;
end $$;

create or replace function app_private.explore_dataset(_org uuid,_key text) returns jsonb language plpgsql stable set search_path=public as $fn$
declare ds jsonb; fid uuid; f record; fields jsonb:='[]'; typ text; e text; cf jsonb; nm text; lbl text; descr text;
 blocked text:='(cost|budget|amount|payment|currency|balance|income|revenue|financial|hiv|medical|diagnosis|safeguard)';
begin
 if _key is null then return null; end if;
 if _key like 'form:%' then
  begin fid:=substr(_key,6)::uuid; exception when others then return null; end;
  select m.name,m.description into lbl,descr from public.me_forms m where m.id=fid and m.organization_id=_org and m.deleted_at is null;
  if not found then return null; end if;
  for f in select field_key,field_label,field_type from public.me_form_fields where form_id=fid and organization_id=_org order by display_order loop
   continue when (coalesce(f.field_key,'')||' '||coalesce(f.field_label,''))~*blocked;
   typ:=case lower(f.field_type) when 'number' then 'number' when 'decimal' then 'number' when 'scale' then 'number' when 'calculated' then 'number' when 'boolean' then 'yesno' when 'select' then 'category' when 'multiselect' then 'multi' when 'date' then 'date' when 'datetime' then 'date' when 'text' then 'text' when 'textarea' then 'text' when 'location' then 'text' else null end;
   continue when typ is null or f.field_key is null;
   e:=case typ when 'number' then format('(case when (t.data->>%1$L) ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (t.data->>%1$L)::numeric end)',f.field_key)
    when 'yesno' then format('(case when lower(t.data->>%1$L) in (''true'',''yes'',''1'') then true when lower(t.data->>%1$L) in (''false'',''no'',''0'') then false end)',f.field_key)
    when 'date' then format('app_private.explore_safe_date(t.data->>%L)',f.field_key) when 'multi' then format('(t.data->%L)',f.field_key) else format('(t.data->>%L)',f.field_key) end;
   fields:=fields||jsonb_build_object('key',f.field_key,'label',coalesce(nullif(f.field_label,''),f.field_key),'type',typ,'expr',e);
  end loop;
  return jsonb_build_object('key',_key,'label',lbl,'description',coalesce(nullif(descr,''),'Submissions to this M&E form.'),'grain','One row per submission','source','form','src','public.me_form_submissions t','cond',format('t.form_id=%L::uuid and t.deleted_at is null',fid),'org','t.organization_id','id','t.id','date','t.submission_date','ben','t.beneficiary_ids[1]','hh','t.household_id','prog','t.program_id','proj','t.project_id','county','t.location_county','sub_county','t.location_sub_county','people','beneficiary','fields',fields);
 elsif _key like 'survey:%' then
  begin fid:=substr(_key,8)::uuid; exception when others then return null; end;
  select s.title,s.description into lbl,descr from public.surveys s where s.id=fid and s.organization_id=_org;
  if not found then return null; end if;
  for f in select id,question_text,question_type from public.survey_questions where survey_id=fid order by sort_order loop
   continue when coalesce(f.question_text,'')~*blocked;
   typ:=case lower(f.question_type) when 'number' then 'number' when 'rating' then 'number' when 'scale' then 'number' when 'yes_no' then 'yesno' when 'single_choice' then 'category' when 'multiple_choice' then 'multi' when 'date' then 'date' when 'text' then 'text' else null end;
   continue when typ is null;
   e:=case typ when 'number' then format('(select coalesce(sa.answer_number,case when sa.answer_text ~ ''^-?[0-9]+(\.[0-9]+)?$'' then sa.answer_text::numeric end) from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id)
    when 'yesno' then format('(select case when lower(sa.answer_text) in (''true'',''yes'',''1'') then true when lower(sa.answer_text) in (''false'',''no'',''0'') then false end from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id)
    when 'date' then format('(select app_private.explore_safe_date(sa.answer_text) from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id)
    when 'multi' then format('(select sa.answer_json from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id)
    else format('(select sa.answer_text from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id) end;
   fields:=fields||jsonb_build_object('key',f.id::text,'label',f.question_text,'type',typ,'expr',e);
  end loop;
  return jsonb_build_object('key',_key,'label',lbl,'description',coalesce(nullif(descr,''),'Responses to this survey.'),'grain','One row per response','source','survey','src','public.survey_responses t join public.surveys sv on sv.id=t.survey_id','cond',format('t.survey_id=%L::uuid',fid),'org','sv.organization_id','id','t.id','date','t.submitted_at','ben','t.beneficiary_id','prog','sv.program_id','proj','sv.project_id','people','beneficiary','fields',fields);
 end if;
 select d into ds from jsonb_array_elements(app_private.explore_registry()) d where d->>'key'=_key;
 if ds is null then return null; end if;
 if _key='beneficiaries' then
  fields:=ds->'fields';
  for cf in select x from public.org_beneficiary_config c,jsonb_array_elements(case when jsonb_typeof(c.custom_fields)='array' then c.custom_fields else '[]'::jsonb end) x where c.organization_id=_org loop
   nm:=cf->>'name'; continue when nm is null or nm='' or (nm||' '||coalesce(cf->>'label',''))~*blocked;
   typ:=case lower(coalesce(cf->>'type','text')) when 'number' then 'number' when 'select' then 'category' when 'multiselect' then 'multi' when 'boolean' then 'yesno' when 'checkbox' then 'yesno' when 'date' then 'date' else 'text' end;
   e:=case typ when 'number' then format('(case when (t.sector_data->>%1$L) ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (t.sector_data->>%1$L)::numeric end)',nm)
    when 'yesno' then format('(case when lower(t.sector_data->>%1$L) in (''true'',''yes'',''1'') then true when lower(t.sector_data->>%1$L) in (''false'',''no'',''0'') then false end)',nm)
    when 'date' then format('app_private.explore_safe_date(t.sector_data->>%L)',nm) when 'multi' then format('(t.sector_data->%L)',nm) else format('(t.sector_data->>%L)',nm) end;
   fields:=fields||jsonb_build_object('key','custom_'||nm,'label',coalesce(nullif(cf->>'label',''),nm),'type',typ,'expr',e,'custom',true);
  end loop;
  ds:=jsonb_set(ds,'{fields}',fields);
 elsif _key='home_visits' then
  ds:=jsonb_set(ds,'{fields}',(select coalesce(jsonb_agg(v),'[]') from jsonb_array_elements(ds->'fields') v where v->>'key'<>'health_status'));
 end if;
 return ds;
end $fn$;

create or replace function app_private.explore_execute(_org uuid,_spec jsonb) returns jsonb language plpgsql stable set search_path=public as $fn$
declare ds jsonb; hb boolean; enrol boolean:=false; source text; w text; g1 text:='null::text'; g2 text:='null::text'; x jsonb;
 m jsonb:=coalesce(_spec->'measure','{}'); mt text; meas text; people text; support text:='null::bigint'; other_support text:='null::bigint';
 i int:=0; flt jsonb; op text; e text; raw text; ty text; ref text; df date; dt date; pf date; pt date; minc int; q text; tq text;
 cells jsonb; prev jsonb:=null; total jsonb; ptotal jsonb:=null; hidden boolean; groups jsonb:=coalesce(_spec->'groups','[]'); ng int;
begin
 if jsonb_typeof(_spec) is distinct from 'object' then raise exception 'Invalid request' using errcode='22023'; end if;
 ds:=app_private.explore_dataset(_org,_spec->>'dataset'); if ds is null then raise exception 'Unknown dataset' using errcode='22023'; end if;
 hb:=ds->>'ben' is not null; minc:=least(100,greatest(5,coalesce(nullif(_spec->>'minimum_cell_size','')::int,5)));
 df:=app_private.explore_safe_date(_spec->>'date_from'); dt:=app_private.explore_safe_date(_spec->>'date_to');
 if df is not null and dt is not null and dt<df then raise exception 'The end date must be on or after the start date' using errcode='22023'; end if;
 w:=format('(%s)=$1 and (%s)',ds->>'org',ds->>'cond');
 if df is not null or dt is not null then
  if ds->>'date' is null then raise exception 'This dataset has no date to filter by' using errcode='22023'; end if;
  w:=w||format(' and ($3::date is null or (%1$s)::date >= $3) and ($4::date is null or (%1$s)::date <= $4)',ds->>'date');
 end if;
 if nullif(_spec->>'program_id','') is not null then
  if ds->>'prog' is not null then w:=w||format(' and (%s)=($2->>''program_id'')::uuid',ds->>'prog');
  elsif hb then w:=w||' and exists(select 1 from public.beneficiary_services ef where ef.beneficiary_id=b.id and ef.program_id=($2->>''program_id'')::uuid and lower(ef.status)=''active'' and app_private.row_in_scope(auth.uid(),ef.organization_id,ef.program_id,ef.project_id,''programs''))';
  else raise exception 'This dataset cannot be filtered by programme' using errcode='22023'; end if;
 end if;
 if nullif(_spec->>'project_id','') is not null then
  if ds->>'proj' is not null then w:=w||format(' and (%s)=($2->>''project_id'')::uuid',ds->>'proj');
  elsif hb then w:=w||' and exists(select 1 from public.beneficiary_services ef where ef.beneficiary_id=b.id and ef.project_id=($2->>''project_id'')::uuid and lower(ef.status)=''active'' and app_private.row_in_scope(auth.uid(),ef.organization_id,ef.program_id,ef.project_id,''programs''))';
  else raise exception 'This dataset cannot be filtered by project' using errcode='22023'; end if;
 end if;
 if nullif(_spec->>'county','') is not null then x:=app_private.explore_expr(ds,'d:county'); w:=w||format(' and lower(%s)=lower($2->>''county'')',x->>'expr'); end if;
 if jsonb_typeof(coalesce(_spec->'filters','[]'))<>'array' or jsonb_array_length(coalesce(_spec->'filters','[]'))>12 then raise exception 'Too many filters' using errcode='22023'; end if;
 for flt in select v from jsonb_array_elements(coalesce(_spec->'filters','[]')) v loop
  x:=app_private.explore_expr(ds,flt->>'field'); enrol:=enrol or (x->>'enrol')::boolean;
  op:=coalesce(flt->>'op','eq'); e:=x->>'expr'; raw:=x->>'raw'; ty:=x->>'type'; ref:=format('($2 #>> ''{filters,%s,value}'')',i);
  if op='is_set' then
   w:=w||case when ty='multi' then format(' and jsonb_typeof(%1$s)=''array'' and jsonb_array_length(%1$s)>0',raw) when ty in ('category','text','time') then format(' and nullif(btrim((%s)::text),'''') is not null',raw) else format(' and (%s) is not null',raw) end;
  elsif op='is_empty' then
   w:=w||case when ty='multi' then format(' and not coalesce(jsonb_typeof(%1$s)=''array'' and jsonb_array_length(%1$s)>0,false)',raw) when ty in ('category','text','time') then format(' and nullif(btrim((%s)::text),'''') is null',raw) else format(' and (%s) is null',raw) end;
  elsif ty in ('category','time') and op='eq' then w:=w||format(' and %s=%s',e,ref);
  elsif ty in ('category','time') and op='neq' then w:=w||format(' and %s is distinct from %s',e,ref);
  elsif ty in ('category','time') and op='in' then w:=w||format(' and %s=any(array(select jsonb_array_elements_text(coalesce($2 #> ''{filters,%s,values}'',''[]''::jsonb))))',e,i);
  elsif ty='yesno' and op='eq' then w:=w||format(' and (%s)=(lower(%s) in (''true'',''yes''))',raw,ref);
  elsif ty='number' and op in ('eq','gte','lte') then w:=w||format(' and (%s) %s (case when %3$s ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (%3$s)::numeric end)',raw,case op when 'eq' then '=' when 'gte' then '>=' else '<=' end,ref);
  elsif ty='date' and op in ('eq','gte','lte') then w:=w||format(' and (%s)::date %s app_private.explore_safe_date(%s)',raw,case op when 'eq' then '=' when 'gte' then '>=' else '<=' end,ref);
  elsif ty='text' and op='contains' then w:=w||format(' and strpos(lower((%s)::text),lower(%s))>0',raw,ref);
  elsif ty='multi' and op='eq' then w:=w||format(' and jsonb_typeof(%1$s)=''array'' and (%1$s) ? %2$s',raw,ref);
  else raise exception 'That filter is not available for this field' using errcode='22023'; end if;
  i:=i+1;
 end loop;
 if jsonb_typeof(groups)<>'array' then raise exception 'Invalid grouping' using errcode='22023'; end if;
 ng:=jsonb_array_length(groups); if ng>2 then raise exception 'Group by at most two things' using errcode='22023'; end if;
 if ng>=1 then x:=app_private.explore_expr(ds,groups->>0); if x->>'expr' is null then raise exception 'Free-text and number fields cannot be used to group results' using errcode='22023'; end if; enrol:=enrol or (x->>'enrol')::boolean; g1:=format('coalesce(%s,''Not recorded'')',x->>'expr'); end if;
 if ng=2 then x:=app_private.explore_expr(ds,groups->>1); if x->>'expr' is null then raise exception 'Free-text and number fields cannot be used to group results' using errcode='22023'; end if; enrol:=enrol or (x->>'enrol')::boolean; g2:=format('coalesce(%s,''Not recorded'')',x->>'expr'); end if;
 mt:=coalesce(m->>'type','count');
 if enrol and mt not in ('count','distinct_beneficiaries') then raise exception 'When breaking this dataset down by programme or project, only counts are available' using errcode='22023'; end if;
 if mt='count' then meas:=format('count(distinct (%s))',ds->>'id');
 elsif mt='distinct_beneficiaries' then if not hb then raise exception 'This dataset is not linked to beneficiaries' using errcode='22023'; end if; meas:=format('count(distinct (%s))',ds->>'ben');
 else
  x:=app_private.explore_expr(ds,'f:'||coalesce(m->>'field','')); raw:=x->>'raw'; ty:=x->>'type';
  if mt in ('sum','avg','median') then
   if ty<>'number' then raise exception 'Choose a number field for this measure' using errcode='22023'; end if;
   meas:=case mt when 'sum' then format('sum(%s)',raw) when 'avg' then format('round(avg(%s)::numeric,2)',raw) else format('round((percentile_cont(0.5) within group(order by (%s)))::numeric,2)',raw) end;
  elsif mt='pct_yes' then
   if ty<>'yesno' then raise exception 'Choose a yes/no field for this measure' using errcode='22023'; end if;
   meas:=format('round(100.0*count(*) filter(where (%1$s))/nullif(count(*) filter(where (%1$s) is not null),0),1)',raw);
   if hb then support:=format('count(distinct case when (%s) then (%s) end)',raw,ds->>'ben'); other_support:=format('count(distinct case when not (%s) then (%s) end)',raw,ds->>'ben'); end if;
  elsif mt='pct_category' then
   if ty='category' then
    meas:=format('round(100.0*count(*) filter(where %1$s=($2 #>> ''{measure,value}''))/nullif(count(*) filter(where %1$s is not null),0),1)',x->>'expr');
    if hb then support:=format('count(distinct case when %s=($2 #>> ''{measure,value}'') then (%s) end)',x->>'expr',ds->>'ben'); other_support:=format('count(distinct case when %s<>($2 #>> ''{measure,value}'') then (%s) end)',x->>'expr',ds->>'ben'); end if;
   elsif ty='multi' then
    meas:=format('round(100.0*count(*) filter(where jsonb_typeof(%1$s)=''array'' and (%1$s) ? ($2 #>> ''{measure,value}''))/nullif(count(*) filter(where jsonb_typeof(%1$s)=''array''),0),1)',raw);
    if hb then support:=format('count(distinct case when (%s) ? ($2 #>> ''{measure,value}'') then (%s) end)',raw,ds->>'ben'); other_support:=format('count(distinct case when jsonb_typeof(%s)=''array'' and not ((%s) ? ($2 #>> ''{measure,value}'')) then (%s) end)',raw,raw,ds->>'ben'); end if;
   else raise exception 'Choose a category field for this measure' using errcode='22023'; end if;
  else raise exception 'Unknown measure' using errcode='22023'; end if;
 end if;
 people:=case when hb then format('count(distinct (%s))',ds->>'ben') when ds->>'people'='household' then format('count(distinct (%s))',ds->>'id') else 'null::bigint' end;
 source:=app_private.explore_from(ds,enrol);
 q:=format('select coalesce(jsonb_agg(jsonb_build_object(''g1'',g1,''g2'',g2,''value'',case when sup then null else value end,''people'',case when sup then null else people end,''rows'',case when sup then null else n end,''suppressed'',sup) order by g1 nulls last,g2 nulls last),''[]''::jsonb) from (select y.*,(people is not null and ((people<$5 and n>0) or support between 1 and $5-1 or other_support between 1 and $5-1)) as sup from (select %s as g1,%s as g2,(%s)::numeric as value,%s as people,count(*) as n,(%s) as support,(%s) as other_support from %s where %s group by 1,2 order by 1,2 limit 2001) y) z',g1,g2,meas,people,support,other_support,source,w);
 tq:=format('select jsonb_build_object(''value'',(%s)::numeric,''people'',%s,''rows'',count(*)) from %s where %s',meas,people,source,w);
 execute q into cells using _org,_spec,df,dt,minc;
 execute tq into total using _org,_spec,df,dt,minc;
 select coalesce(bool_or((c->>'suppressed')::boolean),false) into hidden from jsonb_array_elements(cells)c;
 if hidden then total:=jsonb_build_object('value',null,'people',null,'rows',null,'suppressed',true); else total:=total||jsonb_build_object('suppressed',false); end if;
 if coalesce((_spec->>'compare')::boolean,false) and df is not null and dt is not null then
  pt:=df-1; pf:=pt-(dt-df);
  execute q into prev using _org,_spec,pf,pt,minc; execute tq into ptotal using _org,_spec,pf,pt,minc;
  select coalesce(bool_or((c->>'suppressed')::boolean),false) into hidden from jsonb_array_elements(prev)c;
  if hidden then ptotal:=jsonb_build_object('value',null,'people',null,'rows',null,'suppressed',true); else ptotal:=ptotal||jsonb_build_object('suppressed',false); end if;
 end if;
 return jsonb_build_object('dataset',jsonb_build_object('key',ds->>'key','label',ds->>'label','grain',ds->>'grain'),'cells',cells,'total',total,'previous_cells',prev,'previous_total',ptotal,'minimum_cell_size',minc,'people_unit',case when hb then 'beneficiary' else ds->>'people' end,'truncated',jsonb_array_length(cells)>2000,'period',jsonb_build_object('from',df,'to',dt,'previous_from',pf,'previous_to',pt),'generated_at',now());
end $fn$;
revoke all on function app_private.explore_dataset(uuid,text),app_private.explore_execute(uuid,jsonb) from public,anon;
grant execute on function app_private.explore_dataset(uuid,text),app_private.explore_execute(uuid,jsonb) to authenticated;
NOTIFY pgrst,'reload schema';