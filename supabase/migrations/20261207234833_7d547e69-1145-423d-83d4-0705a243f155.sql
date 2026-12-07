CREATE OR REPLACE FUNCTION app_private.donor_period_report(_account uuid, _scope text, _target uuid, _start date, _end date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _org uuid; _role text; _money boolean; _lines boolean; _impact boolean; _child boolean; _min int := 5;
  _kids uuid[]; _progs uuid[]; _res jsonb; _name_mode text;
BEGIN
  IF _start IS NULL OR _end IS NULL OR _end < _start THEN RAISE EXCEPTION 'Choose a valid period'; END IF;
  IF NOT app_private.donor_allowed(_account,'impact_summary') THEN RAISE EXCEPTION 'Donor access required'; END IF;
  SELECT a.organization_id, lower(m.role) INTO _org, _role FROM donor_accounts a
    JOIN donor_account_members m ON m.donor_account_id=a.id AND m.organization_id=a.organization_id
   WHERE a.id=_account AND m.user_id=auth.uid() AND m.is_active AND lower(m.status)='active' AND m.deleted_at IS NULL LIMIT 1;
  _money  := app_private.donor_allowed(_account,'money_summary');
  _lines  := app_private.donor_allowed(_account,'money');
  _impact := _role IN ('owner','programme','viewer');
  _child  := _role IN ('owner','programme','finance');
  SELECT donor_name_display INTO _name_mode FROM organizations WHERE id=_org;

  SELECT coalesce(array_agg(DISTINCT sr.beneficiary_id),'{}') INTO _kids FROM sponsor_relationships sr
   WHERE sr.donor_account_id=_account AND sr.organization_id=_org AND lower(sr.status)='active' AND sr.ended_on IS NULL;
  SELECT coalesce(array_agg(DISTINCT bs.program_id),'{}') INTO _progs FROM beneficiary_services bs JOIN programs p ON p.id=bs.program_id AND p.deleted_at IS NULL
   WHERE bs.beneficiary_id = ANY(_kids) AND lower(coalesce(bs.status,''))='active';

  IF lower(_scope)='children' THEN
    IF NOT _child THEN RETURN '[]'::jsonb; END IF;
    RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',b.id,'name',
      CASE WHEN b.consent_given IS TRUE THEN CASE WHEN _name_mode='full_name'
        THEN nullif(trim(regexp_replace(concat_ws(' ',b.first_name,b.middle_name,b.last_name),'\s+',' ','g')),'') ELSE nullif(trim(b.first_name),'') END END) ORDER BY b.first_name)
      FROM beneficiaries b WHERE b.id = ANY(_kids)),'[]');
  ELSIF lower(_scope)='beneficiary' THEN
    IF NOT _child THEN RAISE EXCEPTION 'Your role cannot open reports about individual children'; END IF;
    IF NOT (_target = ANY(_kids)) THEN RAISE EXCEPTION 'This child is not in your active sponsorships'; END IF;
    _kids := ARRAY[_target];
  ELSIF lower(_scope)='programme' THEN
    IF NOT (_target = ANY(_progs)) THEN RAISE EXCEPTION 'This programme is not part of your portfolio'; END IF;
    _progs := ARRAY[_target];
    SELECT coalesce(array_agg(DISTINCT bs.beneficiary_id),'{}') INTO _kids FROM beneficiary_services bs
     WHERE bs.program_id=_target AND bs.beneficiary_id = ANY(_kids) AND lower(coalesce(bs.status,''))='active';
  ELSIF lower(_scope)<>'portfolio' THEN RAISE EXCEPTION 'Unknown report scope';
  END IF;

  _res := jsonb_build_object(
    'organization',(SELECT jsonb_build_object('name',o.name,'logo_url',o.logo_url) FROM organizations o WHERE o.id=_org),
    'donor_name',(SELECT donor_name FROM donor_accounts WHERE id=_account),
    'role',_role,'scope',lower(_scope),'period',jsonb_build_object('start',_start,'end',_end),'minimum_cell',_min,
    'sections',jsonb_build_object('money',_money,'line_items',_lines,'impact',CASE WHEN lower(_scope)='beneficiary' THEN _role IN ('owner','programme') ELSE _impact END));

  IF _money THEN
    _res := _res || jsonb_build_object('money', jsonb_build_object(
      'received', coalesce((SELECT jsonb_agg(x) FROM (
          SELECT d.completed_at::date date, d.amount, d.currency, d.fx_snapshot FROM donations d
           WHERE d.donor_account_id=_account AND lower(_scope)='portfolio' AND d.amount>0 AND lower(d.status) IN ('completed','succeeded','success','received')
          UNION ALL
          SELECT bd.donation_date, bd.amount_received, coalesce(bd.currency,'KES'), bd.fx_snapshot FROM beneficiary_donors bd
           WHERE bd.donor_account_id=_account AND bd.amount_received>0
             AND (lower(_scope)='portfolio' OR (lower(_scope)='beneficiary' AND bd.beneficiary_id=_kids[1]) OR (lower(_scope)='programme' AND bd.program_id=_progs[1]))
             AND NOT (lower(_scope)='portfolio' AND bd.donation_id IS NOT NULL AND EXISTS(SELECT 1 FROM donations d2 WHERE d2.id=bd.donation_id AND d2.donor_account_id=_account AND lower(d2.status) IN ('completed','succeeded','success','received')))
        ) x),'[]'),
      'allocated', coalesce((SELECT jsonb_agg(jsonb_build_object('date',a.allocated_at::date,'amount_native',a.amount_native,'native_currency',a.native_currency,'amount_base',a.amount_base,'base_currency',a.base_currency,'fx_snapshot',a.fx_snapshot,'status',a.status))
          FROM allocations a LEFT JOIN projects pj ON pj.id=a.project_id
         WHERE a.donor_account_id=_account AND lower(coalesce(a.status::text,'')) NOT IN ('cancelled','redirected','reversed','failed')
           AND (lower(_scope)='portfolio' OR (lower(_scope)='beneficiary' AND a.beneficiary_id=_kids[1]) OR (lower(_scope)='programme' AND (a.program_id=_progs[1] OR pj.program_id=_progs[1])))),'[]'),
      'spent_basis', CASE WHEN lower(_scope)='beneficiary' THEN 'child' ELSE 'programme_wide' END,
      'spent', coalesce((SELECT jsonb_agg(x) FROM (
          SELECT d.received_at::date date, d.monetary_value amount, coalesce(d.currency,'KES') currency, NULL::jsonb fx_snapshot,
                 initcap(replace(d.kind::text,'_',' ')) purpose,
                 CASE WHEN _lines THEN act.name END label, CASE WHEN _lines THEN d.quantity END quantity, CASE WHEN _lines THEN d.unit END unit, 'delivery' source
            FROM activity_disbursements d LEFT JOIN activities act ON act.id=d.activity_id
           WHERE d.organization_id=_org AND (
             (lower(_scope)='beneficiary' AND d.beneficiary_id=_kids[1]) OR
             (lower(_scope)<>'beneficiary' AND act.program_id = ANY(_progs)))
          UNION ALL
          SELECT f.transaction_date, f.amount, coalesce(f.currency,'KES'), NULL::jsonb, coalesce(nullif(f.funding_category,''),'General'),
                 CASE WHEN _lines THEN f.description END, NULL, NULL, 'expense'
            FROM financial_transactions f LEFT JOIN projects pj ON pj.id=f.project_id
           WHERE f.organization_id=_org AND lower(f.transaction_type)='expense' AND (
             (lower(_scope)='beneficiary' AND f.beneficiary_id=_kids[1]) OR
             (lower(_scope)<>'beneficiary' AND (f.program_id = ANY(_progs) OR pj.program_id = ANY(_progs))))
        ) x),'[]')));
  END IF;

  IF lower(_scope)='beneficiary' THEN
    _res := _res || jsonb_build_object('subject',(SELECT jsonb_build_object('id',b.id,'consented',b.consent_given IS TRUE,
        'name',CASE WHEN b.consent_given IS TRUE THEN CASE WHEN _name_mode='full_name' THEN nullif(trim(regexp_replace(concat_ws(' ',b.first_name,b.middle_name,b.last_name),'\s+',' ','g')),'') ELSE nullif(trim(b.first_name),'') END END,
        'first_name',CASE WHEN b.consent_given IS TRUE THEN nullif(trim(b.first_name),'') END,
        'photo_path',CASE WHEN b.consent_given IS TRUE AND _role IN ('owner','programme') THEN b.photo_url END) FROM beneficiaries b WHERE b.id=_kids[1]));
    IF _role IN ('owner','programme') THEN
      _res := _res || jsonb_build_object(
        'programmes', coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'enrolled',bs.enrolled_date,'exit',bs.exit_date,'status',bs.status,
             'joined_in_period', bs.enrolled_date BETWEEN _start AND _end, 'left_in_period', bs.exit_date BETWEEN _start AND _end) ORDER BY bs.enrolled_date)
           FROM beneficiary_services bs JOIN programs p ON p.id=bs.program_id AND p.deleted_at IS NULL
          WHERE bs.beneficiary_id=_kids[1] AND coalesce(bs.enrolled_date,_start) <= _end AND (bs.exit_date IS NULL OR bs.exit_date >= _start)),'[]'),
        'services', jsonb_build_object(
          'visits', coalesce((SELECT jsonb_agg(jsonb_build_object('kind',kind,'date',dt) ORDER BY dt) FROM (
              SELECT DISTINCT kind, dt FROM (
                SELECT 'Home visit' kind, h.visit_date::date dt FROM home_visits h WHERE h.beneficiary_id=_kids[1] AND h.deleted_at IS NULL
                UNION ALL SELECT 'School visit', s.visit_date::date FROM school_visits s WHERE s.beneficiary_id=_kids[1] AND s.deleted_at IS NULL
                UNION ALL SELECT CASE WHEN v.visit_type ILIKE '%home%' THEN 'Home visit' WHEN v.visit_type ILIKE '%school%' THEN 'School visit' ELSE 'Programme visit' END, v.visit_date FROM beneficiary_visitations v WHERE v.beneficiary_id=_kids[1]
                UNION ALL SELECT 'Programme visit', pv.visit_date FROM program_visits pv WHERE pv.beneficiary_id=_kids[1] OR pv.linked_child_id=_kids[1]
              ) u WHERE dt BETWEEN _start AND _end) d),'[]'),
          'activities', coalesce((SELECT jsonb_agg(jsonb_build_object('name',a.name,'date',coalesce(a.completed_at,a.scheduled_at,ap.arrival_at)::date) ORDER BY coalesce(a.completed_at,a.scheduled_at))
             FROM activity_participants ap JOIN activities a ON a.id=ap.activity_id
            WHERE ap.beneficiary_id=_kids[1] AND ap.attended AND coalesce(a.completed_at,a.scheduled_at,ap.arrival_at)::date BETWEEN _start AND _end),'[]'),
          'case_follow_ups', (SELECT count(*) FROM case_entries ce JOIN beneficiary_cases c ON c.id=ce.case_id
            WHERE ce.beneficiary_id=_kids[1] AND ce.deleted_at IS NULL AND c.deleted_at IS NULL AND NOT coalesce(c.is_sensitive,false) AND ce.entry_date BETWEEN _start AND _end)),
        'education', jsonb_build_object(
          'results', coalesce((SELECT jsonb_agg(jsonb_build_object('year',r.academic_year,'term',r.term,'grade',r.overall_grade,'marks',r.total_marks,'out_of',r.out_of,'recorded',r.created_at::date,'in_period',r.created_at::date BETWEEN _start AND _end) ORDER BY r.academic_year, r.created_at)
             FROM beneficiary_academics r WHERE r.beneficiary_id=_kids[1] AND r.created_at::date <= _end),'[]'),
          'progression', coalesce((SELECT jsonb_agg(jsonb_build_object('date',ph.progression_date::date,'from',concat_ws(' ',ph.previous_academic_level,ph.previous_grade),'to',concat_ws(' ',ph.new_academic_level,ph.new_grade),'repeating',ph.is_repeating) ORDER BY ph.progression_date)
             FROM beneficiary_progression_history ph WHERE ph.beneficiary_id=_kids[1] AND ph.progression_date::date BETWEEN _start AND _end),'[]'),
          'attendance', (SELECT round(avg(s.attendance_rate)) FROM school_visits s WHERE s.beneficiary_id=_kids[1] AND s.deleted_at IS NULL AND s.attendance_rate IS NOT NULL AND s.visit_date::date BETWEEN _start AND _end)),
        'needs', jsonb_build_object(
          'met', coalesce((SELECT jsonb_agg(jsonb_build_object('label',coalesce(nt.label,'Need'),'amount',coalesce(n.funded_amount,n.estimated_cost),'currency',coalesce(n.currency,'KES'),'date',n.updated_at::date))
             FROM beneficiary_needs n LEFT JOIN need_types nt ON nt.id=n.need_type_id WHERE n.beneficiary_id=_kids[1] AND lower(n.status)='met' AND n.updated_at::date BETWEEN _start AND _end),'[]'),
          'open', coalesce((SELECT jsonb_agg(jsonb_build_object('label',coalesce(nt.label,'Need'),'amount',n.estimated_cost,'currency',coalesce(n.currency,'KES')))
             FROM beneficiary_needs n LEFT JOIN need_types nt ON nt.id=n.need_type_id WHERE n.beneficiary_id=_kids[1] AND lower(n.status)<>'met'),'[]')),
        'shared', jsonb_build_object(
          'updates', coalesce((SELECT jsonb_agg(jsonb_build_object('title',coalesce(nullif(su.title,''),'Update'),'date',su.approved_at::date) ORDER BY su.approved_at)
             FROM sponsorship_updates su WHERE su.beneficiary_id=_kids[1] AND su.visible_to_donor AND su.approved_at IS NOT NULL AND su.deleted_at IS NULL
               AND (su.donor_account_id IS NULL OR su.donor_account_id=_account) AND su.approved_at::date BETWEEN _start AND _end),'[]'),
          'documents', coalesce((SELECT jsonb_agg(jsonb_build_object('title',u.document_name,'date',u.shared_at::date) ORDER BY u.shared_at)
             FROM beneficiary_uploads u WHERE u.beneficiary_id=_kids[1] AND u.share_with_sponsor AND u.shared_at::date BETWEEN _start AND _end),'[]')));
    END IF;
    RETURN _res;
  END IF;

  _res := _res || jsonb_build_object(
    'programmes', coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'children',
        (SELECT CASE WHEN count(DISTINCT bs.beneficiary_id) >= _min THEN count(DISTINCT bs.beneficiary_id) END FROM beneficiary_services bs WHERE bs.program_id=p.id AND bs.beneficiary_id = ANY(_kids) AND lower(coalesce(bs.status,''))='active')) ORDER BY p.name)
       FROM programs p WHERE p.id = ANY(_progs)),'[]'));

  IF _impact THEN
    _res := _res || jsonb_build_object(
      'reach', (WITH r AS (
          SELECT DISTINCT ON (bs.beneficiary_id) bs.beneficiary_id, bs.enrolled_date, bs.exit_date, lower(coalesce(b.gender::text,'')) g,
                 CASE WHEN b.date_of_birth IS NULL THEN 'Not recorded' WHEN age(_end,b.date_of_birth) < interval '6 years' THEN '0–5'
                      WHEN age(_end,b.date_of_birth) < interval '13 years' THEN '6–12' WHEN age(_end,b.date_of_birth) < interval '18 years' THEN '13–17' ELSE '18+' END ag
            FROM beneficiary_services bs JOIN beneficiaries b ON b.id=bs.beneficiary_id AND b.deleted_at IS NULL
           WHERE bs.program_id = ANY(_progs) AND coalesce(bs.enrolled_date,_start) <= _end AND (bs.exit_date IS NULL OR bs.exit_date >= _start)
           ORDER BY bs.beneficiary_id, bs.enrolled_date)
        SELECT jsonb_build_object(
          'reached', (SELECT CASE WHEN count(*)>=_min THEN count(*) END FROM r),
          'new', (SELECT CASE WHEN count(*)>=_min THEN count(*) END FROM r WHERE enrolled_date BETWEEN _start AND _end),
          'exits', (SELECT CASE WHEN count(*)>=_min THEN count(*) END FROM r WHERE exit_date BETWEEN _start AND _end),
          'gender', coalesce((SELECT jsonb_agg(jsonb_build_object('label',l,'n',CASE WHEN n>=_min THEN n END) ORDER BY l) FROM (SELECT CASE WHEN g IN ('male','female') THEN initcap(g) WHEN g='' THEN 'Not recorded' ELSE 'Other' END l, count(*) n FROM r GROUP BY 1) x),'[]'),
          'age', coalesce((SELECT jsonb_agg(jsonb_build_object('label',ag,'n',CASE WHEN n>=_min THEN n END) ORDER BY ag) FROM (SELECT ag, count(*) n FROM r GROUP BY 1) x),'[]'))),
      'activities', jsonb_build_object(
        'held', (SELECT count(*) FROM activities a WHERE a.program_id = ANY(_progs) AND a.completed_at::date BETWEEN _start AND _end),
        'attendance', (SELECT count(*) FROM activity_participants ap JOIN activities a ON a.id=ap.activity_id WHERE a.program_id = ANY(_progs) AND ap.attended AND a.completed_at::date BETWEEN _start AND _end),
        'visits', (SELECT count(*) FROM (SELECT DISTINCT bid, kind, dt FROM (
            SELECT h.beneficiary_id bid, 'home' kind, h.visit_date::date dt FROM home_visits h WHERE h.deleted_at IS NULL
            UNION ALL SELECT s.beneficiary_id, 'school', s.visit_date::date FROM school_visits s WHERE s.deleted_at IS NULL
            UNION ALL SELECT pv.beneficiary_id, 'programme', pv.visit_date FROM program_visits pv WHERE pv.program_id = ANY(_progs)) u
          WHERE dt BETWEEN _start AND _end AND bid IN (SELECT bs.beneficiary_id FROM beneficiary_services bs WHERE bs.program_id = ANY(_progs) AND lower(coalesce(bs.status,''))='active')) v)),
      'results', coalesce((SELECT jsonb_agg(jsonb_build_object('name',s.snapshot->>'name','current',s.snapshot->'current','target',s.snapshot->'target','unit',s.snapshot->>'unit','start',s.period_start,'end',s.period_end) ORDER BY s.snapshot->>'name')
         FROM indicator_reporting_snapshots s
        WHERE s.organization_id=_org AND (s.snapshot->>'donor_shareable')::boolean AND s.period_start <= _end AND s.period_end >= _start
          AND EXISTS(SELECT 1 FROM unnest(_progs) pid WHERE s.snapshot->'program_ids' @> jsonb_build_array(pid))
          AND NOT EXISTS(SELECT 1 FROM indicator_reporting_snapshots nw WHERE nw.indicator_id=s.indicator_id AND nw.period_start=s.period_start AND nw.period_end=s.period_end AND nw.version>s.version)
          AND (s.snapshot->>'numerator')::numeric>=5 AND ((s.snapshot->>'denominator')::numeric=1 OR ((s.snapshot->>'denominator')::numeric>=5 AND (s.snapshot->>'denominator')::numeric-(s.snapshot->>'numerator')::numeric>=5))),'[]'),
      'stories', coalesce((SELECT jsonb_agg(jsonb_build_object('title',st.title,'date',st.published_at::date) ORDER BY st.published_at)
         FROM impact_stories st WHERE st.program_id = ANY(_progs) AND lower(coalesce(st.status,''))='published' AND st.deleted_at IS NULL AND st.published_at::date BETWEEN _start AND _end),'[]'),
      'updates_count', (SELECT count(*) FROM sponsorship_updates su WHERE su.beneficiary_id = ANY(_kids) AND su.visible_to_donor AND su.approved_at IS NOT NULL AND su.deleted_at IS NULL
         AND (su.donor_account_id IS NULL OR su.donor_account_id=_account) AND su.approved_at::date BETWEEN _start AND _end));
  END IF;

  IF _money AND lower(_scope)='portfolio' THEN
    _res := _res || jsonb_build_object('programme_money', coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,
        'received',(SELECT coalesce(jsonb_agg(jsonb_build_object('date',bd.donation_date,'amount',bd.amount_received,'currency',coalesce(bd.currency,'KES'),'fx_snapshot',bd.fx_snapshot)),'[]') FROM beneficiary_donors bd WHERE bd.donor_account_id=_account AND bd.program_id=p.id AND bd.amount_received>0),
        'allocated',(SELECT coalesce(jsonb_agg(jsonb_build_object('date',a.allocated_at::date,'amount_native',a.amount_native,'native_currency',a.native_currency,'amount_base',a.amount_base,'base_currency',a.base_currency,'fx_snapshot',a.fx_snapshot,'status',a.status)),'[]')
           FROM allocations a LEFT JOIN projects pj ON pj.id=a.project_id WHERE a.donor_account_id=_account AND (a.program_id=p.id OR pj.program_id=p.id) AND lower(coalesce(a.status::text,'')) NOT IN ('cancelled','redirected','reversed','failed')),
        'spent',(SELECT coalesce(jsonb_agg(jsonb_build_object('date',x.dt,'amount',x.amt,'currency',x.cur)),'[]') FROM (
            SELECT d.received_at::date dt, d.monetary_value amt, coalesce(d.currency,'KES') cur FROM activity_disbursements d JOIN activities act ON act.id=d.activity_id WHERE act.program_id=p.id AND d.monetary_value>0
            UNION ALL SELECT f.transaction_date, f.amount, coalesce(f.currency,'KES') FROM financial_transactions f LEFT JOIN projects pj ON pj.id=f.project_id WHERE lower(f.transaction_type)='expense' AND (f.program_id=p.id OR pj.program_id=p.id)) x)
      )) FROM programs p WHERE p.id = ANY(_progs)),'[]'));
  END IF;
  RETURN _res;
END $$;

REVOKE ALL ON FUNCTION app_private.donor_period_report(uuid,text,uuid,date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.donor_period_report(uuid,text,uuid,date,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_donor_period_report(_account uuid, _scope text, _target uuid, _start date, _end date)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT app_private.donor_period_report(_account,_scope,_target,_start,_end) $$;
REVOKE ALL ON FUNCTION public.get_donor_period_report(uuid,text,uuid,date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_donor_period_report(uuid,text,uuid,date,date) TO authenticated;

NOTIFY pgrst, 'reload schema';