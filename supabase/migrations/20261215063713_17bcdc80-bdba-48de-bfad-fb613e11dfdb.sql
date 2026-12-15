DO $$ DECLARE d text; BEGIN SELECT pg_get_functiondef('app_private.prepare_finance_archive(uuid)'::regprocedure) INTO d;
d := replace(d, 'p.id=r.fund_id AND p.organization_id=$1', 'p.id=r.fund_id AND p.org_id=$1');
d := replace(d, 'p.id=r.schedule_id AND p.organization_id=$1', 'p.id=r.schedule_id AND p.org_id=$1');
d := replace(d, ' ELSE NULL END;', ' WHEN _table=''grant_programs'' THEN ''EXISTS(SELECT 1 FROM public.grants p WHERE p.id=r.grant_id AND p.organization_id=$1)'' ELSE NULL END;');
EXECUTE d; END $$;
NOTIFY pgrst, 'reload schema';