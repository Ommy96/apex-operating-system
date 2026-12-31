CREATE OR REPLACE FUNCTION app_private.calculate_indicator_view(_indicator uuid,_start date,_end date) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public SET statement_timeout='15s' AS $$
DECLARE i public.indicators; cfg jsonb; spec jsonb; res jsonb; den jsonb; num jsonb; ns jsonb; ds jsonb; cells jsonb; c jsonb; dc jsonb; nc jsonb; outcells jsonb:='[]'; v numeric; n numeric; d numeric; sup boolean; target numeric; ach numeric; status text; flags jsonb:='[]'; previous numeric; avgval numeric; sd numeric; profile jsonb; field text; ratio boolean; pct boolean; groups jsonb;
BEGIN
 SELECT * INTO i FROM public.indicators WHERE id=_indicator AND deleted_at IS NULL;
 IF auth.uid() IS NULL OR i.id IS NULL OR NOT public.results_indicator_access(i.id) OR NOT public.user_belongs_to_org(auth.uid(),i.organization_id) THEN RAISE EXCEPTION 'Indicator access denied'; END IF;
 IF _start IS NULL OR _end IS NULL OR _end<_start THEN RAISE EXCEPTION 'Invalid reporting period'; END IF;
 cfg:=i.formula_config->'explore_definition'; spec:=cfg->'view';
 IF spec IS NULL THEN RAISE EXCEPTION 'No Explore definition configured'; END IF;
 IF spec->>'dataset'='indicator_values' THEN RAISE EXCEPTION 'Indicators cannot recursively read indicator results'; END IF;
 IF lower(coalesce(i.level,'')) IN ('outcome','impact','goal') AND spec->>'dataset' IN ('beneficiaries','enrolments','attendance','activities','distributions','tasks') THEN RAISE EXCEPTION 'Reach and activities are not evidence of outcomes'; END IF;
 groups:=coalesce(spec->'groups','[]');
 IF coalesce(cardinality(i.program_ids),0)>1 THEN RAISE EXCEPTION 'Select a single programme for an automated indicator'; END IF;
 IF coalesce(cardinality(i.program_ids),0)=1 THEN spec:=spec||jsonb_build_object('program_id',i.program_ids[1]); END IF;
 spec:=spec||jsonb_build_object('date_from',_start,'date_to',_end,'compare',false,'minimum_cell_size',5);
 res:=public.explore_run(i.organization_id,spec);
 IF (res->>'truncated')::boolean THEN RAISE EXCEPTION 'Too many disaggregated groups; narrow the definition'; END IF;
 ratio:=cfg->'denominator' IS NOT NULL AND cfg->'denominator'<>'null'::jsonb;
 pct:=spec#>>'{measure,type}' IN ('pct_yes','pct_category');
 IF ratio THEN
  IF spec#>>'{measure,type}' NOT IN ('count','distinct_beneficiaries') OR cfg#>>'{denominator,measure,type}' NOT IN ('count','distinct_beneficiaries') THEN RAISE EXCEPTION 'Ratio views must count records or distinct people'; END IF;
  IF cfg#>>'{denominator,dataset}'='indicator_values' THEN RAISE EXCEPTION 'Indicators cannot recursively read indicator results'; END IF;
  ds:=cfg->'denominator'||jsonb_build_object('groups',groups,'date_from',_start,'date_to',_end,'compare',false,'minimum_cell_size',5);
  IF coalesce(cardinality(i.program_ids),0)=1 THEN ds:=ds||jsonb_build_object('program_id',i.program_ids[1]); END IF;
  den:=public.explore_run(i.organization_id,ds);
  IF (den->>'truncated')::boolean THEN RAISE EXCEPTION 'Too many denominator groups'; END IF;
 ELSIF pct THEN
  field:=spec#>>'{measure,field}';
  ns:=spec||jsonb_build_object('measure',jsonb_build_object('type','count'),'filters',coalesce(spec->'filters','[]')||jsonb_build_array(jsonb_build_object('field','f:'||field,'op','eq','value',CASE WHEN spec#>>'{measure,type}'='pct_yes' THEN 'Yes' ELSE spec#>>'{measure,value}' END)));
  ds:=spec||jsonb_build_object('measure',jsonb_build_object('type','count'),'filters',coalesce(spec->'filters','[]')||jsonb_build_array(jsonb_build_object('field','f:'||field,'op','is_set')));
  num:=public.explore_run(i.organization_id,ns); den:=public.explore_run(i.organization_id,ds);
 END IF;
 cells:=jsonb_build_array((res->'total')||jsonb_build_object('g1',null,'g2',null,'is_total',true))||coalesce(res->'cells','[]');
 FOR c IN SELECT x FROM jsonb_array_elements(cells) x LOOP
  IF NOT coalesce((c->>'is_total')::boolean,false) AND jsonb_array_length(groups)=0 THEN CONTINUE; END IF;
  sup:=coalesce((c->>'suppressed')::boolean,false); v:=(c->>'value')::numeric; n:=v; d:=1;
  IF ratio OR pct THEN
   IF coalesce((c->>'is_total')::boolean,false) THEN dc:=den->'total'; nc:=num->'total';
   ELSE SELECT x INTO dc FROM jsonb_array_elements(den->'cells') x WHERE x->'g1' IS NOT DISTINCT FROM c->'g1' AND x->'g2' IS NOT DISTINCT FROM c->'g2';
    IF pct THEN SELECT x INTO nc FROM jsonb_array_elements(num->'cells') x WHERE x->'g1' IS NOT DISTINCT FROM c->'g1' AND x->'g2' IS NOT DISTINCT FROM c->'g2'; END IF;
   END IF;
   IF pct THEN n:=coalesce((nc->>'value')::numeric,CASE WHEN nc IS NULL AND NOT sup THEN 0 END); END IF;
   d:=(dc->>'value')::numeric;
   sup:=sup OR dc IS NULL OR coalesce((dc->>'suppressed')::boolean,false) OR (pct AND coalesce((nc->>'suppressed')::boolean,false)) OR n IS NULL OR d IS NULL OR n BETWEEN 1 AND 4 OR d BETWEEN 1 AND 4 OR ((pct OR cfg->>'ratio_scale'='percentage') AND (n>d OR d-n BETWEEN 1 AND 4));
   IF ratio THEN v:=CASE WHEN NOT sup AND d>0 THEN n/d*CASE WHEN cfg->>'ratio_scale'='percentage' THEN 100 ELSE 1 END END; END IF;
  END IF;
  IF sup THEN v:=NULL; n:=NULL; d:=NULL; END IF;
  outcells:=outcells||jsonb_build_array(jsonb_build_object('g1',c->'g1','g2',c->'g2','is_total',coalesce((c->>'is_total')::boolean,false),'value',v,'numerator',n,'denominator',d,'suppressed',sup,'people',CASE WHEN sup THEN NULL ELSE c->'people' END));
 END LOOP;
 -- Secondary suppression: never retain a total when any final ratio/percentage cell is unsafe.
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(outcells) x WHERE NOT (x->>'is_total')::boolean AND (x->>'suppressed')::boolean) THEN outcells:=jsonb_set(outcells,'{0}',(outcells->0)||jsonb_build_object('value',null,'numerator',null,'denominator',null,'people',null,'suppressed',true)); END IF;
 c:=outcells->0; v:=(c->>'value')::numeric; n:=(c->>'numerator')::numeric; d:=(c->>'denominator')::numeric;
 SELECT t.target_value INTO target FROM public.indicator_targets t WHERE t.indicator_id=i.id AND t.period_year=extract(year FROM _start) AND ((t.period_type='monthly' AND t.period_value=extract(month FROM _start) AND _start=date_trunc('month',_start)::date AND _end=(_start+interval '1 month'-interval '1 day')::date) OR (t.period_type='quarterly' AND t.period_value=extract(quarter FROM _start) AND _start=date_trunc('quarter',_start)::date AND _end=(_start+interval '3 months'-interval '1 day')::date) OR (t.period_type='yearly' AND _start=date_trunc('year',_start)::date AND _end=(_start+interval '1 year'-interval '1 day')::date)) ORDER BY t.created_at DESC LIMIT 1;
 target:=coalesce(target,i.target_value); ach:=public.results_achievement(v,target,i.trend_direction,d);
 status:=CASE WHEN ach IS NULL THEN 'no_data' WHEN ach>=coalesce((cfg->>'on_track')::numeric,80) THEN 'on_track' WHEN ach>=coalesce((cfg->>'at_risk')::numeric,50) THEN 'at_risk' ELSE 'off_track' END;
 SELECT actual_value INTO previous FROM public.indicator_values WHERE indicator_id=i.id AND period_end<_start AND dimension_key IS NULL AND disaggregation_category_id IS NULL AND computed ORDER BY period_end DESC,computed_at DESC LIMIT 1;
 SELECT avg(actual_value),stddev_samp(actual_value) INTO avgval,sd FROM public.indicator_values WHERE indicator_id=i.id AND computed AND dimension_key IS NULL AND disaggregation_category_id IS NULL AND period_end<_start;
 IF sd>0 AND abs(v-avgval)>3*sd THEN flags:=flags||'"More than 3 standard deviations from prior computed periods"'::jsonb; END IF;
 IF (pct OR (ratio AND cfg->>'ratio_scale'='percentage')) AND (v<0 OR v>100) THEN flags:=flags||'"Percentage is outside 0–100"'::jsonb; END IF;
 IF (c->>'suppressed')::boolean THEN flags:=flags||'"Small-cell privacy protection; value withheld"'::jsonb; END IF;
 field:=spec#>>'{measure,field}';
 IF field IS NOT NULL THEN profile:=public.explore_dataset_profile(i.organization_id,spec->>'dataset'); IF (profile#>>ARRAY['filled',field])::numeric < (profile->>'rows')::numeric THEN flags:=flags||'"Source field is incomplete (all-time scoped profile)"'::jsonb; END IF; END IF;
 RETURN jsonb_build_object('id',i.id,'name',i.name,'definition',i.description,'objective_id',i.logframe_entry_id,'baseline',i.baseline_value,'target',target,'current',v,'numerator',n,'denominator',d,'percent',ach,'status',status,'previous',previous,'trend',CASE WHEN v IS NULL OR previous IS NULL THEN NULL WHEN v>previous THEN 'up' WHEN v<previous THEN 'down' ELSE 'flat' END,'direction',i.trend_direction,'level',i.level,'unit',i.unit,'formula',i.formula_config,'calculation_method',i.calculation_method,'period_start',_start,'period_end',_end,'limitations',coalesce(nullif(i.limitations,''),'No limitations documented; interpret cautiously.'),'donor_shareable',i.donor_shareable,'definition_version',i.version,'program_ids',i.program_ids,'computed',true,'disaggregations',outcells,'groups',groups,'quality',jsonb_build_object('flags',flags,'profile',profile,'late_submissions','Not assessed','duplicates','Not assessed'),'generated_at',now());
END $$;
CREATE OR REPLACE FUNCTION app_private.guard_calculated_value() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE i public.indicators;
BEGIN
 IF TG_OP IN ('UPDATE','DELETE') AND OLD.computed THEN
  IF EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=OLD.indicator_id AND period_start=OLD.period_start AND period_end=OLD.period_end) THEN RAISE EXCEPTION 'Approved period is locked; create an approved amendment with a reason'; END IF;
  IF TG_OP='DELETE' OR NEW.indicator_id IS DISTINCT FROM OLD.indicator_id OR NOT NEW.computed THEN RAISE EXCEPTION 'Computed measurements cannot be deleted, moved or converted to manual values'; END IF;
 END IF;
 SELECT * INTO i FROM public.indicators WHERE id=CASE WHEN TG_OP='DELETE' THEN OLD.indicator_id ELSE NEW.indicator_id END;
 IF i.formula_config->'explore_definition' IS NOT NULL THEN
  IF TG_OP<>'DELETE' AND EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=i.id AND period_start=NEW.period_start AND period_end=NEW.period_end) THEN RAISE EXCEPTION 'Approved period is locked; create an approved amendment with a reason'; END IF;
  IF TG_OP='DELETE' OR NOT NEW.computed OR current_setting('app.indicator_compute',true) IS DISTINCT FROM i.id::text THEN RAISE EXCEPTION 'This indicator uses source data; compute the period instead of manual entry'; END IF;
 ELSIF TG_OP<>'DELETE' AND NEW.computed THEN RAISE EXCEPTION 'No computed source configured'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.guard_results_snapshot() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE i public.indicators; prev public.indicator_reporting_snapshots; calculated jsonb;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Approved periods are immutable; create an amendment'; END IF;
 SELECT * INTO i FROM public.indicators WHERE id=NEW.indicator_id FOR UPDATE;
 IF NOT public.results_indicator_access(i.id) OR NOT public.donor_review_allowed(i.organization_id) THEN RAISE EXCEPTION 'Report approval permission required'; END IF;
 IF i.formula_config->'explore_definition' IS NOT NULL AND NOT (public.user_belongs_to_org(auth.uid(),i.organization_id) AND app_private.user_has_org_reach(auth.uid(),i.organization_id,'indicators')) THEN RAISE EXCEPTION 'Organisation-wide report approval required'; END IF;
 IF nullif(trim(i.description),'') IS NULL OR nullif(trim(i.calculation_method),'') IS NULL THEN RAISE EXCEPTION 'Definition and calculation method are required'; END IF;
 SELECT * INTO prev FROM public.indicator_reporting_snapshots WHERE indicator_id=i.id AND period_start=NEW.period_start AND period_end=NEW.period_end ORDER BY version DESC LIMIT 1;
 IF prev.id IS NOT NULL AND (NEW.amends_id IS DISTINCT FROM prev.id OR nullif(trim(NEW.amendment_reason),'') IS NULL) THEN RAISE EXCEPTION 'Correction must amend the latest approved version with a reason'; END IF;
 IF prev.id IS NULL AND NEW.amends_id IS NOT NULL THEN RAISE EXCEPTION 'No prior period to amend'; END IF;
 calculated:=public.compute_results_indicator(i.id,NEW.period_start,NEW.period_end);
 calculated:=calculated||jsonb_build_object('percent',public.results_achievement((calculated->>'current')::numeric,(calculated->>'target')::numeric,i.trend_direction,(calculated->>'denominator')::numeric));
 NEW.organization_id:=i.organization_id; NEW.approved_by:=auth.uid(); NEW.approved_at:=now(); NEW.created_at:=now(); NEW.updated_at:=now(); NEW.updated_by:=auth.uid(); NEW.version:=coalesce(prev.version,0)+1; NEW.snapshot:=calculated; NEW.deleted_at:=NULL;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.calculate_indicator_view(uuid,date,date),app_private.guard_calculated_value(),public.guard_results_snapshot() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.calculate_indicator_view(uuid,date,date) TO authenticated;
NOTIFY pgrst,'reload schema';