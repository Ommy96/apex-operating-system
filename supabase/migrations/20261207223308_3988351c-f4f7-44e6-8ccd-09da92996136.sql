ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS donor_name_display text NOT NULL DEFAULT 'first_name';
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_donor_name_display_check;
ALTER TABLE public.organizations ADD CONSTRAINT organizations_donor_name_display_check CHECK (donor_name_display IN ('first_name','full_name'));
UPDATE public.organizations SET donor_name_display='full_name' WHERE id='a0000000-0000-0000-0000-000000000001';

UPDATE public.beneficiaries SET hobbies_list = array_remove(array(SELECT trim(x) FROM unnest(string_to_array(hobbies, ',')) x), '')
 WHERE hobbies IS NOT NULL AND trim(hobbies)<>'' AND (hobbies_list IS NULL OR hobbies_list='{}');
UPDATE public.beneficiaries SET career_ambition = future_ambition
 WHERE future_ambition IS NOT NULL AND trim(future_ambition)<>'' AND (career_ambition IS NULL OR trim(career_ambition)='');

CREATE OR REPLACE FUNCTION app_private.donor_beneficiary_names(_account uuid)
RETURNS TABLE(beneficiary_id uuid, donor_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT app_private.donor_allowed(_account,'children') THEN RAISE EXCEPTION 'Donor access required'; END IF;
  RETURN QUERY
  SELECT DISTINCT b.id,
    CASE WHEN o.donor_name_display='full_name'
      THEN nullif(trim(regexp_replace(concat_ws(' ', b.first_name, b.middle_name, b.last_name), '\s+', ' ', 'g')), '')
      ELSE nullif(trim(b.first_name), '') END
  FROM public.sponsor_relationships sr
  JOIN public.donor_accounts a ON a.id=sr.donor_account_id AND a.organization_id=sr.organization_id
  JOIN public.organizations o ON o.id=a.organization_id
  JOIN public.beneficiaries b ON b.id=sr.beneficiary_id AND b.organization_id=a.organization_id
  WHERE sr.donor_account_id=_account AND lower(sr.status::text)='active' AND sr.ended_on IS NULL
    AND b.consent_given IS TRUE;
END $$;
REVOKE ALL ON FUNCTION app_private.donor_beneficiary_names(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.donor_beneficiary_names(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_donor_beneficiary_names(_account uuid)
RETURNS TABLE(beneficiary_id uuid, donor_name text)
LANGUAGE sql STABLE SET search_path=public AS $$ SELECT * FROM app_private.donor_beneficiary_names(_account) $$;
REVOKE ALL ON FUNCTION public.get_donor_beneficiary_names(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_donor_beneficiary_names(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';