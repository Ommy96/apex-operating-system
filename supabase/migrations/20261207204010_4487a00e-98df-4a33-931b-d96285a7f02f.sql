REVOKE ALL ON public.donor_account_members FROM anon;
REVOKE SELECT ON public.donor_account_members FROM authenticated;
CREATE INDEX donor_members_org_idx ON public.donor_account_members(organization_id);
CREATE INDEX donor_members_user_idx ON public.donor_account_members(user_id) WHERE is_active AND deleted_at IS NULL;
CREATE INDEX beneficiary_donor_donation_idx ON public.beneficiary_donors(donation_id);
NOTIFY pgrst, 'reload schema';