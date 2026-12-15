CREATE OR REPLACE FUNCTION app_private.prepare_finance_archive(_org uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _table text; _full boolean; _cols text; _where text; _rows jsonb; _files jsonb := '[]'; _id uuid := gen_random_uuid(); _headers jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id=_org AND user_id=auth.uid() AND lower(role)='owner') THEN RAISE EXCEPTION 'Only this organisation owner can download its archive'; END IF;
 FOR _table IN SELECT DISTINCT t.table_name FROM information_schema.tables t WHERE t.table_schema='public' AND t.table_type='BASE TABLE' AND (t.table_name=ANY(ARRAY['financial_transactions','budgets','budget_categories','budget_line_items','expenses','expense_claims','petty_cash_funds','petty_cash_transactions','allocations','allocation_line_items','allocation_overrides','cash_transfers','cash_transfer_batches','donations','donation_intents','donor_pools','funding_schedules','funding_schedule_receipts','purchase_orders','purchase_requisitions','donation_campaigns','burn_impact_snapshots']) OR EXISTS(SELECT 1 FROM information_schema.columns c WHERE c.table_schema='public' AND c.table_name=t.table_name AND c.column_name ~ '(amount|cost|currency|budget|balance|price|salary|fx_|payment|actual_spent|monetary_value|min_amount|max_amount)')) ORDER BY t.table_name LOOP
 _full := _table=ANY(ARRAY['financial_transactions','budgets','budget_categories','budget_line_items','expenses','expense_claims','petty_cash_funds','petty_cash_transactions','allocations','allocation_line_items','allocation_overrides','cash_transfers','cash_transfer_batches','donations','donation_intents','donor_pools','funding_schedules','funding_schedule_receipts','purchase_orders','purchase_requisitions','donation_campaigns','burn_impact_snapshots']);
 SELECT string_agg(format('r.%I',column_name),',' ORDER BY ordinal_position), jsonb_agg(column_name ORDER BY ordinal_position) INTO _cols,_headers FROM information_schema.columns WHERE table_schema='public' AND table_name=_table AND (_full OR column_name IN ('id','organization_id','org_id','beneficiary_id','program_id','project_id','package_id','donor_account_id','need_type_id','created_at','updated_at') OR column_name ~ '(amount|cost|currency|budget|balance|price|salary|fx_|payment|actual_spent|monetary_value|min_amount|max_amount)');
 _where := CASE
 WHEN _table='organizations' THEN 'r.id=$1'
 WHEN EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=_table AND column_name='organization_id') THEN 'r.organization_id=$1'
 WHEN EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=_table AND column_name='org_id') THEN 'r.org_id=$1'
 WHEN _table='budget_line_items' THEN 'EXISTS(SELECT 1 FROM public.budgets p WHERE p.id=r.budget_id AND p.organization_id=$1)'
 WHEN _table='petty_cash_transactions' THEN 'EXISTS(SELECT 1 FROM public.petty_cash_funds p WHERE p.id=r.fund_id AND p.organization_id=$1)'
 WHEN _table='funding_schedule_receipts' THEN 'EXISTS(SELECT 1 FROM public.funding_schedules p WHERE p.id=r.schedule_id AND p.organization_id=$1)'
 ELSE NULL END;
 IF _where IS NULL THEN
   IF _table='currency_rates' THEN _rows:='[]'; ELSE RAISE EXCEPTION 'Archive scope is not defined for %',_table; END IF;
 ELSE
 EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(x)),''[]''::jsonb) FROM (SELECT %s FROM public.%I r WHERE %s ORDER BY r.id) x',_cols,_table,_where) INTO _rows USING _org;
 END IF;
 _files:=_files||jsonb_build_array(jsonb_build_object('name',_table||'.csv','columns',_headers,'rows',_rows,'row_count',jsonb_array_length(_rows),'scope_note',CASE WHEN _table='currency_rates' THEN 'Global rates excluded: no organisation-owned rows' ELSE 'Current organisation only' END));
 END LOOP;
 INSERT INTO public.audit_logs(id,event_type,entity_type,entity_id,user_id,metadata) VALUES(_id,'finance_archive_prepared','organization',_org,auth.uid(),jsonb_build_object('organization_id',_org,'files',(SELECT jsonb_agg(jsonb_build_object('name',f->>'name','row_count',f->'row_count')) FROM jsonb_array_elements(_files) f)));
 RETURN jsonb_build_object('archive_id',_id,'organization_id',_org,'files',_files);
END $$;
REVOKE ALL ON FUNCTION app_private.prepare_finance_archive(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.prepare_finance_archive(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.prepare_finance_archive(_org uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT app_private.prepare_finance_archive(_org); $$;
REVOKE ALL ON FUNCTION public.prepare_finance_archive(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prepare_finance_archive(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION app_private.record_finance_archive_download(_org uuid,_archive uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE _id uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.organization_members WHERE organization_id=_org AND user_id=auth.uid() AND lower(role)='owner') THEN RAISE EXCEPTION 'Only this organisation owner can download its archive'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.audit_logs WHERE id=_archive AND entity_id=_org AND user_id=auth.uid() AND event_type='finance_archive_prepared') THEN RAISE EXCEPTION 'Archive does not belong to this owner and organisation'; END IF;
 SELECT id INTO _id FROM public.audit_logs WHERE event_type='finance_archive_download_started' AND entity_id=_org AND user_id=auth.uid() AND metadata->>'archive_id'=_archive::text LIMIT 1;
 IF _id IS NULL THEN INSERT INTO public.audit_logs(event_type,entity_type,entity_id,user_id,metadata) VALUES('finance_archive_download_started','organization',_org,auth.uid(),jsonb_build_object('organization_id',_org,'archive_id',_archive)) RETURNING id INTO _id; END IF;
 RETURN _id;
END $$;
REVOKE ALL ON FUNCTION app_private.record_finance_archive_download(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.record_finance_archive_download(uuid,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.record_finance_archive_download(_org uuid,_archive uuid) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ SELECT app_private.record_finance_archive_download(_org,_archive); $$;
REVOKE ALL ON FUNCTION public.record_finance_archive_download(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_finance_archive_download(uuid,uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';