CREATE OR REPLACE FUNCTION app_private.explore_dataset(_org uuid,_key text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE ds jsonb; fid uuid; f record; fields jsonb:='[]'; typ text; e text; cf jsonb; nm text; lbl text; descr text; blocked text:='(cost|budget|amount|payment|currency|balance|income|revenue|financial|hiv|medical|diagnosis|safeguard)';
BEGIN
 IF _key IS NULL THEN RETURN NULL; END IF;
 IF _key='sponsorship_coverage' THEN RETURN jsonb_build_object('key',_key,'label','Sponsorship coverage','description','Current active sponsored people, counted once; full coverage requires a confirmed full-coverage relationship. Dates select when their active sponsorship started, not historical coverage.','grain','One row per currently sponsored beneficiary','source','core','src','(select sr.organization_id,sr.beneficiary_id as id,sr.beneficiary_id,min(sr.started_on) as started_on,case when bool_or(sr.coverage_confirmed_at is not null) then bool_or(lower(sr.coverage)=''full'' and sr.coverage_confirmed_at is not null) else null end as fully_covered from public.sponsor_relationships sr where lower(sr.status)=''active'' and sr.ended_on is null group by sr.organization_id,sr.beneficiary_id) t','cond','true','org','t.organization_id','id','t.id','date','t.started_on','ben','t.beneficiary_id','people','beneficiary','fields',jsonb_build_array(jsonb_build_object('key','fully_covered','label','Full coverage confirmed','type','yesno','expr','t.fully_covered'))); END IF;
 IF _key LIKE 'form:%' THEN
  BEGIN fid:=substr(_key,6)::uuid; EXCEPTION WHEN others THEN RETURN NULL; END;
  SELECT m.name,m.description INTO lbl,descr FROM public.me_forms m WHERE m.id=fid AND m.organization_id=_org AND m.deleted_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  FOR f IN SELECT field_key,field_label,field_type FROM public.me_form_fields WHERE form_id=fid AND organization_id=_org ORDER BY display_order LOOP
   CONTINUE WHEN (coalesce(f.field_key,'')||' '||coalesce(f.field_label,''))~*blocked;
   typ:=CASE lower(f.field_type) WHEN 'number' THEN 'number' WHEN 'decimal' THEN 'number' WHEN 'scale' THEN 'number' WHEN 'calculated' THEN 'number' WHEN 'boolean' THEN 'yesno' WHEN 'select' THEN 'category' WHEN 'multiselect' THEN 'multi' WHEN 'date' THEN 'date' WHEN 'datetime' THEN 'date' WHEN 'text' THEN 'text' WHEN 'textarea' THEN 'text' WHEN 'location' THEN 'text' ELSE NULL END;
   CONTINUE WHEN typ IS NULL OR f.field_key IS NULL;
   e:=CASE typ WHEN 'number' THEN format('(case when (t.data->>%1$L) ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (t.data->>%1$L)::numeric end)',f.field_key) WHEN 'yesno' THEN format('(case when lower(t.data->>%1$L) in (''true'',''yes'',''1'') then true when lower(t.data->>%1$L) in (''false'',''no'',''0'') then false end)',f.field_key) WHEN 'date' THEN format('app_private.explore_safe_date(t.data->>%L)',f.field_key) WHEN 'multi' THEN format('(t.data->%L)',f.field_key) ELSE format('(t.data->>%L)',f.field_key) END;
   fields:=fields||jsonb_build_object('key',f.field_key,'label',coalesce(nullif(f.field_label,''),f.field_key),'type',typ,'expr',e);
  END LOOP;
  RETURN jsonb_build_object('key',_key,'label',lbl,'description',coalesce(nullif(descr,''),'Submissions to this M&E form.'),'grain','One row per submission','source','form','src','public.me_form_submissions t','cond',format('t.form_id=%L::uuid and t.deleted_at is null',fid),'org','t.organization_id','id','t.id','date','t.submission_date','ben','t.beneficiary_ids[1]','hh','t.household_id','prog','t.program_id','proj','t.project_id','county','t.location_county','sub_county','t.location_sub_county','people','beneficiary','fields',fields);
 ELSIF _key LIKE 'survey:%' THEN
  BEGIN fid:=substr(_key,8)::uuid; EXCEPTION WHEN others THEN RETURN NULL; END;
  SELECT s.title,s.description INTO lbl,descr FROM public.surveys s WHERE s.id=fid AND s.organization_id=_org;
  IF NOT FOUND THEN RETURN NULL; END IF;
  FOR f IN SELECT id,question_text,question_type FROM public.survey_questions WHERE survey_id=fid ORDER BY sort_order LOOP
   CONTINUE WHEN coalesce(f.question_text,'')~*blocked;
   typ:=CASE lower(f.question_type) WHEN 'number' THEN 'number' WHEN 'rating' THEN 'number' WHEN 'scale' THEN 'number' WHEN 'yes_no' THEN 'yesno' WHEN 'single_choice' THEN 'category' WHEN 'multiple_choice' THEN 'multi' WHEN 'date' THEN 'date' WHEN 'text' THEN 'text' ELSE NULL END;
   CONTINUE WHEN typ IS NULL;
   e:=CASE typ WHEN 'number' THEN format('(select coalesce(sa.answer_number,case when sa.answer_text ~ ''^-?[0-9]+(\.[0-9]+)?$'' then sa.answer_text::numeric end) from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id) WHEN 'yesno' THEN format('(select case when lower(sa.answer_text) in (''true'',''yes'',''1'') then true when lower(sa.answer_text) in (''false'',''no'',''0'') then false end from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id) WHEN 'date' THEN format('(select app_private.explore_safe_date(sa.answer_text) from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id) WHEN 'multi' THEN format('(select sa.answer_json from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id) ELSE format('(select sa.answer_text from public.survey_answers sa where sa.response_id=t.id and sa.question_id=%L::uuid limit 1)',f.id) END;
   fields:=fields||jsonb_build_object('key',f.id::text,'label',f.question_text,'type',typ,'expr',e);
  END LOOP;
  RETURN jsonb_build_object('key',_key,'label',lbl,'description',coalesce(nullif(descr,''),'Responses to this survey.'),'grain','One row per response','source','survey','src','public.survey_responses t join public.surveys sv on sv.id=t.survey_id','cond',format('t.survey_id=%L::uuid',fid),'org','sv.organization_id','id','t.id','date','t.submitted_at','ben','t.beneficiary_id','prog','sv.program_id','proj','sv.project_id','people','beneficiary','fields',fields);
 END IF;
 SELECT d INTO ds FROM jsonb_array_elements(app_private.explore_registry()) d WHERE d->>'key'=_key;
 IF ds IS NULL THEN RETURN NULL; END IF;
 IF _key='beneficiaries' THEN
  fields:=ds->'fields';
  FOR cf IN SELECT x FROM public.org_beneficiary_config c,jsonb_array_elements(CASE WHEN jsonb_typeof(c.custom_fields)='array' THEN c.custom_fields ELSE '[]'::jsonb END) x WHERE c.organization_id=_org LOOP
   nm:=cf->>'name'; CONTINUE WHEN nm IS NULL OR nm='' OR (nm||' '||coalesce(cf->>'label',''))~*blocked;
   typ:=CASE lower(coalesce(cf->>'type','text')) WHEN 'number' THEN 'number' WHEN 'select' THEN 'category' WHEN 'multiselect' THEN 'multi' WHEN 'boolean' THEN 'yesno' WHEN 'checkbox' THEN 'yesno' WHEN 'date' THEN 'date' ELSE 'text' END;
   e:=CASE typ WHEN 'number' THEN format('(case when (t.sector_data->>%1$L) ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (t.sector_data->>%1$L)::numeric end)',nm) WHEN 'yesno' THEN format('(case when lower(t.sector_data->>%1$L) in (''true'',''yes'',''1'') then true when lower(t.sector_data->>%1$L) in (''false'',''no'',''0'') then false end)',nm) WHEN 'date' THEN format('app_private.explore_safe_date(t.sector_data->>%L)',nm) WHEN 'multi' THEN format('(t.sector_data->%L)',nm) ELSE format('(t.sector_data->>%L)',nm) END;
   fields:=fields||jsonb_build_object('key','custom_'||nm,'label',coalesce(nullif(cf->>'label',''),nm),'type',typ,'expr',e,'custom',true);
  END LOOP;
  ds:=jsonb_set(ds,'{fields}',fields);
 ELSIF _key='home_visits' THEN ds:=jsonb_set(ds,'{fields}',(SELECT coalesce(jsonb_agg(v),'[]') FROM jsonb_array_elements(ds->'fields') v WHERE v->>'key'<>'health_status'));
 END IF;
 RETURN ds;
END $$;
CREATE OR REPLACE FUNCTION app_private.explore_dataset_keys(_org uuid) RETURNS text[] LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT array(SELECT d->>'key' FROM jsonb_array_elements(app_private.explore_registry()) WITH ORDINALITY AS r(d,n) ORDER BY n)||ARRAY['sponsorship_coverage']||array(SELECT 'form:'||m.id FROM public.me_forms m WHERE m.organization_id=_org AND m.deleted_at IS NULL AND m.retired_at IS NULL ORDER BY m.name)||array(SELECT 'survey:'||s.id FROM public.surveys s WHERE s.organization_id=_org ORDER BY s.title)
$$;
INSERT INTO public.indicator_templates(name,code,description,category,unit,formula_type,formula_config,aggregation_period,decimal_places,trend_direction,icon,default_target,is_active) VALUES('Confirmed full sponsorship coverage','CAL-005','Current active sponsored people with confirmed full coverage, among those with a recorded coverage decision. Not historical coverage; missing confirmations are excluded and flagged.','beneficiaries','percentage','percentage','{"explore_definition":{"view":{"dataset":"sponsorship_coverage","measure":{"type":"pct_yes","field":"fully_covered"},"groups":[],"filters":[]},"denominator":null,"ratio_scale":"percentage","period":"quarterly","terms":[],"on_track":80,"at_risk":50}}','quarterly',1,'up_is_good','Users',100,true);
REVOKE ALL ON FUNCTION app_private.explore_dataset(uuid,text),app_private.explore_dataset_keys(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.explore_dataset(uuid,text),app_private.explore_dataset_keys(uuid) TO authenticated;
NOTIFY pgrst,'reload schema';