CREATE FUNCTION app_private.donor_landing_activity(_account uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT app_private.donor_account_access(_account) THEN RAISE EXCEPTION 'Donor access required'; END IF;
 RETURN jsonb_build_object(
 'updates',CASE WHEN app_private.donor_allowed(_account,'impact') THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'content',s.content,'update_type',s.update_type,'date',s.approved_at) ORDER BY s.approved_at DESC) FROM public.sponsorship_updates s WHERE s.visible_to_donor AND s.approved_at IS NOT NULL AND s.deleted_at IS NULL
 AND (s.donor_account_id=_account OR (s.donor_account_id IS NULL AND s.donor_name IS NULL))
 AND EXISTS(SELECT 1 FROM public.sponsor_relationships sr WHERE sr.donor_account_id=_account AND sr.organization_id=s.organization_id AND sr.beneficiary_id=s.beneficiary_id AND lower(sr.status)='active' AND sr.ended_on IS NULL)
 AND EXISTS(SELECT 1 FROM public.beneficiaries b WHERE b.id=s.beneficiary_id AND b.consent_given IS TRUE)
 AND (s.contribution_id IS NULL OR EXISTS(SELECT 1 FROM public.donations d WHERE d.id=s.contribution_id AND d.donor_account_id=_account))),'[]'::jsonb) ELSE '[]'::jsonb END,
 'requests',CASE WHEN app_private.donor_allowed(_account,'children') THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'request_kind',r.request_kind,'status',r.status,'purpose',r.purpose,'date',r.created_at,'scheduled_date',r.scheduled_date,'answered_at',r.response_approved_at,'approved_response',CASE WHEN r.response_approved_at IS NOT NULL THEN r.approved_response END) ORDER BY r.created_at DESC) FROM public.visit_requests r WHERE r.donor_account_id=_account AND r.deleted_at IS NULL),'[]'::jsonb) ELSE '[]'::jsonb END);
END $$;
REVOKE ALL ON FUNCTION app_private.donor_landing_activity(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION app_private.donor_landing_activity(uuid) TO authenticated;
CREATE FUNCTION public.get_donor_landing_activity(_account uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app_private.donor_landing_activity(_account) $$;
REVOKE ALL ON FUNCTION public.get_donor_landing_activity(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_donor_landing_activity(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';