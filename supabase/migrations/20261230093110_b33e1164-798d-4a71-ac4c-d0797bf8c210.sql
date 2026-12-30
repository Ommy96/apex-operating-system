CREATE OR REPLACE FUNCTION app_private.run_scheduled_indicator_computations() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i record; p record; uid uuid; done int:=0; failed int:=0; errs jsonb:='[]'; per text;
BEGIN
 FOR i IN SELECT id,formula_config->'explore_definition' AS d FROM public.indicators WHERE deleted_at IS NULL AND coalesce(is_active,true) AND formula_config ? 'explore_definition' LOOP
  BEGIN uid:=(i.d->>'computation_user_id')::uuid; EXCEPTION WHEN others THEN uid:=NULL; END;
  IF uid IS NULL THEN CONTINUE; END IF;
  PERFORM set_config('request.jwt.claim.sub',uid::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
  per:=i.d->>'period';
  FOR p IN
   SELECT s,e FROM (
    SELECT date_trunc('month',current_date)::date s,(date_trunc('month',current_date)+interval '1 month'-interval '1 day')::date e WHERE per='monthly'
    UNION ALL SELECT (date_trunc('month',current_date)-interval '1 month')::date,(date_trunc('month',current_date)-interval '1 day')::date WHERE per='monthly'
    UNION ALL SELECT date_trunc('quarter',current_date)::date,(date_trunc('quarter',current_date)+interval '3 months'-interval '1 day')::date WHERE per='quarterly'
    UNION ALL SELECT (date_trunc('quarter',current_date)-interval '3 months')::date,(date_trunc('quarter',current_date)-interval '1 day')::date WHERE per='quarterly'
    UNION ALL SELECT date_trunc('year',current_date)::date,(date_trunc('year',current_date)+interval '1 year'-interval '1 day')::date WHERE per='yearly'
    UNION ALL SELECT (date_trunc('year',current_date)-interval '1 year')::date,(date_trunc('year',current_date)-interval '1 day')::date WHERE per='yearly'
    UNION ALL SELECT app_private.explore_safe_date(t->>'start'),app_private.explore_safe_date(t->>'end') FROM jsonb_array_elements(CASE WHEN jsonb_typeof(i.d->'terms')='array' THEN i.d->'terms' ELSE '[]'::jsonb END) t WHERE per='termly'
   ) x WHERE s IS NOT NULL AND e IS NOT NULL AND e>=s AND s<=current_date AND e>=current_date-35
  LOOP
   IF EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots r WHERE r.indicator_id=i.id AND r.period_start=p.s AND r.period_end=p.e) THEN CONTINUE; END IF;
   BEGIN PERFORM app_private.record_calculated_period(i.id,p.s,p.e); done:=done+1;
   EXCEPTION WHEN others THEN failed:=failed+1; errs:=errs||jsonb_build_array(jsonb_build_object('indicator',i.id,'period_start',p.s,'error',SQLERRM)); END;
  END LOOP;
 END LOOP;
 PERFORM set_config('request.jwt.claim.sub','',true); PERFORM set_config('request.jwt.claims','',true);
 IF failed>0 THEN RAISE WARNING 'Indicator refresh: % failed: %',failed,errs; END IF;
 RETURN jsonb_build_object('computed',done,'failed',failed,'errors',errs);
END $$;
REVOKE ALL ON FUNCTION app_private.run_scheduled_indicator_computations() FROM PUBLIC,anon,authenticated;
INSERT INTO public.indicator_templates(name,code,description,category,unit,formula_type,formula_config,aggregation_period,decimal_places,trend_direction,icon,default_target,is_active) VALUES
('Activity attendance rate','CAL-001','Share of attendance records marked as attended, by sex. Counts attendance records, not distinct people.','programs','percentage','percentage','{"explore_definition":{"view":{"dataset":"attendance","measure":{"type":"pct_yes","field":"attended"},"groups":["d:sex"],"filters":[]},"denominator":null,"ratio_scale":"percentage","period":"termly","terms":[],"on_track":80,"at_risk":50}}','quarterly',1,'up_is_good','Users',80,true),
('Needs met','CAL-002','Share of recorded beneficiary needs with status met.','beneficiaries','percentage','percentage','{"explore_definition":{"view":{"dataset":"needs","measure":{"type":"pct_category","field":"status","value":"met"},"groups":[],"filters":[]},"denominator":null,"ratio_scale":"percentage","period":"quarterly","terms":[],"on_track":80,"at_risk":50}}','quarterly',1,'up_is_good','Target',80,true),
('Distribution delivery rate','CAL-003','Share of planned distribution items recorded as delivered (quantities only).','programs','percentage','percentage','{"explore_definition":{"view":{"dataset":"distributions","measure":{"type":"pct_category","field":"status","value":"delivered"},"groups":[],"filters":[]},"denominator":null,"ratio_scale":"percentage","period":"monthly","terms":[],"on_track":80,"at_risk":50}}','monthly',1,'up_is_good','Target',90,true),
('Beneficiaries reached by sex and age','CAL-004','Distinct people newly enrolled in the period, by sex and age band. Reach is an output, not an outcome.','beneficiaries','count','count','{"explore_definition":{"view":{"dataset":"enrolments","measure":{"type":"distinct_beneficiaries"},"groups":["d:sex","d:age_band"],"filters":[]},"denominator":null,"ratio_scale":"ratio","period":"quarterly","terms":[],"on_track":80,"at_risk":50}}','quarterly',0,'up_is_good','Users',NULL,true);
NOTIFY pgrst,'reload schema';