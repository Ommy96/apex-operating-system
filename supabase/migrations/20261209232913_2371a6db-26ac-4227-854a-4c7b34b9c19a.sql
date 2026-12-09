ALTER FUNCTION public.touch_donor_last_seen(uuid) SET SCHEMA app_private;
ALTER FUNCTION public.get_donor_contact(uuid) SET SCHEMA app_private;
REVOKE ALL ON FUNCTION app_private.touch_donor_last_seen(uuid), app_private.get_donor_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.touch_donor_last_seen(uuid), app_private.get_donor_contact(uuid) TO authenticated;
CREATE FUNCTION public.touch_donor_last_seen(_account uuid) RETURNS jsonb LANGUAGE sql SET search_path='' AS $$ SELECT app_private.touch_donor_last_seen(_account) $$;
CREATE FUNCTION public.get_donor_contact(_account uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app_private.get_donor_contact(_account) $$;
REVOKE ALL ON FUNCTION public.touch_donor_last_seen(uuid), public.get_donor_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.touch_donor_last_seen(uuid), public.get_donor_contact(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';