ALTER TABLE public.beneficiaries ADD COLUMN IF NOT EXISTS profile_tagline text;
ALTER TABLE public.beneficiaries ADD CONSTRAINT beneficiaries_profile_tagline_len CHECK (profile_tagline IS NULL OR char_length(profile_tagline) <= 80);
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS donor_profile_term_months integer;
ALTER TABLE public.organizations ADD CONSTRAINT organizations_donor_profile_term_months_range CHECK (donor_profile_term_months IS NULL OR donor_profile_term_months BETWEEN 1 AND 12);
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS donor_profile_footer text;

CREATE OR REPLACE FUNCTION app_private.log_donor_activity(_account uuid, _action text, _object text DEFAULT NULL::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE a public.donor_accounts; BEGIN
IF NOT app_private.donor_account_access(_account) THEN RAISE EXCEPTION 'Account access denied'; END IF;
IF _action NOT IN ('sign_in','document_download','report_download','profile_download') THEN RAISE EXCEPTION 'Invalid activity'; END IF;
IF _action='profile_download' AND NOT app_private.donor_allowed(_account,'children') THEN RAISE EXCEPTION 'Download access denied'; END IF;
IF _action<>'sign_in' AND NOT(app_private.donor_allowed(_account,'money') OR app_private.donor_allowed(_account,'children')) THEN RAISE EXCEPTION 'Download access denied'; END IF;
SELECT * INTO a FROM public.donor_accounts WHERE id=_account;
INSERT INTO public.donor_account_audit(organization_id,donor_account_id,actor,action,object_id) VALUES(a.organization_id,a.id,auth.uid(),_action,CASE WHEN _action='sign_in' THEN auth.jwt()->>'session_id' ELSE _object END) ON CONFLICT DO NOTHING;
END $function$;

-- One donor-safe / staff-scoped source for the sponsor profile document.
CREATE OR REPLACE FUNCTION app_private.sponsor_profile_pack(_beneficiary uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE b public.beneficiaries; o public.organizations; acct uuid; sr public.sponsor_relationships; consented boolean; nm text; pkg record; res jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO b FROM public.beneficiaries WHERE id=_beneficiary AND deleted_at IS NULL;
  IF b.id IS NULL THEN RAISE EXCEPTION 'Profile not available'; END IF;
  SELECT r.* INTO sr FROM public.sponsor_relationships r JOIN public.donor_accounts da ON da.id=r.donor_account_id AND da.organization_id=r.organization_id
    WHERE r.beneficiary_id=b.id AND r.organization_id=b.organization_id AND lower(r.status)='active' AND r.ended_on IS NULL AND app_private.donor_allowed(da.id,'children')
    ORDER BY r.started_on NULLS LAST, r.id LIMIT 1;
  acct := sr.donor_account_id;
  IF acct IS NULL THEN
    IF NOT (public.user_belongs_to_org(auth.uid(), b.organization_id) AND public.beneficiary_visible_scoped(auth.uid(), b.id, b.organization_id)) THEN
      RAISE EXCEPTION 'Profile not available';
    END IF;
    SELECT r.* INTO sr FROM public.sponsor_relationships r WHERE r.beneficiary_id=b.id AND r.organization_id=b.organization_id AND lower(r.status)='active' AND r.ended_on IS NULL ORDER BY r.started_on NULLS LAST, r.id LIMIT 1;
  END IF;
  SELECT * INTO o FROM public.organizations WHERE id=b.organization_id;
  consented := b.consent_given IS TRUE;
  nm := CASE WHEN NOT consented THEN NULL WHEN o.donor_name_display='full_name'
    THEN nullif(trim(regexp_replace(concat_ws(' ', b.first_name, b.middle_name, b.last_name), '\s+', ' ', 'g')), '')
    ELSE nullif(trim(b.first_name), '') END;
  SELECT p.monthly_cost, p.currency INTO pkg FROM public.sponsorship_packages p
    WHERE p.organization_id=b.organization_id AND p.id = COALESCE(sr.package_id,
      (SELECT bd.sponsorship_package_id FROM public.beneficiary_donors bd WHERE bd.beneficiary_id=b.id AND bd.organization_id=b.organization_id AND bd.sponsorship_package_id IS NOT NULL ORDER BY bd.created_at DESC LIMIT 1));

  res := jsonb_build_object(
    'organization', jsonb_build_object('name',o.name,'logo_url',o.logo_url,'primary_color',o.primary_color,'description',o.description,
       'place', nullif(concat_ws(', ', nullif(trim(coalesce(o.physical_address,o.address)),''), nullif(trim(o.country),'')),''),
       'footer',o.donor_profile_footer,'term_months',o.donor_profile_term_months),
    'child', jsonb_build_object('id',b.id,'consented',consented,'name',nm,'first_name',CASE WHEN consented THEN nullif(trim(b.first_name),'') END,
       'photo_path',CASE WHEN consented THEN b.photo_url END,'date_of_birth',b.date_of_birth,'gender',b.gender,'tagline',b.profile_tagline,
       'bio',b.bio,'bio_updated_at',b.bio_updated_at),
    'programmes', COALESCE((SELECT jsonb_agg(DISTINCT p.name) FROM public.beneficiary_services s JOIN public.programs p ON p.id=s.program_id AND p.deleted_at IS NULL
       WHERE s.beneficiary_id=b.id AND s.organization_id=b.organization_id AND lower(s.status)='active'),'[]'::jsonb),
    'joined', jsonb_build_object('date', COALESCE(sr.started_on,(SELECT min(s.enrolled_date) FROM public.beneficiary_services s WHERE s.beneficiary_id=b.id AND s.organization_id=b.organization_id)),
       'programme', (SELECT p.name FROM public.beneficiary_services s JOIN public.programs p ON p.id=s.program_id AND p.deleted_at IS NULL WHERE s.beneficiary_id=b.id AND s.organization_id=b.organization_id ORDER BY s.enrolled_date NULLS LAST LIMIT 1)),
    'progression', COALESCE((SELECT jsonb_agg(jsonb_build_object('date',h.progression_date,'grade',h.new_grade,'level',h.new_academic_level) ORDER BY h.progression_date)
       FROM public.beneficiary_progression_history h WHERE h.beneficiary_id=b.id AND h.organization_id=b.organization_id),'[]'::jsonb),
    'updates', COALESCE((SELECT jsonb_agg(jsonb_build_object('date',COALESCE(u.approved_at,u.created_at),'title',u.title,'content',u.content) ORDER BY COALESCE(u.approved_at,u.created_at))
       FROM public.sponsorship_updates u WHERE u.beneficiary_id=b.id AND u.organization_id=b.organization_id AND u.visible_to_donor AND u.approved_at IS NOT NULL AND u.deleted_at IS NULL
         AND (acct IS NULL OR u.donor_account_id IS NULL OR u.donor_account_id=acct)),'[]'::jsonb),
    'needs_met', COALESCE((SELECT jsonb_agg(DISTINCT COALESCE(nt.label,'Support')) FROM public.beneficiary_needs n LEFT JOIN public.need_types nt ON nt.id=n.need_type_id
       WHERE n.beneficiary_id=b.id AND n.organization_id=b.organization_id AND lower(n.status)='met'),'[]'::jsonb),
    'allocated', COALESCE((SELECT jsonb_agg(DISTINCT COALESCE(nt.label,li.label,'Support')) FROM public.allocation_line_items li JOIN public.allocations a ON a.id=li.allocation_id AND a.organization_id=li.organization_id
       LEFT JOIN public.need_types nt ON nt.id=li.need_type_id WHERE li.beneficiary_id=b.id AND li.organization_id=b.organization_id AND (acct IS NULL OR a.donor_account_id=acct)),'[]'::jsonb),
    'needs_open', COALESCE((SELECT jsonb_agg(DISTINCT COALESCE(nt.label,'Support')) FROM public.beneficiary_needs n LEFT JOIN public.need_types nt ON nt.id=n.need_type_id
       WHERE n.beneficiary_id=b.id AND n.organization_id=b.organization_id AND lower(n.status)<>'met'),'[]'::jsonb),
    'monthly_cost', pkg.monthly_cost, 'currency', pkg.currency);
  RETURN res;
END $function$;
REVOKE ALL ON FUNCTION app_private.sponsor_profile_pack(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION app_private.sponsor_profile_pack(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_sponsor_profile_pack(_beneficiary uuid)
 RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public'
AS $$ SELECT app_private.sponsor_profile_pack(_beneficiary) $$;
REVOKE ALL ON FUNCTION public.get_sponsor_profile_pack(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_sponsor_profile_pack(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';