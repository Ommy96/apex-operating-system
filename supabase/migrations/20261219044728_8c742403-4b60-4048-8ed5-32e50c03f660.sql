DO $migration$
DECLARE
 targets text[] := ARRAY['budgets','budget_categories','budget_line_items','expenses','expense_claims','petty_cash_funds','petty_cash_transactions','cash_transfers','cash_transfer_batches','funding_schedules','funding_schedule_receipts','purchase_orders','purchase_requisitions'];
 item record; table_name text; row_count bigint; ddl text; removed jsonb := '[]'::jsonb;
BEGIN
 FOREACH table_name IN ARRAY targets LOOP
   EXECUTE format('SELECT count(*) FROM public.%I',table_name) INTO row_count;
   IF row_count<>0 THEN RAISE EXCEPTION 'Removal stopped: % now has % rows; preserve the new records before retiring it',table_name,row_count; END IF;
   removed:=removed||jsonb_build_array(jsonb_build_object('type','table','name','public.'||table_name,'rows',row_count));
 END LOOP;
 FOR item IN SELECT p.tablename,p.policyname FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=ANY(targets) ORDER BY p.tablename,p.policyname LOOP
   EXECUTE format('DROP POLICY %I ON public.%I',item.policyname,item.tablename);
   removed:=removed||jsonb_build_array(jsonb_build_object('type','policy','name','public.'||item.tablename||'.'||item.policyname));
 END LOOP;
 FOR item IN SELECT c.relname,t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY(targets) AND NOT t.tgisinternal ORDER BY c.relname,t.tgname LOOP
   EXECUTE format('DROP TRIGGER %I ON public.%I',item.tgname,item.relname);
   removed:=removed||jsonb_build_array(jsonb_build_object('type','trigger','name','public.'||item.relname||'.'||item.tgname));
 END LOOP;
 FOR item IN SELECT c.conrelid::regclass::text AS rel,c.conname FROM pg_constraint c WHERE c.contype='f' AND c.confrelid::regclass::text=ANY(targets) AND NOT c.conrelid::regclass::text=ANY(targets) LOOP
   EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',item.rel,item.conname);
   removed:=removed||jsonb_build_array(jsonb_build_object('type','foreign_key','name',item.rel||'.'||item.conname));
 END LOOP;
 -- Remove obsolete entries from the owner-scoped archive; do not remove the archive of the retained money records.
 SELECT pg_get_functiondef('app_private.prepare_finance_archive(uuid)'::regprocedure) INTO ddl;
 FOREACH table_name IN ARRAY targets LOOP
   ddl:=replace(ddl,quote_literal(table_name)||',','');
 END LOOP;
 ddl:=replace(ddl,'  WHEN _table=''budget_line_items'' THEN ''EXISTS(SELECT 1 FROM public.budgets p WHERE p.id=r.budget_id AND p.organization_id=$1)''','');
 ddl:=replace(ddl,'  WHEN _table=''petty_cash_transactions'' THEN ''EXISTS(SELECT 1 FROM public.petty_cash_funds p WHERE p.id=r.fund_id AND p.org_id=$1)''','');
 ddl:=replace(ddl,'  WHEN _table=''funding_schedule_receipts'' THEN ''EXISTS(SELECT 1 FROM public.funding_schedules p WHERE p.id=r.schedule_id AND p.org_id=$1)''','');
 EXECUTE ddl;
 -- Duplicate-review manifests must still preserve distribution links after retiring the old table.
 SELECT pg_get_functiondef('app_private.quality_merge_manifest(uuid,uuid)'::regprocedure) INTO ddl;
 ddl:=replace(ddl,'''cash_transfers''','''distributions''');
 EXECUTE ddl;
 INSERT INTO public.audit_logs(event_type,entity_type,metadata)
 VALUES('finance_stage2_objects_removed','platform',jsonb_build_object('archive_verification_waived',true,'stage2_complete',false,'objects',removed,'note','Standalone empty finance modules retired; ledger, allocation and shared money columns remain until dependent donor/reporting readers are replaced.'));
END
$migration$;
DROP FUNCTION IF EXISTS public.program_funding_health_score(uuid);
DROP VIEW IF EXISTS public.v_program_funding_summary;
DROP FUNCTION IF EXISTS public.update_petty_cash_balance();
DROP FUNCTION IF EXISTS public.sync_expense_to_financial();
DROP FUNCTION IF EXISTS public.validate_funding_schedule_frequency();
DROP TABLE public.budgets, public.budget_categories, public.budget_line_items, public.expenses, public.expense_claims, public.petty_cash_funds, public.petty_cash_transactions, public.cash_transfers, public.cash_transfer_batches, public.funding_schedules, public.funding_schedule_receipts, public.purchase_orders, public.purchase_requisitions;
ALTER TABLE public.distributions DROP COLUMN source_cash_transfer_id;
NOTIFY pgrst, 'reload schema';