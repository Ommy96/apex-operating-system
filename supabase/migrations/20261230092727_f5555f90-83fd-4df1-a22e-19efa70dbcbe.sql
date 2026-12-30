CREATE OR REPLACE FUNCTION public.compute_results_indicator(_indicator uuid,_start date,_end date) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE i public.indicators; cfg jsonb; part jsonb; src text; rows jsonb; n numeric; d numeric:=1; v numeric; vals numeric[]:='{}'; mode text; k integer; manual public.indicator_values;
BEGIN
 IF _start IS NULL OR _end IS NULL OR _end<_start THEN RAISE EXCEPTION 'Invalid reporting period'; END IF;
 SELECT * INTO i FROM public.indicators WHERE id=_indicator AND deleted_at IS NULL;
 IF i.id IS NULL OR NOT public.results_indicator_access(i.id) THEN RAISE EXCEPTION 'Indicator access denied'; END IF;
 IF i.formula_config->'explore_definition' IS NOT NULL THEN RETURN app_private.calculate_indicator_view(i.id,_start,_end); END IF;
 cfg:=i.formula_config;
 IF i.formula_type='custom' THEN
 SELECT * INTO manual FROM public.indicator_values WHERE indicator_id=i.id AND period_start=_start AND period_end=_end AND disaggregation_category_id IS NULL AND disaggregation_value IS NULL AND dimension_key IS NULL ORDER BY created_at DESC,id DESC LIMIT 1;
 v:=manual.actual_value; n:=manual.numerator; d:=CASE WHEN lower(i.unit) IN ('percentage','ratio','rate') THEN manual.denominator ELSE 1 END;
 ELSE
 FOR k IN 1..CASE WHEN i.formula_type IN ('ratio','percentage') THEN 2 ELSE 1 END LOOP
 part:=CASE WHEN i.formula_type IN ('ratio','percentage') THEN cfg->CASE WHEN k=1 THEN 'numerator' ELSE 'denominator' END ELSE cfg END;
 src:=part->>'table'; IF src='children' THEN src:='beneficiaries'; END IF; IF src='alumni' THEN src:='beneficiaries'; part:=jsonb_set(coalesce(part,'{}'),'{filters,status}','"graduated"'); END IF; IF lower(part->'filters'->>'gender') IN ('male','female') THEN part:=jsonb_set(part,'{filters,gender}',to_jsonb(initcap(part->'filters'->>'gender'))); END IF;
 IF src NOT IN ('beneficiaries','beneficiary_services','beneficiary_progress_logs') OR src IS NULL THEN RAISE EXCEPTION 'Unsupported source: choose a current beneficiary source or manual measurement'; END IF;
 IF i.level IN ('outcome','impact') AND src IN ('beneficiaries','beneficiary_services') THEN RAISE EXCEPTION 'Enrollment and reach are outputs, not outcomes; choose measured change records'; END IF;
 IF src='beneficiaries' THEN
 SELECT coalesce(jsonb_agg(to_jsonb(b)),'[]') INTO rows FROM public.beneficiaries b WHERE b.organization_id=i.organization_id AND b.deleted_at IS NULL AND public.beneficiary_visible_scoped(auth.uid(),b.id,i.organization_id) AND (coalesce(cardinality(i.program_ids),0)=0 OR EXISTS(SELECT 1 FROM public.beneficiary_services s WHERE s.beneficiary_id=b.id AND s.organization_id=i.organization_id AND s.program_id=ANY(i.program_ids) AND s.enrolled_date<=_end AND (s.exit_date IS NULL OR s.exit_date>=_start)));
 ELSIF src='beneficiary_services' THEN
 SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') INTO rows FROM public.beneficiary_services s JOIN public.beneficiaries b ON b.id=s.beneficiary_id AND b.organization_id=s.organization_id AND b.deleted_at IS NULL AND public.beneficiary_visible_scoped(auth.uid(),b.id,i.organization_id) WHERE s.organization_id=i.organization_id AND (coalesce(cardinality(i.program_ids),0)=0 OR s.program_id=ANY(i.program_ids)) AND s.enrolled_date<=_end AND (s.exit_date IS NULL OR s.exit_date>=_start);
 ELSE
 SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]') INTO rows FROM public.beneficiary_progress_logs p JOIN public.beneficiaries b ON b.id=p.beneficiary_id AND b.organization_id=p.organization_id AND b.deleted_at IS NULL AND public.beneficiary_visible_scoped(auth.uid(),b.id,i.organization_id) WHERE p.organization_id=i.organization_id AND p.log_date BETWEEN _start AND _end AND (coalesce(cardinality(i.program_ids),0)=0 OR EXISTS(SELECT 1 FROM public.beneficiary_services s WHERE s.organization_id=i.organization_id AND s.beneficiary_id=p.beneficiary_id AND s.program_id=ANY(i.program_ids) AND s.enrolled_date<=_end AND (s.exit_date IS NULL OR s.exit_date>=_start)));
 END IF;
 SELECT coalesce(jsonb_agg(r),'[]') INTO rows FROM jsonb_array_elements(rows) r WHERE r @> coalesce(part->'filters','{}') AND (part->>'date_range' IS DISTINCT FROM 'current_period' OR (r->>(part->>'date_field'))::date BETWEEN _start AND _end);
 mode:=CASE WHEN i.formula_type IN ('percentage','ratio') THEN 'count' ELSE i.formula_type END;
 IF mode='count' THEN SELECT count(DISTINCT CASE WHEN src='beneficiaries' THEN r->>'id' ELSE r->>'beneficiary_id' END) INTO v FROM jsonb_array_elements(rows) r;
 ELSE
 IF src<>'beneficiary_progress_logs' OR part->>'field'<>'progress_value' THEN RAISE EXCEPTION 'Only measured progress_value supports numeric aggregation'; END IF;
 WITH latest AS (SELECT DISTINCT ON(r->>'beneficiary_id') r FROM jsonb_array_elements(rows) r WHERE r->>'progress_value' IS NOT NULL ORDER BY r->>'beneficiary_id',r->>'log_date' DESC,r->>'created_at' DESC,r->>'id' DESC) SELECT CASE WHEN mode='sum' THEN sum((r->>'progress_value')::numeric) WHEN mode='average' THEN avg((r->>'progress_value')::numeric) END INTO v FROM latest;
 END IF;
 vals:=array_append(vals,v);
 END LOOP;
 n:=vals[1]; IF i.formula_type IN ('ratio','percentage') THEN d:=vals[2]; v:=CASE WHEN d>0 THEN n/d*CASE WHEN i.formula_type='percentage' THEN 100 ELSE 1 END ELSE NULL END; ELSE v:=n; END IF;
 END IF;
 RETURN jsonb_build_object('id',i.id,'name',i.name,'definition',i.description,'objective_id',i.logframe_entry_id,'baseline',i.baseline_value,'target',coalesce((SELECT t.target_value FROM public.indicator_targets t WHERE t.indicator_id=i.id AND t.period_year=extract(year FROM _start) AND ((t.period_type='monthly' AND t.period_value=extract(month FROM _start) AND _end=(_start+interval '1 month'-interval '1 day')::date) OR (t.period_type='quarterly' AND t.period_value=extract(quarter FROM _start) AND _end=(_start+interval '3 months'-interval '1 day')::date) OR (t.period_type='yearly' AND _start=date_trunc('year',_start)::date AND _end=(_start+interval '1 year'-interval '1 day')::date)) ORDER BY t.created_at DESC LIMIT 1),i.target_value),'current',v,'numerator',n,'denominator',d,'direction',i.trend_direction,'level',i.level,'unit',i.unit,'formula',cfg,'calculation_method',i.calculation_method,'period_start',_start,'period_end',_end,'limitations',coalesce(nullif(i.limitations,''),'No limitations documented; interpret cautiously.'),'donor_shareable',i.donor_shareable,'definition_version',i.version,'program_ids',i.program_ids);
