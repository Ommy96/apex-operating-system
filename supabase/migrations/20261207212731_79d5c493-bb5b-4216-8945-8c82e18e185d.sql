CREATE OR REPLACE FUNCTION app_private.donor_institution_overview(_account uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _org uuid; _money boolean; _year int := extract(year from now())::int; _min int := 5; _res jsonb;
BEGIN
  IF NOT app_private.donor_allowed(_account,'impact_summary') THEN RAISE EXCEPTION 'Donor access required'; END IF;
  SELECT organization_id INTO _org FROM donor_accounts WHERE id=_account;
  _money := app_private.donor_allowed(_account,'money_summary');
  WITH kids AS (
    SELECT DISTINCT sr.beneficiary_id id FROM sponsor_relationships sr
    WHERE sr.donor_account_id=_account AND sr.organization_id=_org AND lower(sr.status)='active' AND sr.ended_on IS NULL),
  svc AS (
    SELECT DISTINCT bs.beneficiary_id, bs.program_id FROM beneficiary_services bs JOIN kids k ON k.id=bs.beneficiary_id
    WHERE bs.program_id IS NOT NULL AND lower(coalesce(bs.status,''))='active'),
  progs AS (
    SELECT p.id, p.name, p.description, count(DISTINCT s.beneficiary_id) children,
      greatest(
        (SELECT max(coalesce(su.approved_at, su.created_at)) FROM sponsorship_updates su JOIN svc s2 ON s2.beneficiary_id=su.beneficiary_id AND s2.program_id=p.id WHERE su.visible_to_donor AND su.approved_at IS NOT NULL AND su.deleted_at IS NULL),
        (SELECT max(st.published_at) FROM impact_stories st WHERE st.program_id=p.id AND lower(coalesce(st.status,''))='published' AND st.deleted_at IS NULL)) last_update,
      CASE WHEN _money THEN (SELECT jsonb_agg(jsonb_build_object('currency',c,'amount',amt)) FROM (SELECT a.base_currency c, sum(a.amount_base) amt FROM allocations a LEFT JOIN projects pj ON pj.id=a.project_id
         WHERE a.donor_account_id=_account AND (a.program_id=p.id OR pj.program_id=p.id) AND lower(coalesce(a.status,'')) NOT IN ('reversed','cancelled','failed') GROUP BY 1) x) END allocated,
      CASE WHEN _money THEN (SELECT jsonb_agg(jsonb_build_object('currency',c,'amount',amt)) FROM (SELECT coalesce(bd.currency,'KES') c, sum(bd.amount_received) amt FROM beneficiary_donors bd
         WHERE bd.donor_account_id=_account AND bd.program_id=p.id AND bd.amount_received > 0 GROUP BY 1) x) END received
    FROM programs p JOIN svc s ON s.program_id=p.id WHERE p.deleted_at IS NULL GROUP BY p.id),
  areas AS (SELECT coalesce(nullif(trim(b.county),''),'Not recorded') area, count(*) n FROM kids k JOIN beneficiaries b ON b.id=k.id GROUP BY 1),
  safe AS (SELECT area, n FROM areas WHERE area<>'Not recorded' AND n>=_min),
  other AS (SELECT coalesce(sum(n),0) n FROM areas WHERE area='Not recorded' OR n<_min),
  visits AS (
    SELECT (SELECT count(*) FROM home_visits h JOIN kids k ON k.id=h.beneficiary_id WHERE h.deleted_at IS NULL AND extract(year from h.visit_date)=_year)
         + (SELECT count(*) FROM school_visits v JOIN kids k ON k.id=v.beneficiary_id WHERE v.deleted_at IS NULL AND extract(year from v.visit_date)=_year) n),
  att AS (SELECT avg(v.attendance_rate) r, count(DISTINCT v.beneficiary_id) n FROM school_visits v JOIN kids k ON k.id=v.beneficiary_id WHERE v.deleted_at IS NULL AND v.attendance_rate IS NOT NULL AND extract(year from v.visit_date)=_year)
  SELECT jsonb_build_object(
    'year',_year, 'minimum_cell',_min, 'money_visible',_money,
    'children',(SELECT count(*) FROM kids),
    'programmes',coalesce((SELECT jsonb_agg(to_jsonb(progs) ORDER BY children DESC) FROM progs),'[]'),
    'visits',(SELECT n FROM visits),
    'attendance',(SELECT CASE WHEN n>=_min THEN round(r)::int END FROM att),
    'attendance_children',(SELECT n FROM att),
    'reach',coalesce((SELECT jsonb_agg(jsonb_build_object('area',area,'children',n) ORDER BY n DESC) FROM safe),'[]'),
    'reach_other',(SELECT CASE WHEN n>=_min THEN n END FROM other),
    'reach_hidden',(SELECT n>0 AND n<_min FROM other),
    'badges',(SELECT jsonb_build_object(
       'registration', o.registration_number IS NOT NULL AND o.incorporation_cert_url IS NOT NULL,
       'ngo_board', o.ngo_board_cert_url IS NOT NULL, 'ngo_board_expiry', o.ngo_board_cert_expiry,
       'pbo', o.pbo_cert_url IS NOT NULL, 'pbo_expiry', o.pbo_expiry,
       'tax_exemption', o.kra_exemption_cert_url IS NOT NULL, 'tax_exemption_expiry', o.kra_exemption_expiry) FROM organizations o WHERE o.id=_org),
    'reports',coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'status',r.status,'period_end',r.period_end) ORDER BY r.period_end DESC)
       FROM donor_report_packs r WHERE r.organization_id=_org AND r.deleted_at IS NULL
       AND (r.program_id IS NULL OR r.program_id IN (SELECT id FROM progs))),'[]')
  ) INTO _res;
  RETURN _res;
END $$;
REVOKE ALL ON FUNCTION app_private.donor_institution_overview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.donor_institution_overview(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.get_donor_institution_overview(_account uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT app_private.donor_institution_overview(_account) $$;
REVOKE ALL ON FUNCTION public.get_donor_institution_overview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_donor_institution_overview(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';