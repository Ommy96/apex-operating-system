DO $test$
DECLARE h uuid:='a0000000-0000-0000-0000-000000000001'; ind uuid; aid uuid; bids uuid[]; r jsonb; sid uuid; rejected boolean; cat jsonb; label text:='I2 protected-cell verification';
BEGIN
 PERFORM set_config('request.jwt.claim.sub','a6b2b9dc-69e6-49d0-a404-34b90b7a6e98',true); PERFORM set_config('request.jwt.claims','{"sub":"a6b2b9dc-69e6-49d0-a404-34b90b7a6e98","role":"authenticated"}',true); PERFORM set_config('role','authenticated',true);
 BEGIN
 SELECT array_agg(id) INTO bids FROM (SELECT id FROM public.beneficiaries WHERE organization_id=h AND deleted_at IS NULL ORDER BY id LIMIT 3) b;
 INSERT INTO public.activities(organization_id,program_id,project_id,name,type,status,scheduled_at) VALUES(h,'7ba5b377-b882-4ad0-af70-ec1dc1d5f7ec','b105bfcf-bdc7-4d55-ae28-b874e26c3777',label,'event','planned','2026-11-12') RETURNING id INTO aid;
 INSERT INTO public.activity_participants(organization_id,activity_id,beneficiary_id,attended) SELECT h,aid,id,true FROM unnest(bids) id;
 ind:=gen_random_uuid(); INSERT INTO public.indicators(id,organization_id,name,code,description,unit,formula_type,formula_config,aggregation_period,calculation_method,target_value,program_ids,level) VALUES(ind,h,label,'I2-PROTECTED-VERIFY','Protected attendance counts','percentage','percentage','{}','quarterly','Protected Explore calculation',80,ARRAY['7ba5b377-b882-4ad0-af70-ec1dc1d5f7ec'::uuid],'output');
 PERFORM public.save_indicator_definition(ind,jsonb_build_object('view',jsonb_build_object('dataset','attendance','measure',jsonb_build_object('type','pct_yes','field','attended'),'groups',jsonb_build_array('d:sex'),'filters',jsonb_build_array(jsonb_build_object('field','f:activity','op','eq','value',label))),'denominator',null,'ratio_scale','percentage','period','termly','terms',jsonb_build_array(jsonb_build_object('start','2026-09-01','end','2026-12-20')),'on_track',80,'at_risk',50));
 r:=public.record_calculated_period(ind,'2026-09-01','2026-12-20');
 IF r->>'current' IS NOT NULL OR r->>'numerator' IS NOT NULL OR r->>'denominator' IS NOT NULL OR NOT (r#>>'{disaggregations,0,suppressed}')::boolean THEN RAISE EXCEPTION 'Small attendance cell leaked: %',r; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.indicator_values WHERE indicator_id=ind AND computed AND actual_value IS NULL) THEN RAISE EXCEPTION 'Protected draft was not saved as null'; END IF;
 rejected:=false; BEGIN INSERT INTO public.indicator_values(indicator_id,period_start,period_end,actual_value) VALUES(ind,'2026-01-01','2026-02-01',999); EXCEPTION WHEN others THEN IF SQLERRM LIKE '%source data%' THEN rejected:=true; ELSE RAISE; END IF; END; IF NOT rejected THEN RAISE EXCEPTION 'Manual source entry accepted'; END IF;
 sid:=public.approve_results_period(ind,'2026-09-01','2026-12-20');
 IF NOT EXISTS(SELECT 1 FROM public.list_results_snapshots(ind) s WHERE s.id=sid AND s.snapshot->>'current' IS NULL) THEN RAISE EXCEPTION 'Protected approved snapshot unavailable'; END IF;
 rejected:=false; BEGIN UPDATE public.indicator_values SET actual_value=999 WHERE indicator_id=ind; EXCEPTION WHEN others THEN IF SQLERRM LIKE '%locked%' THEN rejected:=true; ELSE RAISE; END IF; END; IF NOT rejected THEN RAISE EXCEPTION 'Locked value changed directly'; END IF;
 cat:=public.explore_catalogue(h);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(cat) d WHERE d->>'key'='sponsorship_coverage') THEN RAISE EXCEPTION 'Coverage dataset missing'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(cat) d,jsonb_array_elements(d->'fields') f WHERE d->>'key'='sponsorship_coverage' AND f->>'key' ~ '(amount|money|donor|currency)') THEN RAISE EXCEPTION 'Unsafe sponsorship catalogue field'; END IF;
 PERFORM public.explore_run(h,'{"dataset":"sponsorship_coverage","measure":{"type":"pct_yes","field":"fully_covered"},"groups":[]}');
 rejected:=false; BEGIN PERFORM app_private.run_scheduled_indicator_computations(); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END; IF NOT rejected THEN RAISE EXCEPTION 'Signed-in user could run organisation-wide schedule'; END IF;
 IF has_table_privilege('authenticated','public.indicator_reporting_snapshots','SELECT') THEN RAISE EXCEPTION 'Snapshot table discoverable again'; END IF;
 RAISE EXCEPTION USING ERRCODE='P9999',MESSAGE='ROLLBACK_I2_PROTECTED_TEST';
 EXCEPTION WHEN SQLSTATE 'P9999' THEN NULL; END;
 PERFORM set_config('role','none',true);
END $test$;
NOTIFY pgrst,'reload schema';