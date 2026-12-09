ALTER TABLE public.donor_account_members ADD COLUMN IF NOT EXISTS last_seen_session_id text, ADD COLUMN IF NOT EXISTS previous_seen_at timestamptz;
CREATE OR REPLACE FUNCTION app_private.touch_donor_last_seen(_account uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.donor_account_members; sid text := auth.jwt()->>'session_id';
BEGIN
 IF auth.uid() IS NULL OR sid IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
 SELECT dm.* INTO m FROM public.donor_account_members dm JOIN public.donor_accounts a ON a.id=dm.donor_account_id AND a.organization_id=dm.organization_id
 WHERE dm.donor_account_id=_account AND dm.user_id=auth.uid() AND dm.is_active AND lower(dm.status)='active' AND dm.deleted_at IS NULL AND dm.removed_at IS NULL AND a.is_active FOR UPDATE OF dm;
 IF m.id IS NULL THEN RAISE EXCEPTION 'not an active donor member'; END IF;
 IF m.last_seen_session_id IS DISTINCT FROM sid THEN
 UPDATE public.donor_account_members SET previous_seen_at=last_seen_at, last_seen_at=now(), last_seen_session_id=sid WHERE id=m.id RETURNING * INTO m;
 END IF;
 RETURN jsonb_build_object('previous',m.previous_seen_at);
END $$;
CREATE OR REPLACE FUNCTION app_private.get_donor_contact(_account uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE r record;
BEGIN
 IF NOT app_private.donor_account_access(_account) THEN RAISE EXCEPTION 'Donor access required'; END IF;
 SELECT o.name, o.email, o.donor_contact_name, o.donor_contact_role, o.donor_contact_email, o.donor_contact_phone, o.donor_profile_term_months INTO r FROM public.donor_accounts a JOIN public.organizations o ON o.id=a.organization_id WHERE a.id=_account;
 RETURN jsonb_build_object('organization',r.name,'general_email',r.email,'name',r.donor_contact_name,'role',r.donor_contact_role,'email',r.donor_contact_email,'phone',r.donor_contact_phone,'term_months',r.donor_profile_term_months);
END $$;
CREATE FUNCTION app_private.donor_landing_overview(_account uuid,_start date,_end date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; n integer;
BEGIN
 IF _start IS NULL OR _end IS NULL OR _end<_start THEN RAISE EXCEPTION 'Invalid period'; END IF;
 r:=app_private.donor_institution_overview(_account);
 WITH kids AS (SELECT DISTINCT sr.beneficiary_id FROM public.sponsor_relationships sr WHERE sr.donor_account_id=_account AND lower(sr.status)='active' AND sr.ended_on IS NULL), v AS (
 SELECT h.id FROM public.home_visits h JOIN kids k ON k.beneficiary_id=h.beneficiary_id WHERE h.deleted_at IS NULL AND h.visit_date::date BETWEEN _start AND _end
 UNION ALL SELECT s.id FROM public.school_visits s JOIN kids k ON k.beneficiary_id=s.beneficiary_id WHERE s.deleted_at IS NULL AND s.visit_date::date BETWEEN _start AND _end)
 SELECT count(*) INTO n FROM v;
 RETURN r||jsonb_build_object('visits',CASE WHEN n>=5 THEN n ELSE NULL END,'attendance',NULL,'reports',coalesce((SELECT jsonb_agg(x) FROM jsonb_array_elements(r->'reports') x WHERE (x->>'period_end')::date>=current_date OR (x->>'period_end')::date BETWEEN _start AND _end),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION app_private.donor_landing_overview(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.donor_landing_overview(uuid,date,date) TO authenticated;
CREATE FUNCTION public.get_donor_landing_overview(_account uuid,_start date,_end date) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app_private.donor_landing_overview(_account,_start,_end) $$;
REVOKE ALL ON FUNCTION public.get_donor_landing_overview(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_donor_landing_overview(uuid,date,date) TO authenticated;
NOTIFY pgrst, 'reload schema';