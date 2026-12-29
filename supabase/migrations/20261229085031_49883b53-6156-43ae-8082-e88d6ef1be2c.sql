ALTER TABLE public.indicator_values ADD COLUMN computed boolean NOT NULL DEFAULT false, ADD COLUMN computation jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX indicator_values_computed_period_idx ON public.indicator_values(indicator_id,period_start,period_end) WHERE computed;
CREATE OR REPLACE FUNCTION app_private.calculated_indicator_allowed(_org uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND public.user_belongs_to_org(auth.uid(),_org) AND NOT app_private.user_is_donor_for_org(auth.uid(),_org) AND app_private.user_has_org_reach(auth.uid(),_org,'indicators') AND (public.has_role(auth.uid(),'admin') OR public.get_org_member_role(auth.uid(),_org) IN ('owner','admin','org_admin') OR public.user_has_permission(auth.uid(),_org,'programs','manage','indicators')) $$;
CREATE OR REPLACE FUNCTION app_private.calculate_indicator_view(_indicator uuid,_start date,_end date) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public SET statement_timeout='10s' AS $$
DECLARE i public.indicators; cfg jsonb; spec jsonb; res jsonb; den jsonb; cells jsonb; c jsonb; dc jsonb; outcells jsonb:='[]'; v numeric; n numeric; d numeric; sup boolean; target numeric; ach numeric; status text; flags jsonb:='[]'; previous numeric; avgval numeric; sd numeric; profile jsonb; field text; ratio boolean; groups jsonb;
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
 IF ratio THEN
  IF spec#>>'{measure,type}' NOT IN ('count','distinct_beneficiaries') OR cfg#>>'{denominator,measure,type}' NOT IN ('count','distinct_beneficiaries') THEN RAISE EXCEPTION 'Ratio views must count records or distinct people'; END IF;
  IF cfg#>>'{denominator,dataset}'='indicator_values' THEN RAISE EXCEPTION 'Indicators cannot recursively read indicator results'; END IF;
  den:=cfg->'denominator'||jsonb_build_object('groups',groups,'date_from',_start,'date_to',_end,'compare',false,'minimum_cell_size',5);
  IF coalesce(cardinality(i.program_ids),0)=1 THEN den:=den||jsonb_build_object('program_id',i.program_ids[1]); END IF;
  den:=public.explore_run(i.organization_id,den);
  IF (den->>'truncated')::boolean THEN RAISE EXCEPTION 'Too many denominator groups'; END IF;
 END IF;
 cells:=jsonb_build_array((res->'total')||jsonb_build_object('g1',null,'g2',null,'is_total',true))||coalesce(res->'cells','[]');
 FOR c IN SELECT x FROM jsonb_array_elements(cells) x LOOP
  IF NOT coalesce((c->>'is_total')::boolean,false) AND jsonb_array_length(groups)=0 THEN CONTINUE; END IF;
  sup:=coalesce((c->>'suppressed')::boolean,false); v:=(c->>'value')::numeric; n:=NULL; d:=1;
  IF ratio THEN
   IF coalesce((c->>'is_total')::boolean,false) THEN dc:=den->'total'; ELSE SELECT x INTO dc FROM jsonb_array_elements(den->'cells') x WHERE x->'g1' IS NOT DISTINCT FROM c->'g1' AND x->'g2' IS NOT DISTINCT FROM c->'g2'; END IF;
   n:=v; d:=(dc->>'value')::numeric;
   sup:=sup OR dc IS NULL OR coalesce((dc->>'suppressed')::boolean,false) OR n IS NULL OR d IS NULL OR n<5 OR d<5 OR (cfg->>'ratio_scale'='percentage' AND (n>d OR d-n BETWEEN 1 AND 4));
   v:=CASE WHEN NOT sup AND d>0 THEN n/d*CASE WHEN cfg->>'ratio_scale'='percentage' THEN 100 ELSE 1 END END;
  ELSIF spec#>>'{measure,type}' IN ('pct_yes','pct_category') THEN
   -- Explore protects numerator and complement by distinct people. Do not invent record counts from a rounded percentage.
   n:=NULL; d:=NULL;
  ELSE n:=v; END IF;
  IF sup THEN v:=NULL; n:=NULL; d:=NULL; END IF;
  outcells:=outcells||jsonb_build_array(jsonb_build_object('g1',c->'g1','g2',c->'g2','is_total',coalesce((c->>'is_total')::boolean,false),'value',v,'numerator',n,'denominator',d,'suppressed',sup,'people',CASE WHEN sup THEN NULL ELSE c->'people' END));
 END LOOP;
 c:=outcells->0; v:=(c->>'value')::numeric; n:=(c->>'numerator')::numeric; d:=(c->>'denominator')::numeric;
 SELECT t.target_value INTO target FROM public.indicator_targets t WHERE t.indicator_id=i.id AND t.period_year=extract(year FROM _start) AND ((t.period_type='monthly' AND t.period_value=extract(month FROM _start) AND _start=date_trunc('month',_start)::date AND _end=(_start+interval '1 month'-interval '1 day')::date) OR (t.period_type='quarterly' AND t.period_value=extract(quarter FROM _start) AND _start=date_trunc('quarter',_start)::date AND _end=(_start+interval '3 months'-interval '1 day')::date) OR (t.period_type='yearly' AND _start=date_trunc('year',_start)::date AND _end=(_start+interval '1 year'-interval '1 day')::date)) ORDER BY t.created_at DESC LIMIT 1;
 target:=coalesce(target,i.target_value); ach:=public.results_achievement(v,target,i.trend_direction,CASE WHEN d IS NULL AND v IS NOT NULL THEN 1 ELSE d END);
 status:=CASE WHEN ach IS NULL THEN 'no_data' WHEN ach>=coalesce((cfg->>'on_track')::numeric,80) THEN 'on_track' WHEN ach>=coalesce((cfg->>'at_risk')::numeric,50) THEN 'at_risk' ELSE 'off_track' END;
 SELECT actual_value INTO previous FROM public.indicator_values WHERE indicator_id=i.id AND period_end<_start AND dimension_key IS NULL AND disaggregation_category_id IS NULL AND computed ORDER BY period_end DESC,computed_at DESC LIMIT 1;
 SELECT avg(actual_value),stddev_samp(actual_value) INTO avgval,sd FROM public.indicator_values WHERE indicator_id=i.id AND computed AND dimension_key IS NULL AND disaggregation_category_id IS NULL AND period_end<_start;
 IF sd>0 AND abs(v-avgval)>3*sd THEN flags:=flags||'"More than 3 standard deviations from prior computed periods"'::jsonb; END IF;
 IF cfg->>'ratio_scale'='percentage' AND (v<0 OR v>100) THEN flags:=flags||'"Percentage is outside 0–100"'::jsonb; END IF;
 IF (c->>'suppressed')::boolean THEN flags:=flags||'"Small-cell privacy protection; value withheld"'::jsonb; END IF;
 field:=spec#>>'{measure,field}';
 IF field IS NOT NULL THEN
  profile:=public.explore_dataset_profile(i.organization_id,spec->>'dataset');
  IF (profile#>>ARRAY['filled',field])::numeric < (profile->>'rows')::numeric THEN flags:=flags||'"Source field is incomplete (all-time scoped profile)"'::jsonb; END IF;
 END IF;
 RETURN jsonb_build_object('id',i.id,'name',i.name,'definition',i.description,'objective_id',i.logframe_entry_id,'baseline',i.baseline_value,'target',target,'current',v,'numerator',n,'denominator',d,'percent',ach,'status',status,'previous',previous,'trend',CASE WHEN v IS NULL OR previous IS NULL THEN NULL WHEN v>previous THEN 'up' WHEN v<previous THEN 'down' ELSE 'flat' END,'direction',i.trend_direction,'level',i.level,'unit',i.unit,'formula',i.formula_config,'calculation_method',i.calculation_method,'period_start',_start,'period_end',_end,'limitations',coalesce(nullif(i.limitations,''),'No limitations documented; interpret cautiously.'),'donor_shareable',i.donor_shareable,'definition_version',i.version,'program_ids',i.program_ids,'computed',true,'disaggregations',outcells,'groups',groups,'quality',jsonb_build_object('flags',flags,'profile',profile,'late_submissions','Not assessed','duplicates','Not assessed'),'generated_at',now());
END $$;
CREATE OR REPLACE FUNCTION app_private.save_indicator_definition(_indicator uuid,_definition jsonb,_reason text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i public.indicators; sample jsonb;
BEGIN
 SELECT * INTO i FROM public.indicators WHERE id=_indicator AND deleted_at IS NULL FOR UPDATE;
 IF i.id IS NULL OR NOT public.results_indicator_access(i.id) OR NOT app_private.calculated_indicator_allowed(i.organization_id) THEN RAISE EXCEPTION 'Organisation-wide indicator management permission required'; END IF;
 IF jsonb_typeof(_definition) IS DISTINCT FROM 'object' OR _definition->'view' IS NULL OR (_definition->>'period') NOT IN ('monthly','quarterly','yearly','termly') THEN RAISE EXCEPTION 'Choose a view and reporting period'; END IF;
 IF coalesce((_definition->>'on_track')::numeric,80)<=coalesce((_definition->>'at_risk')::numeric,50) OR coalesce((_definition->>'at_risk')::numeric,50)<0 THEN RAISE EXCEPTION 'On-track threshold must exceed the non-negative at-risk threshold'; END IF;
 IF EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=i.id) AND nullif(btrim(_reason),'') IS NULL THEN RAISE EXCEPTION 'A reason is required to change an approved indicator definition'; END IF;
 INSERT INTO public.indicator_versions(organization_id,indicator_id,version,name,definition,snapshot,changed_by,change_reason,effective_from,effective_to) VALUES(i.organization_id,i.id,i.version,i.name,i.description,to_jsonb(i),auth.uid(),coalesce(nullif(btrim(_reason),''),'Configured Explore calculation'),i.updated_at,now());
 UPDATE public.indicators SET formula_config=jsonb_build_object('explore_definition',_definition||jsonb_build_object('computation_user_id',auth.uid())),version=coalesce(version,1)+1,updated_at=now(),updated_by=auth.uid(),calculation_method='Calculated from protected Explore views; approved periods are immutable.',aggregation_period=CASE WHEN _definition->>'period'='termly' THEN aggregation_period ELSE _definition->>'period' END WHERE id=i.id;
 sample:=app_private.calculate_indicator_view(i.id,date_trunc('month',current_date)::date,current_date);
 RETURN i.id;
END $$;
CREATE OR REPLACE FUNCTION public.save_indicator_definition(_indicator uuid,_definition jsonb,_reason text DEFAULT NULL) RETURNS uuid LANGUAGE sql SET search_path=public AS $$ SELECT app_private.save_indicator_definition(_indicator,_definition,_reason) $$;
CREATE OR REPLACE FUNCTION app_private.guard_calculated_value() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE i public.indicators; s date; e date;
BEGIN
 SELECT * INTO i FROM public.indicators WHERE id=coalesce(NEW.indicator_id,OLD.indicator_id);
 IF i.formula_config->'explore_definition' IS NOT NULL THEN
  s:=CASE WHEN TG_OP='DELETE' THEN OLD.period_start ELSE NEW.period_start END; e:=CASE WHEN TG_OP='DELETE' THEN OLD.period_end ELSE NEW.period_end END;
  IF EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=i.id AND period_start=s AND period_end=e) OR (TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=OLD.indicator_id AND period_start=OLD.period_start AND period_end=OLD.period_end)) THEN RAISE EXCEPTION 'Approved period is locked; create an approved amendment with a reason'; END IF;
  IF TG_OP='DELETE' OR NOT NEW.computed OR current_setting('app.indicator_compute',true) IS DISTINCT FROM i.id::text THEN RAISE EXCEPTION 'This indicator uses source data; compute the period instead of manual entry'; END IF;
 ELSIF TG_OP<>'DELETE' AND NEW.computed THEN RAISE EXCEPTION 'No computed source configured'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER guard_calculated_value BEFORE INSERT OR UPDATE OR DELETE ON public.indicator_values FOR EACH ROW EXECUTE FUNCTION app_private.guard_calculated_value();
