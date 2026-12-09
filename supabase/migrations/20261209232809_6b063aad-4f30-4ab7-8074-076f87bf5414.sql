ALTER TABLE public.donor_account_members ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS donor_contact_name text,
  ADD COLUMN IF NOT EXISTS donor_contact_role text,
  ADD COLUMN IF NOT EXISTS donor_contact_email text,
  ADD COLUMN IF NOT EXISTS donor_contact_phone text;

CREATE OR REPLACE FUNCTION public.touch_donor_last_seen(_account uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _prev timestamptz; _id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  SELECT id, last_seen_at INTO _id, _prev FROM public.donor_account_members
   WHERE donor_account_id = _account AND user_id = auth.uid() AND is_active AND deleted_at IS NULL AND removed_at IS NULL
   LIMIT 1;
  IF _id IS NULL THEN RAISE EXCEPTION 'not a member of this donor account'; END IF;
  UPDATE public.donor_account_members SET last_seen_at = now() WHERE id = _id;
  RETURN jsonb_build_object('previous', _prev);
END $$;
REVOKE ALL ON FUNCTION public.touch_donor_last_seen(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.touch_donor_last_seen(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_donor_contact(_account uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.donor_account_members m WHERE m.donor_account_id = _account AND m.user_id = auth.uid() AND m.is_active AND m.deleted_at IS NULL AND m.removed_at IS NULL) THEN
    RAISE EXCEPTION 'not a member of this donor account';
  END IF;
  SELECT o.name, o.email, o.donor_contact_name, o.donor_contact_role, o.donor_contact_email, o.donor_contact_phone INTO r
    FROM public.donor_accounts a JOIN public.organizations o ON o.id = a.organization_id WHERE a.id = _account;
  RETURN jsonb_build_object('organization', r.name, 'general_email', r.email, 'name', r.donor_contact_name,
    'role', r.donor_contact_role, 'email', r.donor_contact_email, 'phone', r.donor_contact_phone);
END $$;
REVOKE ALL ON FUNCTION public.get_donor_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_donor_contact(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';