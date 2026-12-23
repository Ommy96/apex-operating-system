-- ============ helpers ============
create or replace function app_private.explore_safe_date(_v text) returns date
language plpgsql immutable set search_path = public as $fn$
begin
  if _v is null or _v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' then return null; end if;
  return left(_v, 10)::date;
exception when others then return null;
end $fn$;

create or replace function app_private.explore_registry() returns jsonb
language sql immutable set search_path = public as $fn$
select $json$[
 {"key":"beneficiaries","label":"Beneficiaries","description":"Everyone registered with your organisation.","grain":"One row per beneficiary","source":"core",
  "src":"public.beneficiaries t","cond":"t.deleted_at is null","org":"t.organization_id","id":"t.id","date":"t.created_at","ben":"t.id","hh":"t.household_id","people":"beneficiary",
  "fields":[
   {"key":"status","label":"Status","type":"category","expr":"t.status"},
   {"key":"beneficiary_type","label":"Beneficiary type","type":"category","expr":"t.beneficiary_type"},
   {"key":"lifecycle_stage","label":"Lifecycle stage","type":"category","expr":"t.lifecycle_stage"},
   {"key":"care_arrangement","label":"Care arrangement","type":"category","expr":"t.care_arrangement"},
   {"key":"family_status","label":"Family status","type":"category","expr":"t.family_status"},
   {"key":"academic_level","label":"Academic level","type":"category","expr":"t.academic_level"},
   {"key":"grade","label":"Grade / class","type":"category","expr":"t.grade"},
   {"key":"institution_name","label":"School / institution","type":"text","expr":"t.institution_name"},
   {"key":"marital_status","label":"Marital status","type":"category","expr":"t.marital_status"},
   {"key":"employment_status","label":"Employment status","type":"category","expr":"t.employment_status"},
   {"key":"religion","label":"Religion","type":"category","expr":"t.religion"},
   {"key":"registration_source","label":"Registration source","type":"category","expr":"t.registration_source"},
   {"key":"household_size","label":"Household size","type":"number","expr":"t.household_size"},
   {"key":"number_of_children","label":"Number of children","type":"number","expr":"t.number_of_children"},
   {"key":"consent_given","label":"Consent given","type":"yesno","expr":"t.consent_given"},
   {"key":"has_special_needs","label":"Has special needs","type":"yesno","expr":"t.has_special_needs"},
   {"key":"date_of_birth","label":"Date of birth","type":"date","expr":"t.date_of_birth"},
   {"key":"primary_need","label":"Primary need","type":"category","expr":"t.primary_need"}
  ]},
 {"key":"households","label":"Households","description":"Family units that beneficiaries belong to.","grain":"One row per household","source":"core",
  "src":"public.households t","cond":"t.deleted_at is null","org":"t.organization_id","id":"t.id","date":"t.created_at","county":"t.county","sub_county":"t.sub_county","people":"household",
  "fields":[
   {"key":"household_size","label":"Household size","type":"number","expr":"t.household_size"},
   {"key":"member_count","label":"Registered members","type":"number","expr":"t.member_count"},
   {"key":"vulnerability_score","label":"Vulnerability score","type":"number","expr":"t.vulnerability_score"},
   {"key":"village","label":"Village","type":"text","expr":"t.village"}
  ]},
 {"key":"enrolments","label":"Programme enrolments","description":"Each time a beneficiary is enrolled in a programme or project.","grain":"One row per enrolment","source":"core",
  "src":"public.beneficiary_services t","cond":"true","org":"t.organization_id","id":"t.id","date":"t.enrolled_date","ben":"t.beneficiary_id","prog":"t.program_id","proj":"t.project_id","people":"beneficiary",
  "fields":[
   {"key":"status","label":"Enrolment status","type":"category","expr":"t.status"},
   {"key":"sponsorship_status","label":"Sponsorship status","type":"category","expr":"t.sponsorship_status"},
   {"key":"exit_date","label":"Exit date","type":"date","expr":"t.exit_date"},
   {"key":"exited","label":"Has exited","type":"yesno","expr":"(t.exit_date is not null)"}
  ]},
 {"key":"attendance","label":"Activity attendance","description":"Who was expected at each activity and whether they attended.","grain":"One row per attendance record","source":"core",
  "src":"public.activity_participants t join public.activities a on a.id = t.activity_id","cond":"true","org":"t.organization_id","id":"t.id","date":"coalesce(a.completed_at, a.scheduled_at)","ben":"t.beneficiary_id","prog":"a.program_id","proj":"a.project_id","people":"beneficiary",
  "fields":[
   {"key":"attended","label":"Attended","type":"yesno","expr":"t.attended"},
   {"key":"activity","label":"Activity","type":"category","expr":"a.name"},
   {"key":"activity_type","label":"Activity type","type":"category","expr":"a.type"},
   {"key":"activity_status","label":"Activity status","type":"category","expr":"a.status"}
  ]},
 {"key":"activities","label":"Activities","description":"Events and sessions run under your projects.","grain":"One row per activity","source":"core",
  "src":"public.activities t","cond":"true","org":"t.organization_id","id":"t.id","date":"coalesce(t.completed_at, t.scheduled_at)","prog":"t.program_id","proj":"t.project_id","county":"t.county","sub_county":"t.sub_county",
  "fields":[
   {"key":"type","label":"Activity type","type":"category","expr":"t.type"},
   {"key":"status","label":"Status","type":"category","expr":"t.status"},
   {"key":"name","label":"Activity name","type":"text","expr":"t.name"}
  ]},
 {"key":"academics","label":"Academic performance","description":"Term results recorded for learners.","grain":"One row per learner per term","source":"core",
  "src":"public.beneficiary_academics t","cond":"true","org":"t.organization_id","id":"t.id","date":"t.created_at","ben":"t.beneficiary_id","people":"beneficiary",
  "fields":[
   {"key":"academic_year","label":"Academic year","type":"category","expr":"t.academic_year"},
   {"key":"term","label":"Term","type":"category","expr":"t.term"},
   {"key":"overall_grade","label":"Overall grade","type":"category","expr":"t.overall_grade"},
   {"key":"total_marks","label":"Total marks","type":"number","expr":"t.total_marks"},
   {"key":"percentage","label":"Marks (%)","type":"number","expr":"(case when t.out_of > 0 then round(100.0 * t.total_marks / t.out_of, 1) end)"},
   {"key":"position","label":"Class position","type":"number","expr":"t.position"}
  ]},
 {"key":"school_visits","label":"School visits","description":"Visits to a learner's school, with attendance and results.","grain":"One row per school visit","source":"core",
  "src":"public.school_visits t","cond":"t.deleted_at is null","org":"t.organization_id","id":"t.id","date":"t.visit_date","ben":"t.beneficiary_id","people":"beneficiary",
  "fields":[
   {"key":"attendance_rate","label":"School attendance rate (%)","type":"number","expr":"t.attendance_rate"},
   {"key":"academic_average","label":"Academic average","type":"number","expr":"t.academic_average"},
   {"key":"current_grade","label":"Current grade","type":"category","expr":"t.current_grade"},
   {"key":"follow_up_needed","label":"Follow-up needed","type":"yesno","expr":"t.follow_up_needed"}
  ]},
 {"key":"home_visits","label":"Home visits","description":"Visits to a beneficiary's home.","grain":"One row per home visit","source":"core",
  "src":"public.home_visits t","cond":"t.deleted_at is null","org":"t.organization_id","id":"t.id","date":"t.visit_date","ben":"t.beneficiary_id","hh":"t.household_id","people":"beneficiary",
  "fields":[
   {"key":"living_conditions","label":"Living conditions","type":"category","expr":"t.living_conditions"},
   {"key":"health_status","label":"Health status","type":"category","expr":"t.health_status"},
   {"key":"follow_up_needed","label":"Follow-up needed","type":"yesno","expr":"t.follow_up_needed"}
  ]},
 {"key":"vulnerability","label":"Vulnerability assessments","description":"Latest reviewed assessment per subject and category. Health and safeguarding assessments are not included.","grain":"One row per current assessment","source":"core",
  "src":"public.vulnerability_assessments t","cond":"t.deleted_at is null and lower(coalesce(t.sensitivity,'standard')) = 'standard' and not exists (select 1 from public.vulnerability_assessments nx where nx.previous_version_id = t.id)","org":"t.organization_id","id":"t.id","date":"t.created_at","ben":"t.beneficiary_id","hh":"t.household_id","people":"beneficiary",
  "fields":[
   {"key":"category","label":"Category","type":"category","expr":"t.category_label"},
   {"key":"severity","label":"Severity","type":"category","expr":"t.severity"},
   {"key":"review_decision","label":"Review decision","type":"category","expr":"t.review_decision"},
   {"key":"subject_kind","label":"Assessed subject","type":"category","expr":"t.subject_kind"},
   {"key":"score","label":"Score","type":"number","expr":"t.score"},
   {"key":"next_review_date","label":"Next review date","type":"date","expr":"t.next_review_date"}
  ]},
 {"key":"needs","label":"Needs","description":"Needs recorded for each beneficiary and whether they are met.","grain":"One row per beneficiary need","source":"core",
  "src":"public.beneficiary_needs t left join public.need_types nt on nt.id = t.need_type_id","cond":"true","org":"t.organization_id","id":"t.id","date":"t.created_at","ben":"t.beneficiary_id","people":"beneficiary",
  "fields":[
   {"key":"need_type","label":"Need type","type":"category","expr":"nt.label"},
   {"key":"status","label":"Status","type":"category","expr":"t.status"},
   {"key":"priority","label":"Priority","type":"category","expr":"t.priority"},
   {"key":"verified","label":"Verified","type":"yesno","expr":"(t.verified_at is not null)"}
  ]},
 {"key":"distributions","label":"Distributions","description":"Items given out, by quantity.","grain":"One row per item given","source":"core",
  "src":"public.distributions t","cond":"t.deleted_at is null","org":"t.organization_id","id":"t.id","date":"t.distribution_date","ben":"t.beneficiary_id","hh":"t.household_id","prog":"t.program_id","proj":"t.project_id","people":"beneficiary",
  "fields":[
   {"key":"item","label":"Item","type":"category","expr":"t.item_description"},
   {"key":"quantity","label":"Quantity","type":"number","expr":"t.quantity"},
   {"key":"unit","label":"Unit","type":"category","expr":"t.unit"},
   {"key":"distribution_type","label":"Distribution type","type":"category","expr":"t.distribution_type"},
   {"key":"status","label":"Status","type":"category","expr":"t.status"}
  ]},
 {"key":"cases","label":"Cases","description":"Ongoing situations being followed up. Sensitive cases are not included.","grain":"One row per case","source":"core",
  "src":"public.beneficiary_cases t","cond":"t.deleted_at is null and coalesce(t.is_sensitive, false) = false","org":"t.organization_id","id":"t.id","date":"t.opened_date","ben":"t.beneficiary_id","prog":"t.program_id","people":"beneficiary",
  "fields":[
   {"key":"case_type","label":"Case type","type":"category","expr":"t.case_type"},
   {"key":"case_status","label":"Status","type":"category","expr":"t.case_status"},
   {"key":"priority","label":"Priority","type":"category","expr":"t.priority"},
   {"key":"closure_reason","label":"Closure reason","type":"category","expr":"t.closure_reason"},
   {"key":"closed","label":"Closed","type":"yesno","expr":"(t.closed_date is not null)"}
  ]},
 {"key":"complaints","label":"Complaints and feedback","description":"Feedback received and how it was handled.","grain":"One row per complaint","source":"core",
  "src":"public.complaints t","cond":"t.deleted_at is null","org":"t.organization_id","id":"t.id","date":"t.created_at","ben":"t.beneficiary_id","people":"beneficiary",
  "fields":[
   {"key":"category","label":"Category","type":"category","expr":"t.category"},
   {"key":"status","label":"Status","type":"category","expr":"t.status"},
   {"key":"priority","label":"Priority","type":"category","expr":"t.priority"},
   {"key":"is_anonymous","label":"Anonymous","type":"yesno","expr":"t.is_anonymous"},
   {"key":"resolved","label":"Resolved","type":"yesno","expr":"(t.resolved_at is not null)"}
  ]},
 {"key":"tasks","label":"Tasks","description":"Staff actions and their progress. Sensitive tasks are not included.","grain":"One row per task","source":"core",
  "src":"public.staff_tasks t","cond":"coalesce(t.is_sensitive, false) = false","org":"t.organization_id","id":"t.id","date":"t.created_at","prog":"t.program_id","proj":"t.project_id",
  "fields":[
   {"key":"status","label":"Status","type":"category","expr":"t.status"},
   {"key":"priority","label":"Priority","type":"category","expr":"t.priority"},
   {"key":"completed","label":"Completed","type":"yesno","expr":"(t.completed_at is not null)"},
   {"key":"overdue","label":"Overdue","type":"yesno","expr":"(t.completed_at is null and t.due_date < current_date)"},
   {"key":"due_date","label":"Due date","type":"date","expr":"t.due_date"}
  ]},
 {"key":"indicator_values","label":"Indicator results","description":"Values recorded against your indicators for each period.","grain":"One row per indicator value","source":"core",
  "src":"public.indicator_values t join public.indicators i on i.id = t.indicator_id","cond":"i.deleted_at is null","org":"i.organization_id","id":"t.id","date":"t.period_end",
  "fields":[
   {"key":"indicator","label":"Indicator","type":"category","expr":"i.name"},
   {"key":"level","label":"Level","type":"category","expr":"i.level"},
   {"key":"disaggregation_value","label":"Disaggregation","type":"category","expr":"t.disaggregation_value"},
   {"key":"actual_value","label":"Actual value","type":"number","expr":"t.actual_value"}
  ]}
]$json$::jsonb
$fn$;