CREATE OR REPLACE FUNCTION app_private.record_calculated_period(_indicator uuid,_start date,_end date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public SET statement_timeout='15s' AS $$
DECLARE i public.indicators; result jsonb; c jsonb; k text; val text; foundid uuid;
BEGIN
 SELECT * INTO i FROM public.indicators WHERE id=_indicator AND deleted_at IS NULL FOR UPDATE;
 IF i.id IS NULL OR NOT public.results_indicator_access(i.id) OR NOT app_private.calculated_indicator_allowed(i.organization_id) THEN RAISE EXCEPTION 'Organisation-wide indicator management permission required'; END IF;
 IF EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=i.id AND period_start=_start AND period_end=_end) THEN RAISE EXCEPTION 'Approved period is locked; approve an amendment to record source changes'; END IF;
 result:=app_private.calculate_indicator_view(i.id,_start,_end);
 PERFORM set_config('app.indicator_compute',i.id::text,true);
 FOR c IN SELECT x FROM jsonb_array_elements(result->'disaggregations') x LOOP
  k:=CASE WHEN (c->>'is_total')::boolean THEN NULL ELSE (result->'groups')::text END;
  val:=CASE WHEN k IS NULL THEN NULL ELSE jsonb_build_array(c->'g1',c->'g2')::text END;
  SELECT id INTO foundid FROM public.indicator_values WHERE indicator_id=i.id AND period_start=_start AND period_end=_end AND dimension_key IS NOT DISTINCT FROM k AND dimension_value IS NOT DISTINCT FROM val AND computed ORDER BY computed_at DESC LIMIT 1;
  IF foundid IS NULL THEN INSERT INTO public.indicator_values(indicator_id,period_start,period_end,actual_value,numerator,denominator,dimension_key,dimension_value,computed,is_manual_override,computed_at,created_by,computation) VALUES(i.id,_start,_end,(c->>'value')::numeric,(c->>'numerator')::numeric,(c->>'denominator')::numeric,k,val,true,false,now(),auth.uid(),jsonb_build_object('cell',c,'quality',result->'quality','definition_version',i.version));
  ELSE UPDATE public.indicator_values SET actual_value=(c->>'value')::numeric,numerator=(c->>'numerator')::numeric,denominator=(c->>'denominator')::numeric,computation=jsonb_build_object('cell',c,'quality',result->'quality','definition_version',i.version),computed_at=now(),updated_at=now() WHERE id=foundid; END IF;
 END LOOP;
 PERFORM set_config('app.indicator_compute','',true);
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.record_calculated_period(_indicator uuid,_start date,_end date) RETURNS jsonb LANGUAGE sql SET search_path=public AS $$ SELECT app_private.record_calculated_period(_indicator,_start,_end) $$;
REVOKE ALL ON FUNCTION app_private.calculated_indicator_allowed(uuid),app_private.calculate_indicator_view(uuid,date,date),app_private.save_indicator_definition(uuid,jsonb,text),public.save_indicator_definition(uuid,jsonb,text),app_private.record_calculated_period(uuid,date,date),public.record_calculated_period(uuid,date,date),app_private.guard_calculated_value() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.calculated_indicator_allowed(uuid),app_private.calculate_indicator_view(uuid,date,date),app_private.save_indicator_definition(uuid,jsonb,text),public.save_indicator_definition(uuid,jsonb,text),app_private.record_calculated_period(uuid,date,date),public.record_calculated_period(uuid,date,date) TO authenticated;
NOTIFY pgrst,'reload schema';