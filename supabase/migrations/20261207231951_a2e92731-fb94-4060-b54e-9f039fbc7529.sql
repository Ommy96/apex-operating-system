ALTER TABLE public.notifications DROP CONSTRAINT notifications_category_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_category_check CHECK (category = ANY (ARRAY['general','alert','campaign','system','task','enrollment','donor_request','work_management','grant_deadline']::text[]));

CREATE OR REPLACE FUNCTION app_private.notify_work_assignment()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE assignee uuid; org uuid; ident uuid; kind text; BEGIN assignee:=NEW.assigned_to; org:=NEW.organization_id; ident:=NEW.id; kind:=CASE WHEN TG_TABLE_NAME='staff_tasks' THEN 'task' ELSE 'case' END;
IF assignee IS NOT NULL AND (TG_OP='INSERT' OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to) AND assignee IS DISTINCT FROM auth.uid() THEN
  BEGIN
    INSERT INTO public.notifications(organization_id,user_id,title,message,category,severity,related_entity_type,related_entity_id,metadata) VALUES(org,assignee,'Work assigned to you','Please review your assigned '||kind||'.','work_management','info',kind,ident,jsonb_build_object('organization_id',org));
  EXCEPTION WHEN check_violation THEN RAISE WARNING 'notify_work_assignment: notification skipped (%)', SQLERRM;
  END;
END IF; RETURN NEW; END $function$;

CREATE OR REPLACE FUNCTION app_private.create_donor_request(_beneficiary uuid, _kind text, _purpose text, _date date DEFAULT NULL::date)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE a public.donor_accounts; r uuid; BEGIN SELECT da.* INTO a FROM public.sponsor_relationships sr JOIN public.donor_accounts da ON da.id=sr.donor_account_id WHERE sr.beneficiary_id=_beneficiary AND lower(sr.status)='active' AND sr.ended_on IS NULL AND app_private.donor_allowed(da.id,'children') ORDER BY da.id LIMIT 1; IF a.id IS NULL THEN RAISE EXCEPTION 'Beneficiary outside your sponsorship'; END IF;
INSERT INTO public.visit_requests(organization_id,donor_account_id,beneficiary_id,request_kind,purpose,requested_date,requested_by_user,status) VALUES(a.organization_id,a.id,_beneficiary,_kind,_purpose,_date,auth.uid(),'requested') RETURNING id INTO r;
BEGIN
  INSERT INTO public.notifications(user_id,organization_id,title,message,category,related_entity_id,related_entity_type) SELECT om.user_id,a.organization_id,'Donor request awaiting review',_kind,'donor_request',r,'visit_requests' FROM public.organization_members om WHERE om.organization_id=a.organization_id AND lower(om.role::text) IN ('owner','admin');
EXCEPTION WHEN check_violation THEN RAISE WARNING 'create_donor_request: notification skipped (%)', SQLERRM;
END;
INSERT INTO public.audit_logs(user_id,event_type,entity_type,entity_id,new_values) VALUES(auth.uid(),'donor_request_created','visit_requests',r,jsonb_build_object('organization_id',a.organization_id,'request_kind',_kind));
RETURN r; END $function$;

NOTIFY pgrst, 'reload schema';