create or replace function app_private.explore_dataset(_org uuid, _key text) returns jsonb
language plpgsql stable set search_path = public as $fn$
declare ds jsonb; fid uuid; f record; fields jsonb := '[]'::jsonb; typ text; e text; cf jsonb; nm text; lbl text; desc_ text; prog uuid;
begin
  if _key is null then return null; end if;
  if _key like 'form:%' then
    begin fid := substr(_key, 6)::uuid; exception when others then return null; end;
    select m.name, m.description into lbl, desc_ from public.me_forms m where m.id = fid and m.organization_id = _org and m.deleted_at is null;
    if not found then return null; end if;
    for f in select field_key, field_label, field_type from public.me_form_fields where form_id = fid and organization_id = _org order by display_order loop
      typ := case lower(f.field_type) when 'number' then 'number' when 'decimal' then 'number' when 'scale' then 'number' when 'calculated' then 'number'
               when 'boolean' then 'yesno' when 'select' then 'category' when 'multiselect' then 'multi' when 'date' then 'date' when 'datetime' then 'date'
               when 'text' then 'text' when 'textarea' then 'text' when 'location' then 'text' else null end;
      continue when typ is null or f.field_key is null;
      e := case typ
        when 'number' then format('(case when (t.data->>%1$L) ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (t.data->>%1$L)::numeric end)', f.field_key)
        when 'yesno' then format('(case when lower(t.data->>%1$L) in (''true'',''yes'',''1'') then true when lower(t.data->>%1$L) in (''false'',''no'',''0'') then false end)', f.field_key)
        when 'date' then format('app_private.explore_safe_date(t.data->>%L)', f.field_key)
        when 'multi' then format('(t.data->%L)', f.field_key)
        else format('(t.data->>%L)', f.field_key) end;
      fields := fields || jsonb_build_object('key', f.field_key, 'label', coalesce(nullif(f.field_label,''), f.field_key), 'type', typ, 'expr', e);
    end loop;
    return jsonb_build_object('key', _key, 'label', lbl, 'description', coalesce(nullif(desc_,''), 'Submissions to this M&E form.'), 'grain', 'One row per submission', 'source', 'form',
      'src', 'public.me_form_submissions t', 'cond', format('t.form_id = %L::uuid and t.deleted_at is null', fid), 'org', 't.organization_id', 'id', 't.id',
      'date', 't.submission_date', 'ben', 't.beneficiary_ids[1]', 'hh', 't.household_id', 'prog', 't.program_id', 'proj', 't.project_id',
      'county', 't.location_county', 'sub_county', 't.location_sub_county', 'people', 'beneficiary', 'fields', fields);
  elsif _key like 'survey:%' then
    begin fid := substr(_key, 8)::uuid; exception when others then return null; end;
    select s.title, s.description into lbl, desc_ from public.surveys s where s.id = fid and s.organization_id = _org;
    if not found then return null; end if;
    for f in select id, question_text, question_type from public.survey_questions where survey_id = fid order by sort_order loop
      typ := case lower(f.question_type) when 'number' then 'number' when 'rating' then 'number' when 'scale' then 'number' when 'yes_no' then 'yesno'
               when 'single_choice' then 'category' when 'date' then 'date' when 'text' then 'text' else null end;
      continue when typ is null;
      e := case typ
        when 'number' then format('(select coalesce(sa.answer_number, case when sa.answer_text ~ ''^-?[0-9]+(\.[0-9]+)?$'' then sa.answer_text::numeric end) from public.survey_answers sa where sa.response_id = t.id and sa.question_id = %L::uuid limit 1)', f.id)
        when 'yesno' then format('(select case when lower(sa.answer_text) in (''true'',''yes'',''1'') then true when lower(sa.answer_text) in (''false'',''no'',''0'') then false end from public.survey_answers sa where sa.response_id = t.id and sa.question_id = %L::uuid limit 1)', f.id)
        when 'date' then format('(select app_private.explore_safe_date(sa.answer_text) from public.survey_answers sa where sa.response_id = t.id and sa.question_id = %L::uuid limit 1)', f.id)
        else format('(select sa.answer_text from public.survey_answers sa where sa.response_id = t.id and sa.question_id = %L::uuid limit 1)', f.id) end;
      fields := fields || jsonb_build_object('key', f.id::text, 'label', f.question_text, 'type', typ, 'expr', e);
    end loop;
    return jsonb_build_object('key', _key, 'label', lbl, 'description', coalesce(nullif(desc_,''), 'Responses to this survey.'), 'grain', 'One row per response', 'source', 'survey',
      'src', 'public.survey_responses t join public.surveys sv on sv.id = t.survey_id', 'cond', format('t.survey_id = %L::uuid', fid), 'org', 'sv.organization_id', 'id', 't.id',
      'date', 't.submitted_at', 'ben', 't.beneficiary_id', 'prog', 'sv.program_id', 'proj', 'sv.project_id', 'people', 'beneficiary', 'fields', fields);
  end if;

  select d into ds from jsonb_array_elements(app_private.explore_registry()) d where d->>'key' = _key;
  if ds is null then return null; end if;
  if _key = 'beneficiaries' then
    fields := ds->'fields';
    for cf in select x from public.org_beneficiary_config c, jsonb_array_elements(case when jsonb_typeof(c.custom_fields) = 'array' then c.custom_fields else '[]'::jsonb end) x where c.organization_id = _org loop
      nm := cf->>'name'; continue when nm is null or nm = '';
      typ := case lower(coalesce(cf->>'type','text')) when 'number' then 'number' when 'select' then 'category' when 'multiselect' then 'multi'
               when 'boolean' then 'yesno' when 'checkbox' then 'yesno' when 'date' then 'date' else 'text' end;
      e := case typ
        when 'number' then format('(case when (t.sector_data->>%1$L) ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (t.sector_data->>%1$L)::numeric end)', nm)
        when 'yesno' then format('(case when lower(t.sector_data->>%1$L) in (''true'',''yes'',''1'') then true when lower(t.sector_data->>%1$L) in (''false'',''no'',''0'') then false end)', nm)
        when 'date' then format('app_private.explore_safe_date(t.sector_data->>%L)', nm)
        when 'multi' then format('(t.sector_data->%L)', nm)
        else format('(t.sector_data->>%L)', nm) end;
      fields := fields || jsonb_build_object('key', 'custom_' || nm, 'label', coalesce(nullif(cf->>'label',''), nm), 'type', typ, 'expr', e, 'custom', true);
    end loop;
    ds := jsonb_set(ds, '{fields}', fields);
  end if;
  return ds;
