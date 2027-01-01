REVOKE SELECT ON public.indicator_reporting_snapshots FROM authenticated;
CREATE OR REPLACE FUNCTION app_private.guard_calculated_value() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE i public.indicators;
BEGIN
 SELECT * INTO i FROM public.indicators WHERE id=CASE WHEN TG_OP='DELETE' THEN OLD.indicator_id ELSE NEW.indicator_id END;
 IF auth.uid() IS NULL OR i.id IS NULL OR NOT public.user_belongs_to_org(auth.uid(),i.organization_id) OR NOT public.results_indicator_access(i.id) THEN RAISE EXCEPTION 'Indicator access denied'; END IF;
 IF TG_OP IN ('UPDATE','DELETE') AND OLD.computed THEN
  IF NOT public.results_indicator_access(OLD.indicator_id) THEN RAISE EXCEPTION 'Indicator access denied'; END IF;
  IF EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=OLD.indicator_id AND period_start=OLD.period_start AND period_end=OLD.period_end) THEN RAISE EXCEPTION 'Approved period is locked; create an approved amendment with a reason'; END IF;
  IF TG_OP='DELETE' OR NEW.indicator_id IS DISTINCT FROM OLD.indicator_id OR NOT NEW.computed THEN RAISE EXCEPTION 'Computed measurements cannot be deleted, moved or converted to manual values'; END IF;
 END IF;
 IF i.formula_config->'explore_definition' IS NOT NULL THEN
  IF TG_OP<>'DELETE' AND EXISTS(SELECT 1 FROM public.indicator_reporting_snapshots WHERE indicator_id=i.id AND period_start=NEW.period_start AND period_end=NEW.period_end) THEN RAISE EXCEPTION 'Approved period is locked; create an approved amendment with a reason'; END IF;
  IF TG_OP='DELETE' OR NOT NEW.computed OR current_setting('app.indicator_compute',true) IS DISTINCT FROM i.id::text THEN RAISE EXCEPTION 'This indicator uses source data; compute the period instead of manual entry'; END IF;
 ELSIF TG_OP<>'DELETE' AND NEW.computed THEN RAISE EXCEPTION 'No computed source configured'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.guard_calculated_value() FROM PUBLIC,anon,authenticated;
NOTIFY pgrst,'reload schema';