END $$;
CREATE OR REPLACE FUNCTION app_private.approve_results_period(_indicator uuid,_start date,_end date,_amends uuid DEFAULT NULL,_reason text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE result uuid; i public.indicators; BEGIN
 SELECT * INTO i FROM public.indicators WHERE id=_indicator;
 IF NOT public.results_indicator_access(_indicator) OR NOT public.donor_review_allowed(i.organization_id) THEN RAISE EXCEPTION 'Approval access denied'; END IF;
 IF i.formula_config->'explore_definition' IS NOT NULL AND NOT (public.user_belongs_to_org(auth.uid(),i.organization_id) AND app_private.user_has_org_reach(auth.uid(),i.organization_id,'indicators')) THEN RAISE EXCEPTION 'Organisation-wide report approval required'; END IF;
 INSERT INTO public.indicator_reporting_snapshots(organization_id,indicator_id,period_start,period_end,version,amends_id,amendment_reason,snapshot,approved_by) VALUES(i.organization_id,_indicator,_start,_end,1,_amends,_reason,'{}',auth.uid()) RETURNING id INTO result; RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.compute_results_indicator(uuid,date,date),app_private.approve_results_period(uuid,date,date,uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.compute_results_indicator(uuid,date,date),app_private.approve_results_period(uuid,date,date,uuid,text) TO authenticated;
NOTIFY pgrst,'reload schema';