end $fn$;

create or replace function app_private.explore_dataset_keys(_org uuid) returns text[]
language sql stable set search_path = public as $fn$
  select array(select d->>'key' from jsonb_array_elements(app_private.explore_registry()) with ordinality as r(d, n) order by n)
      || array(select 'form:' || m.id from public.me_forms m where m.organization_id = _org and m.deleted_at is null and m.retired_at is null order by m.name)
      || array(select 'survey:' || s.id from public.surveys s where s.organization_id = _org order by s.title)
$fn$;

create or replace function app_private.explore_expr(ds jsonb, _key text) returns jsonb
language plpgsql immutable set search_path = public as $fn$
declare d text := ds->>'date'; hb boolean := (ds->>'ben') is not null; f jsonb; e text; own text; k text := substr(coalesce(_key,''), 3); enrol boolean := false; raw text; typ text;
begin
  if _key like 't:%' then
    if d is null then raise exception 'This dataset has no date to group by' using errcode = '22023'; end if;
    e := case k when 'week' then format('to_char(date_trunc(''week'', (%s)::timestamp), ''YYYY-MM-DD'')', d)
                when 'month' then format('to_char((%s)::timestamp, ''YYYY-MM'')', d)
                when 'quarter' then format('to_char((%s)::timestamp, ''YYYY-"Q"Q'')', d)
                when 'year' then format('to_char((%s)::timestamp, ''YYYY'')', d) end;
    if e is null then raise exception 'Unknown time grouping' using errcode = '22023'; end if;
    return jsonb_build_object('expr', e, 'raw', e, 'type', 'time', 'enrol', false);
  elsif _key like 'd:%' then
    if k = 'county' or k = 'sub_county' then
      own := ds->>k;
      e := case when own is not null and hb then format('coalesce(%s, b.%I)', own, k) when own is not null then own when hb then format('b.%I', k) end;
    elsif not hb and k not in ('programme','project') then e := null;
    elsif k = 'sex' then e := 'b.gender';
    elsif k = 'age_band' then e := '(case when b.date_of_birth is null then null when date_part(''year'', age(current_date, b.date_of_birth)) <= 5 then ''0-5'' when date_part(''year'', age(current_date, b.date_of_birth)) <= 12 then ''6-12'' when date_part(''year'', age(current_date, b.date_of_birth)) <= 17 then ''13-17'' when date_part(''year'', age(current_date, b.date_of_birth)) <= 24 then ''18-24'' when date_part(''year'', age(current_date, b.date_of_birth)) <= 59 then ''25-59'' else ''60+'' end)';
    elsif k = 'disability' then e := '(case when b.has_special_needs then ''Yes'' when b.has_special_needs is false then ''No'' end)';
    elsif k = 'ward' then e := 'b.location';
    elsif k = 'sponsorship' then e := '(case when b.id is null then null else coalesce((select initcap(coalesce(sr.coverage, ''coverage not set'')) from public.sponsor_relationships sr where sr.beneficiary_id = b.id and lower(sr.status) = ''active'' and sr.ended_on is null limit 1), ''Not sponsored'') end)';
    elsif k = 'vulnerability_level' then e := 'initcap(b.vulnerability_level)';
    elsif k = 'cohort' then e := 'b.year_enrolled';
    elsif k = 'programme' then
      if ds->>'prog' is not null then e := format('(select p.name from public.programs p where p.id = (%s))', ds->>'prog');
      elsif hb then e := '(select p.name from public.programs p where p.id = es.program_id)'; enrol := true; end if;
    elsif k = 'project' then
      if ds->>'proj' is not null then e := format('(select pj.name from public.projects pj where pj.id = (%s))', ds->>'proj');
      elsif hb then e := '(select pj.name from public.projects pj where pj.id = es.project_id)'; enrol := true; end if;
    end if;
    if e is null then raise exception 'That breakdown is not available for this dataset' using errcode = '22023'; end if;
    e := format('nullif(btrim((%s)::text), '''')', e);
    return jsonb_build_object('expr', e, 'raw', e, 'type', 'category', 'enrol', enrol);
  elsif _key like 'f:%' then
    select x into f from jsonb_array_elements(ds->'fields') x where x->>'key' = k;
    if f is null then raise exception 'Unknown field' using errcode = '22023'; end if;
    raw := f->>'expr'; typ := f->>'type';
    e := case typ when 'category' then format('nullif(btrim((%s)::text), '''')', raw)
                  when 'yesno' then format('(case when (%1$s) then ''Yes'' when not (%1$s) then ''No'' end)', raw)
                  when 'date' then format('to_char((%s)::date, ''YYYY-MM'')', raw)
                  else null end;
    return jsonb_build_object('expr', e, 'raw', raw, 'type', typ, 'enrol', false);
  end if;
  raise exception 'Unknown field' using errcode = '22023';
