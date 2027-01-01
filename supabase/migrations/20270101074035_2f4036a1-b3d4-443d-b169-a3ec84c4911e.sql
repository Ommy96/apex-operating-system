ALTER TABLE public.indicator_values ALTER COLUMN actual_value DROP NOT NULL;
CREATE OR REPLACE FUNCTION app_private.require_manual_indicator_value() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NOT NEW.computed AND NEW.actual_value IS NULL THEN RAISE EXCEPTION 'Manual measurements require a value'; END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION app_private.require_manual_indicator_value() FROM PUBLIC,anon;
CREATE TRIGGER require_manual_indicator_value BEFORE INSERT OR UPDATE ON public.indicator_values FOR EACH ROW EXECUTE FUNCTION app_private.require_manual_indicator_value();
NOTIFY pgrst,'reload schema';