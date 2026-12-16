REVOKE ALL ON public.distributions, public.distribution_batches FROM anon, PUBLIC;

ALTER TABLE public.organizations ADD COLUMN owner_user_id uuid;
CREATE INDEX organizations_owner_user_idx ON public.organizations(owner_user_id);

CREATE FUNCTION app_private.guard_organization_owner() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL AND NEW.owner_user_id IS DISTINCT FROM auth.uid() THEN NEW.owner_user_id := NULL; END IF;
    RETURN NEW;
  END IF;
  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    IF auth.uid() IS NOT NULL AND OLD.owner_user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Only the current organisation owner can change the owner';
    END IF;
    IF NEW.owner_user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.organization_members m WHERE m.organization_id = NEW.id AND m.user_id = NEW.owner_user_id) THEN
      RAISE EXCEPTION 'The owner must be a member of this organisation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.guard_organization_owner() FROM PUBLIC, anon;
CREATE TRIGGER guard_organization_owner BEFORE INSERT OR UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION app_private.guard_organization_owner();

DO $$ DECLARE d text; f regprocedure; BEGIN
  FOREACH f IN ARRAY ARRAY['app_private.prepare_finance_archive(uuid)'::regprocedure, 'app_private.record_finance_archive_download(uuid,uuid)'::regprocedure] LOOP
    d := pg_get_functiondef(f);
    IF position('AND lower(role)=''owner'')' in d) = 0 THEN RAISE EXCEPTION 'Owner check not found in %', f; END IF;
    d := replace(d, 'AND lower(role)=''owner'')', 'AND EXISTS(SELECT 1 FROM public.organizations o WHERE o.id=_org AND o.owner_user_id=auth.uid()))');
    EXECUTE d;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';