end $fn$;

create or replace function app_private.explore_from(ds jsonb, _enrol boolean) returns text
language sql immutable set search_path = public as $fn$
  select (ds->>'src')
    || case when ds->>'ben' is not null then ' left join public.beneficiaries b on b.id = (' || (ds->>'ben') || ') and b.deleted_at is null' else '' end
    || case when _enrol then ' left join public.beneficiary_services es on es.beneficiary_id = b.id and lower(es.status) = ''active''' else '' end
$fn$;

-- ============ the one query engine ============
create or replace function app_private.explore_execute(_org uuid, _spec jsonb) returns jsonb
language plpgsql stable set search_path = public as $fn$
declare
  ds jsonb; hb boolean; enrol boolean := false; from_sql text; where_sql text;
  g1 text := 'null::text'; g2 text := 'null::text'; x jsonb; m jsonb := coalesce(_spec->'measure', '{}'::jsonb); mt text; meas text; people text;
  i int := 0; flt jsonb; op text; e text; raw text; ty text; ref text;
  d_from date; d_to date; p_from date; p_to date; minc int; q text; tq text;
  cells jsonb; prev jsonb := null; total jsonb; ptotal jsonb := null; anysup boolean; groups jsonb := coalesce(_spec->'groups', '[]'::jsonb); n_groups int;
begin
  if jsonb_typeof(_spec) is distinct from 'object' then raise exception 'Invalid request' using errcode = '22023'; end if;
  ds := app_private.explore_dataset(_org, _spec->>'dataset');
  if ds is null then raise exception 'Unknown dataset' using errcode = '22023'; end if;
  hb := (ds->>'ben') is not null;
  minc := least(100, greatest(5, coalesce(nullif(_spec->>'minimum_cell_size', '')::int, 5)));
  d_from := app_private.explore_safe_date(_spec->>'date_from');
  d_to := app_private.explore_safe_date(_spec->>'date_to');

  where_sql := format('(%s) = $1 and (%s)', ds->>'org', ds->>'cond');
  if (d_from is not null or d_to is not null) then
    if ds->>'date' is null then raise exception 'This dataset has no date to filter by' using errcode = '22023'; end if;
    where_sql := where_sql || format(' and ($3::date is null or (%1$s)::date >= $3) and ($4::date is null or (%1$s)::date <= $4)', ds->>'date');
  end if;
  if nullif(_spec->>'program_id', '') is not null then
    if ds->>'prog' is not null then where_sql := where_sql || format(' and (%s) = ($2->>''program_id'')::uuid', ds->>'prog');
    elsif hb then where_sql := where_sql || ' and exists (select 1 from public.beneficiary_services ef where ef.beneficiary_id = b.id and ef.program_id = ($2->>''program_id'')::uuid)';
    else raise exception 'This dataset cannot be filtered by programme' using errcode = '22023'; end if;
  end if;
  if nullif(_spec->>'project_id', '') is not null then
    if ds->>'proj' is not null then where_sql := where_sql || format(' and (%s) = ($2->>''project_id'')::uuid', ds->>'proj');
    elsif hb then where_sql := where_sql || ' and exists (select 1 from public.beneficiary_services ef where ef.beneficiary_id = b.id and ef.project_id = ($2->>''project_id'')::uuid)';
    else raise exception 'This dataset cannot be filtered by project' using errcode = '22023'; end if;
  end if;
  if nullif(_spec->>'county', '') is not null then
    x := app_private.explore_expr(ds, 'd:county');
    where_sql := where_sql || format(' and lower(%s) = lower($2->>''county'')', x->>'expr');
  end if;

  if jsonb_typeof(coalesce(_spec->'filters', '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(_spec->'filters', '[]'::jsonb)) > 12 then
    raise exception 'Too many filters' using errcode = '22023';
  end if;
  for flt in select v from jsonb_array_elements(coalesce(_spec->'filters', '[]'::jsonb)) v loop
    x := app_private.explore_expr(ds, flt->>'field');
    enrol := enrol or (x->>'enrol')::boolean;
    op := coalesce(flt->>'op', 'eq'); e := x->>'expr'; raw := x->>'raw'; ty := x->>'type';
    ref := format('($2 #>> ''{filters,%s,value}'')', i);
    if op = 'is_set' then
      where_sql := where_sql || case when ty = 'multi' then format(' and jsonb_typeof(%1$s) = ''array'' and jsonb_array_length(%1$s) > 0', raw) when ty in ('category','text','time') then format(' and nullif(btrim((%s)::text), '''') is not null', raw) else format(' and (%s) is not null', raw) end;
    elsif op = 'is_empty' then
      where_sql := where_sql || case when ty = 'multi' then format(' and not coalesce(jsonb_typeof(%1$s) = ''array'' and jsonb_array_length(%1$s) > 0, false)', raw) when ty in ('category','text','time') then format(' and nullif(btrim((%s)::text), '''') is null', raw) else format(' and (%s) is null', raw) end;
    elsif ty in ('category', 'time') and op = 'eq' then where_sql := where_sql || format(' and %s = %s', e, ref);
    elsif ty in ('category', 'time') and op = 'neq' then where_sql := where_sql || format(' and %s is distinct from %s', e, ref);
    elsif ty in ('category', 'time') and op = 'in' then where_sql := where_sql || format(' and %s = any (array(select jsonb_array_elements_text(coalesce($2 #> ''{filters,%s,values}'', ''[]''::jsonb))))', e, i);
    elsif ty = 'yesno' and op = 'eq' then where_sql := where_sql || format(' and (%s) = (lower(%s) in (''true'',''yes''))', raw, ref);
    elsif ty = 'number' and op in ('eq','gte','lte') then where_sql := where_sql || format(' and (%s) %s (case when %3$s ~ ''^-?[0-9]+(\.[0-9]+)?$'' then (%3$s)::numeric end)', raw, case op when 'eq' then '=' when 'gte' then '>=' else '<=' end, ref);
    elsif ty = 'date' and op in ('eq','gte','lte') then where_sql := where_sql || format(' and (%s)::date %s app_private.explore_safe_date(%s)', raw, case op when 'eq' then '=' when 'gte' then '>=' else '<=' end, ref);
    elsif ty = 'text' and op = 'contains' then where_sql := where_sql || format(' and (%s)::text ilike ''%%'' || replace(replace(%s, ''%%'', ''\%%''), ''_'', ''\_'') || ''%%''', raw, ref);
    elsif ty = 'multi' and op = 'eq' then where_sql := where_sql || format(' and jsonb_typeof(%1$s) = ''array'' and (%1$s) ? %2$s', raw, ref);
    else raise exception 'That filter is not available for this field' using errcode = '22023';
    end if;
    i := i + 1;
  end loop;

  if jsonb_typeof(groups) <> 'array' then raise exception 'Invalid grouping' using errcode = '22023'; end if;
  n_groups := jsonb_array_length(groups);
  if n_groups > 2 then raise exception 'Group by at most two things' using errcode = '22023'; end if;
  if n_groups >= 1 then
    x := app_private.explore_expr(ds, groups->>0);
    if x->>'expr' is null then raise exception 'Free-text and number fields cannot be used to group results' using errcode = '22023'; end if;
    enrol := enrol or (x->>'enrol')::boolean; g1 := format('coalesce(%s, ''Not recorded'')', x->>'expr');
  end if;
  if n_groups = 2 then
    x := app_private.explore_expr(ds, groups->>1);
    if x->>'expr' is null then raise exception 'Free-text and number fields cannot be used to group results' using errcode = '22023'; end if;
    enrol := enrol or (x->>'enrol')::boolean; g2 := format('coalesce(%s, ''Not recorded'')', x->>'expr');
  end if;

  mt := coalesce(m->>'type', 'count');
  if enrol and mt not in ('count', 'distinct_beneficiaries') then
    raise exception 'When breaking this dataset down by programme or project, only counts are available' using errcode = '22023';
  end if;
  if mt = 'count' then meas := format('count(distinct (%s))', ds->>'id');
  elsif mt = 'distinct_beneficiaries' then
    if not hb then raise exception 'This dataset is not linked to beneficiaries' using errcode = '22023'; end if;
    meas := format('count(distinct (%s))', ds->>'ben');
  else
    x := app_private.explore_expr(ds, 'f:' || coalesce(m->>'field', ''));
    raw := x->>'raw'; ty := x->>'type';
    if mt in ('sum', 'avg', 'median') then
      if ty <> 'number' then raise exception 'Choose a number field for this measure' using errcode = '22023'; end if;
      meas := case mt when 'sum' then format('sum(%s)', raw) when 'avg' then format('round(avg(%s)::numeric, 2)', raw) else format('round((percentile_cont(0.5) within group (order by (%s)))::numeric, 2)', raw) end;
    elsif mt = 'pct_yes' then
      if ty <> 'yesno' then raise exception 'Choose a yes/no field for this measure' using errcode = '22023'; end if;
      meas := format('round(100.0 * count(*) filter (where (%1$s)) / nullif(count(*) filter (where (%1$s) is not null), 0), 1)', raw);
    elsif mt = 'pct_category' then
      if ty = 'category' then meas := format('round(100.0 * count(*) filter (where %1$s = ($2 #>> ''{measure,value}'')) / nullif(count(*) filter (where %1$s is not null), 0), 1)', x->>'expr');
      elsif ty = 'multi' then meas := format('round(100.0 * count(*) filter (where jsonb_typeof(%1$s) = ''array'' and (%1$s) ? ($2 #>> ''{measure,value}'')) / nullif(count(*) filter (where jsonb_typeof(%1$s) = ''array''), 0), 1)', raw);
      else raise exception 'Choose a category field for this measure' using errcode = '22023'; end if;
    else raise exception 'Unknown measure' using errcode = '22023';
    end if;
  end if;

  people := case when hb then format('count(distinct (%s))', ds->>'ben') when ds->>'people' = 'household' then format('count(distinct (%s))', ds->>'id') else 'null::bigint' end;
  from_sql := app_private.explore_from(ds, enrol);

  q := format('select coalesce(jsonb_agg(jsonb_build_object(''g1'', g1, ''g2'', g2, ''value'', case when sup then null else value end, ''people'', case when sup then null else people end, ''rows'', case when sup then null else n end, ''suppressed'', sup) order by g1 nulls last, g2 nulls last), ''[]''::jsonb) from (select y.*, (people is not null and people > 0 and people < $5) as sup from (select %s as g1, %s as g2, (%s)::numeric as value, %s as people, count(*) as n from %s where %s group by 1, 2 order by 1, 2 limit 2001) y) z', g1, g2, meas, people, from_sql, where_sql);
  tq := format('select jsonb_build_object(''value'', (%s)::numeric, ''people'', %s, ''rows'', count(*)) from %s where %s', meas, people, from_sql, where_sql);

  execute q into cells using _org, _spec, d_from, d_to, minc;
  execute tq into total using _org, _spec, d_from, d_to, minc;
  select coalesce(bool_or((c->>'suppressed')::boolean), false) into anysup from jsonb_array_elements(cells) c;
  if anysup or ((total->>'people') is not null and (total->>'people')::bigint > 0 and (total->>'people')::bigint < minc) then
    total := jsonb_build_object('value', null, 'people', null, 'rows', null, 'suppressed', true);
  else total := total || jsonb_build_object('suppressed', false);
  end if;

  if coalesce((_spec->>'compare')::boolean, false) and d_from is not null and d_to is not null and d_to >= d_from then
    p_to := d_from - 1; p_from := p_to - (d_to - d_from);
    execute q into prev using _org, _spec, p_from, p_to, minc;
    execute tq into ptotal using _org, _spec, p_from, p_to, minc;
    select coalesce(bool_or((c->>'suppressed')::boolean), false) into anysup from jsonb_array_elements(prev) c;
    if anysup or ((ptotal->>'people') is not null and (ptotal->>'people')::bigint > 0 and (ptotal->>'people')::bigint < minc) then
      ptotal := jsonb_build_object('value', null, 'people', null, 'rows', null, 'suppressed', true);
    else ptotal := ptotal || jsonb_build_object('suppressed', false);
    end if;
  end if;

  return jsonb_build_object(
    'dataset', jsonb_build_object('key', ds->>'key', 'label', ds->>'label', 'grain', ds->>'grain'),
    'cells', cells, 'total', total, 'previous_cells', prev, 'previous_total', ptotal,
    'minimum_cell_size', minc, 'people_unit', case when hb then 'beneficiary' else ds->>'people' end,
    'truncated', jsonb_array_length(cells) > 2000,
    'period', jsonb_build_object('from', d_from, 'to', d_to, 'previous_from', p_from, 'previous_to', p_to),
    'generated_at', now());
end $fn$;

create or replace function app_private.explore_public_dataset(ds jsonb) returns jsonb
language sql immutable set search_path = public as $fn$
  select jsonb_build_object('key', ds->>'key', 'label', ds->>'label', 'description', ds->>'description', 'grain', ds->>'grain', 'source', ds->>'source',
    'has_date', (ds->>'date') is not null, 'has_beneficiary', (ds->>'ben') is not null,
    'has_programme', (ds->>'prog') is not null or (ds->>'ben') is not null, 'has_project', (ds->>'proj') is not null or (ds->>'ben') is not null,
    'people_unit', case when ds->>'ben' is not null then 'beneficiary' else ds->>'people' end,
    'fields', coalesce((select jsonb_agg(jsonb_build_object('key', f->>'key', 'label', f->>'label', 'type', f->>'type', 'custom', coalesce((f->>'custom')::boolean, false))) from jsonb_array_elements(ds->'fields') f), '[]'::jsonb),
    'dimensions', (
      select coalesce(jsonb_agg(jsonb_build_object('key', k, 'label', l) order by o), '[]'::jsonb) from (values
        (1,'sex','Sex', (ds->>'ben') is not null), (2,'age_band','Age band', (ds->>'ben') is not null), (3,'disability','Disability', (ds->>'ben') is not null),
        (4,'county','County', (ds->>'ben') is not null or (ds->>'county') is not null), (5,'sub_county','Sub-county', (ds->>'ben') is not null or (ds->>'sub_county') is not null),
        (6,'ward','Ward / location', (ds->>'ben') is not null),
        (7,'programme','Programme', (ds->>'prog') is not null or (ds->>'ben') is not null), (8,'project','Project', (ds->>'proj') is not null or (ds->>'ben') is not null),
        (9,'sponsorship','Sponsorship coverage', (ds->>'ben') is not null), (10,'vulnerability_level','Vulnerability level', (ds->>'ben') is not null),
        (11,'cohort','Enrolment cohort (year)', (ds->>'ben') is not null)) v(o, k, l, ok) where ok))
$fn$;

-- ============ public entry points (run as the caller, so RLS and staff scope apply) ============
create or replace function public.explore_run(_org uuid, _spec jsonb) returns jsonb
language plpgsql stable set search_path = public as $fn$
begin
  if auth.uid() is null or not (public.user_belongs_to_org(auth.uid(), _org) or public.has_role(auth.uid(), 'admin'::public.user_role)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return app_private.explore_execute(_org, _spec);
end $fn$;

create or replace function public.explore_catalogue(_org uuid) returns jsonb
language plpgsql stable set search_path = public as $fn$
declare k text; ds jsonb; out jsonb := '[]'::jsonb; n bigint; last_at timestamptz;
begin
  if auth.uid() is null or not (public.user_belongs_to_org(auth.uid(), _org) or public.has_role(auth.uid(), 'admin'::public.user_role)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  foreach k in array app_private.explore_dataset_keys(_org) loop
    ds := app_private.explore_dataset(_org, k);
    continue when ds is null;
    execute format('select count(*), max((%s)::timestamptz) from %s where (%s) = $1 and (%s)', coalesce(ds->>'date', 'null'), ds->>'src', ds->>'org', ds->>'cond') into n, last_at using _org;
    out := out || (app_private.explore_public_dataset(ds) || jsonb_build_object('row_count', n, 'last_updated', last_at));
  end loop;
  return out;
end $fn$;

create or replace function public.explore_dataset_profile(_org uuid, _dataset text) returns jsonb
language plpgsql stable set search_path = public as $fn$
declare ds jsonb; f jsonb; parts text := '''{}''::jsonb'; res jsonb;
begin
  if auth.uid() is null or not (public.user_belongs_to_org(auth.uid(), _org) or public.has_role(auth.uid(), 'admin'::public.user_role)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  ds := app_private.explore_dataset(_org, _dataset);
  if ds is null then raise exception 'Unknown dataset' using errcode = '22023'; end if;
  for f in select x from jsonb_array_elements(ds->'fields') x loop
    parts := parts || format(' || jsonb_build_object(%L, %s)', f->>'key',
      case f->>'type' when 'multi' then format('count(*) filter (where jsonb_typeof(%1$s) = ''array'' and jsonb_array_length(%1$s) > 0)', f->>'expr')
                      when 'category' then format('count(nullif(btrim((%s)::text), ''''))', f->>'expr')
                      when 'text' then format('count(nullif(btrim((%s)::text), ''''))', f->>'expr')
                      else format('count(%s)', f->>'expr') end);
  end loop;
  execute format('select jsonb_build_object(''rows'', count(*), ''filled'', %s) from %s where (%s) = $1 and (%s)', parts, ds->>'src', ds->>'org', ds->>'cond') into res using _org;
  return res;
end $fn$;

create or replace function public.explore_field_values(_org uuid, _dataset text, _field text) returns jsonb
language plpgsql stable set search_path = public as $fn$
declare ds jsonb; x jsonb; res jsonb;
begin
  if auth.uid() is null or not (public.user_belongs_to_org(auth.uid(), _org) or public.has_role(auth.uid(), 'admin'::public.user_role)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  ds := app_private.explore_dataset(_org, _dataset);
  if ds is null then raise exception 'Unknown dataset' using errcode = '22023'; end if;
  x := app_private.explore_expr(ds, _field);
  if x->>'type' = 'multi' then
    execute format('select coalesce(jsonb_agg(v order by v), ''[]''::jsonb) from (select distinct e.v from %s cross join lateral jsonb_array_elements_text(case when jsonb_typeof(%s) = ''array'' then %2$s else ''[]''::jsonb end) e(v) where (%s) = $1 and (%s) limit 200) s',
      app_private.explore_from(ds, false), x->>'raw', ds->>'org', ds->>'cond') into res using _org;
  elsif x->>'expr' is null or x->>'type' not in ('category', 'time') then
    return '[]'::jsonb;
  else
    execute format('select coalesce(jsonb_agg(v order by v), ''[]''::jsonb) from (select distinct %s as v from %s where (%s) = $1 and (%s) and %1$s is not null limit 200) s',
      x->>'expr', app_private.explore_from(ds, (x->>'enrol')::boolean), ds->>'org', ds->>'cond') into res using _org;
  end if;
  return res;
end $fn$;

revoke all on function public.explore_run(uuid, jsonb), public.explore_catalogue(uuid), public.explore_dataset_profile(uuid, text), public.explore_field_values(uuid, text, text) from public, anon;
grant execute on function public.explore_run(uuid, jsonb), public.explore_catalogue(uuid), public.explore_dataset_profile(uuid, text), public.explore_field_values(uuid, text, text) to authenticated;
revoke all on function app_private.explore_safe_date(text), app_private.explore_registry(), app_private.explore_dataset(uuid, text), app_private.explore_dataset_keys(uuid), app_private.explore_expr(jsonb, text), app_private.explore_from(jsonb, boolean), app_private.explore_execute(uuid, jsonb), app_private.explore_public_dataset(jsonb) from public, anon;
grant execute on function app_private.explore_safe_date(text), app_private.explore_registry(), app_private.explore_dataset(uuid, text), app_private.explore_dataset_keys(uuid), app_private.explore_expr(jsonb, text), app_private.explore_from(jsonb, boolean), app_private.explore_execute(uuid, jsonb), app_private.explore_public_dataset(jsonb) to authenticated;

-- ============ saved views: description + sharing ============
create or replace function app_private.explore_shares_team(_owner uuid, _org uuid) returns boolean
language sql stable security definer set search_path = public as $fn$
  select auth.uid() is not null and public.user_belongs_to_org(auth.uid(), _org) and (
    exists (select 1 from public.department_members a join public.department_members o on o.department_id = a.department_id
            where a.organization_id = _org and a.user_id = auth.uid() and o.user_id = _owner
              and (a.end_date is null or a.end_date > current_date) and (o.end_date is null or o.end_date > current_date))
    or exists (select 1 from public.programme_team a join public.programme_team o on o.program_id = a.program_id
            where a.org_id = _org and a.staff_id = auth.uid() and o.staff_id = _owner
              and (a.end_date is null or a.end_date > current_date) and (o.end_date is null or o.end_date > current_date))
    or exists (select 1 from public.project_team_members a join public.project_team_members o on o.project_id = a.project_id
            join public.projects pj on pj.id = a.project_id
            where pj.organization_id = _org and a.user_id = auth.uid() and o.user_id = _owner
              and (a.end_date is null or a.end_date > current_date) and (o.end_date is null or o.end_date > current_date)))
$fn$;
revoke all on function app_private.explore_shares_team(uuid, uuid) from public, anon;
grant execute on function app_private.explore_shares_team(uuid, uuid) to authenticated;

alter table public.analytics_saved_views
  add column if not exists description text,
  add column if not exists kind text not null default 'analytics',
  add column if not exists shared_with text not null default 'me',
  add column if not exists updated_at timestamptz not null default now();
alter table public.analytics_saved_views drop constraint if exists analytics_saved_views_kind_check;
alter table public.analytics_saved_views add constraint analytics_saved_views_kind_check check (kind in ('analytics', 'explore'));
alter table public.analytics_saved_views drop constraint if exists analytics_saved_views_shared_with_check;
alter table public.analytics_saved_views add constraint analytics_saved_views_shared_with_check check (shared_with in ('me', 'team', 'organisation'));
create index if not exists analytics_saved_views_org_kind_idx on public.analytics_saved_views (organization_id, kind);

drop policy if exists "Members view shared explore views" on public.analytics_saved_views;
create policy "Members view shared explore views" on public.analytics_saved_views for select to authenticated
  using (kind = 'explore' and public.user_belongs_to_org(auth.uid(), organization_id)
         and (shared_with = 'organisation' or (shared_with = 'team' and app_private.explore_shares_team(user_id, organization_id))));

-- ============ dashboards ============
create table if not exists public.explore_dashboards (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null,
  name text not null,
  description text,
  shared_with text not null default 'me' check (shared_with in ('me', 'team', 'organisation')),
  placement text not null default 'custom' check (placement in ('custom', 'admin', 'program')),
  program_id uuid references public.programs(id) on delete cascade,
  filters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (placement <> 'program' or program_id is not null)
);
create index if not exists explore_dashboards_org_idx on public.explore_dashboards (organization_id);
create index if not exists explore_dashboards_user_idx on public.explore_dashboards (user_id);
create index if not exists explore_dashboards_program_idx on public.explore_dashboards (program_id);
create unique index if not exists explore_dashboards_admin_unique on public.explore_dashboards (organization_id) where placement = 'admin';
create unique index if not exists explore_dashboards_program_unique on public.explore_dashboards (program_id) where placement = 'program';
grant select, insert, update, delete on public.explore_dashboards to authenticated;
grant all on public.explore_dashboards to service_role;
alter table public.explore_dashboards enable row level security;

create policy "explore_dashboards_select" on public.explore_dashboards for select to authenticated
  using (public.user_belongs_to_org(auth.uid(), organization_id) and (
    user_id = auth.uid() or placement = 'admin'
    or (placement = 'program' and app_private.row_in_scope(auth.uid(), organization_id, program_id, null, 'programs'))
    or (placement = 'custom' and (shared_with = 'organisation' or (shared_with = 'team' and app_private.explore_shares_team(user_id, organization_id))))));
create policy "explore_dashboards_insert" on public.explore_dashboards for insert to authenticated
  with check (user_id = auth.uid() and public.user_belongs_to_org(auth.uid(), organization_id) and (
    placement = 'custom'
    or (placement = 'admin' and public.user_is_org_elevated(auth.uid(), organization_id))
    or (placement = 'program' and app_private.row_in_scope(auth.uid(), organization_id, program_id, null, 'programs'))));
create policy "explore_dashboards_update" on public.explore_dashboards for update to authenticated
  using (public.user_belongs_to_org(auth.uid(), organization_id) and (
    (placement = 'custom' and user_id = auth.uid())
    or (placement = 'admin' and public.user_is_org_elevated(auth.uid(), organization_id))
    or (placement = 'program' and app_private.row_in_scope(auth.uid(), organization_id, program_id, null, 'programs'))))
  with check (public.user_belongs_to_org(auth.uid(), organization_id) and (
    (placement = 'custom' and user_id = auth.uid())
    or (placement = 'admin' and public.user_is_org_elevated(auth.uid(), organization_id))
    or (placement = 'program' and app_private.row_in_scope(auth.uid(), organization_id, program_id, null, 'programs'))));
create policy "explore_dashboards_delete" on public.explore_dashboards for delete to authenticated
  using (public.user_belongs_to_org(auth.uid(), organization_id) and (
    (placement = 'custom' and user_id = auth.uid())
    or (placement <> 'custom' and public.user_is_org_elevated(auth.uid(), organization_id))));
create trigger update_explore_dashboards_updated_at before update on public.explore_dashboards for each row execute function public.update_updated_at_column();

create or replace function app_private.explore_can_edit_dashboard(_dashboard uuid) returns boolean
language sql stable security definer set search_path = public as $fn$
  select exists (select 1 from public.explore_dashboards d where d.id = _dashboard and public.user_belongs_to_org(auth.uid(), d.organization_id) and (
    (d.placement = 'custom' and d.user_id = auth.uid())
    or (d.placement = 'admin' and public.user_is_org_elevated(auth.uid(), d.organization_id))
    or (d.placement = 'program' and app_private.row_in_scope(auth.uid(), d.organization_id, d.program_id, null, 'programs'))))
$fn$;
revoke all on function app_private.explore_can_edit_dashboard(uuid) from public, anon;
grant execute on function app_private.explore_can_edit_dashboard(uuid) to authenticated;

create table if not exists public.explore_dashboard_tiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  dashboard_id uuid not null references public.explore_dashboards(id) on delete cascade,
  view_id uuid not null references public.analytics_saved_views(id) on delete cascade,
  position integer not null default 0,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique (dashboard_id, view_id)
);
create index if not exists explore_dashboard_tiles_dashboard_idx on public.explore_dashboard_tiles (dashboard_id, position);
create index if not exists explore_dashboard_tiles_view_idx on public.explore_dashboard_tiles (view_id);
create index if not exists explore_dashboard_tiles_org_idx on public.explore_dashboard_tiles (organization_id);
grant select, insert, update, delete on public.explore_dashboard_tiles to authenticated;
grant all on public.explore_dashboard_tiles to service_role;
alter table public.explore_dashboard_tiles enable row level security;
create policy "explore_dashboard_tiles_select" on public.explore_dashboard_tiles for select to authenticated
  using (public.user_belongs_to_org(auth.uid(), organization_id) and exists (select 1 from public.explore_dashboards d where d.id = dashboard_id));
create policy "explore_dashboard_tiles_insert" on public.explore_dashboard_tiles for insert to authenticated
  with check (created_by = auth.uid() and public.user_belongs_to_org(auth.uid(), organization_id)
    and exists (select 1 from public.explore_dashboards d where d.id = dashboard_id and d.organization_id = explore_dashboard_tiles.organization_id)
    and app_private.explore_can_edit_dashboard(dashboard_id));
create policy "explore_dashboard_tiles_update" on public.explore_dashboard_tiles for update to authenticated
  using (public.user_belongs_to_org(auth.uid(), organization_id) and app_private.explore_can_edit_dashboard(dashboard_id))
  with check (public.user_belongs_to_org(auth.uid(), organization_id) and app_private.explore_can_edit_dashboard(dashboard_id));
create policy "explore_dashboard_tiles_delete" on public.explore_dashboard_tiles for delete to authenticated
  using (public.user_belongs_to_org(auth.uid(), organization_id) and app_private.explore_can_edit_dashboard(dashboard_id));

-- ============ indexes used by Explore ============
create index if not exists explore_activity_participants_activity_idx on public.activity_participants (activity_id);
create index if not exists explore_activity_participants_beneficiary_idx on public.activity_participants (beneficiary_id);
create index if not exists explore_beneficiary_services_beneficiary_idx on public.beneficiary_services (beneficiary_id, program_id);
create index if not exists explore_beneficiary_services_date_idx on public.beneficiary_services (organization_id, enrolled_date);
create index if not exists explore_me_form_submissions_form_date_idx on public.me_form_submissions (form_id, submission_date);
create index if not exists explore_beneficiaries_org_created_idx on public.beneficiaries (organization_id, created_at);
create index if not exists explore_distributions_org_date_idx on public.distributions (organization_id, distribution_date);
create index if not exists explore_home_visits_org_date_idx on public.home_visits (organization_id, visit_date);
create index if not exists explore_school_visits_org_date_idx on public.school_visits (organization_id, visit_date);
create index if not exists explore_beneficiary_needs_org_created_idx on public.beneficiary_needs (organization_id, created_at);
create index if not exists explore_beneficiary_academics_beneficiary_idx on public.beneficiary_academics (beneficiary_id);
create index if not exists explore_sponsor_relationships_beneficiary_idx on public.sponsor_relationships (beneficiary_id);
create index if not exists explore_survey_answers_response_question_idx on public.survey_answers (response_id, question_id);
create index if not exists explore_survey_responses_survey_idx on public.survey_responses (survey_id);

NOTIFY pgrst, 'reload schema';