ALTER TABLE public.sponsor_relationships ADD COLUMN coverage text, ADD COLUMN covered_need_type_ids uuid[] NOT NULL DEFAULT '{}', ADD COLUMN coverage_confirmed_at timestamptz, ADD COLUMN coverage_confirmed_by uuid;
ALTER TABLE public.beneficiary_needs ADD COLUMN verified_at timestamptz, ADD COLUMN verified_by uuid, ADD COLUMN evidence_path text, ADD COLUMN met_by_distribution_id uuid;
CREATE TABLE public.distribution_batches (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id), program_id uuid REFERENCES public.programs(id), project_id uuid REFERENCES public.projects(id), name text NOT NULL, planned_date date, notes text, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid, deleted_at timestamptz);
GRANT SELECT,INSERT,UPDATE ON public.distribution_batches TO authenticated; GRANT ALL ON public.distribution_batches TO service_role;
ALTER TABLE public.distribution_batches ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.distributions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id), program_id uuid REFERENCES public.programs(id), project_id uuid REFERENCES public.projects(id), batch_id uuid REFERENCES public.distribution_batches(id), beneficiary_id uuid REFERENCES public.beneficiaries(id), household_id uuid REFERENCES public.households(id), need_type_id uuid REFERENCES public.need_types(id), item_description text NOT NULL, quantity numeric NOT NULL, unit text NOT NULL, distribution_type text NOT NULL DEFAULT 'in_kind', distribution_date date NOT NULL DEFAULT current_date, distributed_by uuid, location text, status text NOT NULL DEFAULT 'planned', proof_path text, notes text, source_cash_transfer_id uuid UNIQUE, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid, deleted_at timestamptz);
GRANT SELECT,INSERT,UPDATE ON public.distributions TO authenticated; GRANT ALL ON public.distributions TO service_role;
ALTER TABLE public.distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiary_needs ADD CONSTRAINT beneficiary_needs_distribution_fk FOREIGN KEY(met_by_distribution_id) REFERENCES public.distributions(id);
CREATE INDEX distribution_batches_org_idx ON public.distribution_batches(organization_id); CREATE INDEX distribution_batches_program_idx ON public.distribution_batches(program_id); CREATE INDEX distribution_batches_project_idx ON public.distribution_batches(project_id);
CREATE INDEX distributions_org_idx ON public.distributions(organization_id); CREATE INDEX distributions_program_idx ON public.distributions(program_id); CREATE INDEX distributions_project_idx ON public.distributions(project_id); CREATE INDEX distributions_batch_idx ON public.distributions(batch_id); CREATE INDEX distributions_beneficiary_idx ON public.distributions(beneficiary_id); CREATE INDEX distributions_household_idx ON public.distributions(household_id); CREATE INDEX distributions_need_idx ON public.distributions(need_type_id); CREATE INDEX needs_distribution_idx ON public.beneficiary_needs(met_by_distribution_id);
CREATE FUNCTION app_private.distribution_scope(_org uuid,_program uuid,_project uuid,_action text DEFAULT 'view') RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
SELECT auth.uid() IS NOT NULL AND public.user_belongs_to_org(auth.uid(),_org) AND NOT app_private.user_is_donor_for_org(auth.uid(),_org)
AND (public.user_is_org_elevated(auth.uid(),_org) OR public.user_has_permission(auth.uid(),_org,'beneficiaries',_action,'beneficiaries'))
AND (app_private.user_has_org_reach(auth.uid(),_org,'beneficiaries') OR (_project IS NOT NULL AND _project=ANY(app_private.user_scope_project_ids(auth.uid(),_org))) OR (_project IS NULL AND _program IS NOT NULL AND _program=ANY(app_private.user_scope_program_ids(auth.uid(),_org)))); $$;
REVOKE ALL ON FUNCTION app_private.distribution_scope(uuid,uuid,uuid,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION app_private.distribution_scope(uuid,uuid,uuid,text) TO authenticated;
CREATE POLICY distribution_batches_read ON public.distribution_batches FOR SELECT TO authenticated USING(app_private.distribution_scope(organization_id,program_id,project_id));
CREATE POLICY distribution_batches_create ON public.distribution_batches FOR INSERT TO authenticated WITH CHECK(app_private.distribution_scope(organization_id,program_id,project_id,'edit'));
CREATE POLICY distribution_batches_update ON public.distribution_batches FOR UPDATE TO authenticated USING(app_private.distribution_scope(organization_id,program_id,project_id,'edit')) WITH CHECK(app_private.distribution_scope(organization_id,program_id,project_id,'edit'));
CREATE POLICY distributions_read ON public.distributions FOR SELECT TO authenticated USING(app_private.distribution_scope(organization_id,program_id,project_id) AND (beneficiary_id IS NULL OR app_private.effective_beneficiary_visibility(auth.uid(),beneficiary_id,organization_id)) AND (household_id IS NULL OR app_private.effective_household_visibility(auth.uid(),household_id,organization_id)));
CREATE POLICY distributions_create ON public.distributions FOR INSERT TO authenticated WITH CHECK(app_private.distribution_scope(organization_id,program_id,project_id,'edit') AND (beneficiary_id IS NULL OR app_private.effective_beneficiary_visibility(auth.uid(),beneficiary_id,organization_id)) AND (household_id IS NULL OR app_private.effective_household_visibility(auth.uid(),household_id,organization_id)));
CREATE POLICY distributions_update ON public.distributions FOR UPDATE TO authenticated USING(app_private.distribution_scope(organization_id,program_id,project_id,'edit')) WITH CHECK(app_private.distribution_scope(organization_id,program_id,project_id,'edit') AND (beneficiary_id IS NULL OR app_private.effective_beneficiary_visibility(auth.uid(),beneficiary_id,organization_id)) AND (household_id IS NULL OR app_private.effective_household_visibility(auth.uid(),household_id,organization_id)));
CREATE FUNCTION app_private.validate_distribution() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN RAISE EXCEPTION 'Organisation cannot change'; END IF;
 IF NEW.program_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.programs WHERE id=NEW.program_id AND organization_id=NEW.organization_id) THEN RAISE EXCEPTION 'Programme is outside this organisation'; END IF;
 IF NEW.project_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.projects WHERE id=NEW.project_id AND organization_id=NEW.organization_id AND (NEW.program_id IS NULL OR program_id=NEW.program_id)) THEN RAISE EXCEPTION 'Project is outside this programme or organisation'; END IF;
 IF TG_TABLE_NAME='distributions' THEN
 IF num_nonnulls(NEW.beneficiary_id,NEW.household_id)<>1 THEN RAISE EXCEPTION 'Choose exactly one beneficiary or household'; END IF;
 IF NEW.quantity<=0 OR NEW.quantity='NaN'::numeric OR nullif(btrim(NEW.unit),'') IS NULL OR nullif(btrim(NEW.item_description),'') IS NULL THEN RAISE EXCEPTION 'An item, positive quantity and unit are required'; END IF;
 NEW.status:=lower(NEW.status); NEW.distribution_type:=lower(NEW.distribution_type);
 IF NEW.status NOT IN ('planned','delivered','not_collected','returned') OR NEW.distribution_type NOT IN ('in_kind','cash_or_voucher','service') THEN RAISE EXCEPTION 'Invalid distribution status or type'; END IF;
 IF NEW.beneficiary_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.beneficiaries WHERE id=NEW.beneficiary_id AND organization_id=NEW.organization_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Beneficiary is outside this organisation or scope'; END IF;
 IF NEW.household_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.households WHERE id=NEW.household_id AND organization_id=NEW.organization_id) THEN RAISE EXCEPTION 'Household is outside this organisation or scope'; END IF;
 IF NEW.need_type_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.need_types WHERE id=NEW.need_type_id AND organization_id=NEW.organization_id) THEN RAISE EXCEPTION 'Need type is outside this organisation'; END IF;
 IF NEW.batch_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.distribution_batches WHERE id=NEW.batch_id AND organization_id=NEW.organization_id AND deleted_at IS NULL AND program_id IS NOT DISTINCT FROM NEW.program_id AND project_id IS NOT DISTINCT FROM NEW.project_id) THEN RAISE EXCEPTION 'Distribution must match its batch scope'; END IF;
 IF NEW.status='delivered' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN NEW.distributed_by:=auth.uid(); IF NEW.distributed_by IS NULL THEN RAISE EXCEPTION 'Delivery requires signed-in staff verification'; END IF; END IF;
 END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=auth.uid(); END IF; NEW.updated_by:=auth.uid(); NEW.updated_at:=now(); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.validate_distribution() FROM PUBLIC,anon;
CREATE TRIGGER validate_distribution_batch BEFORE INSERT OR UPDATE ON public.distribution_batches FOR EACH ROW EXECUTE FUNCTION app_private.validate_distribution();
CREATE TRIGGER validate_distribution_row BEFORE INSERT OR UPDATE ON public.distributions FOR EACH ROW EXECUTE FUNCTION app_private.validate_distribution();
CREATE FUNCTION app_private.verify_need_write() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.status NOT IN ('unmet','partially_met','met') THEN RAISE EXCEPTION 'Invalid need status'; END IF;
 IF TG_OP='INSERT' OR (NEW.status,NEW.verified_at,NEW.verified_by,NEW.met_by_distribution_id) IS DISTINCT FROM (OLD.status,OLD.verified_at,OLD.verified_by,OLD.met_by_distribution_id) THEN
 IF NEW.status IN ('partially_met','met') THEN
 IF NEW.verified_at IS NULL OR NEW.verified_at>now() OR auth.uid() IS NULL THEN RAISE EXCEPTION 'A verification date and signed-in staff verifier are required'; END IF;
 IF NOT public.user_belongs_to_org(auth.uid(),NEW.organization_id) OR NOT app_private.effective_beneficiary_visibility(auth.uid(),NEW.beneficiary_id,NEW.organization_id) THEN RAISE EXCEPTION 'Need is outside staff scope'; END IF;
 NEW.verified_by:=auth.uid();
 END IF;
 END IF;
 IF NEW.met_by_distribution_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.distributions WHERE id=NEW.met_by_distribution_id AND organization_id=NEW.organization_id AND beneficiary_id=NEW.beneficiary_id AND need_type_id=NEW.need_type_id AND status='delivered' AND deleted_at IS NULL) THEN RAISE EXCEPTION 'Verification distribution must be delivered to this beneficiary for this need'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.verify_need_write() FROM PUBLIC,anon;
CREATE TRIGGER verify_need_write BEFORE INSERT OR UPDATE ON public.beneficiary_needs FOR EACH ROW EXECUTE FUNCTION app_private.verify_need_write();
CREATE FUNCTION app_private.distribution_verifies_need() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF NEW.status='delivered' AND NEW.deleted_at IS NULL AND NEW.beneficiary_id IS NOT NULL AND NEW.need_type_id IS NOT NULL AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
 INSERT INTO public.beneficiary_needs(organization_id,beneficiary_id,need_type_id,status,status_source,verified_at,verified_by,met_by_distribution_id,met_by_project_id) VALUES(NEW.organization_id,NEW.beneficiary_id,NEW.need_type_id,'met','manual',now(),auth.uid(),NEW.id,NEW.project_id)
 ON CONFLICT(beneficiary_id,need_type_id) DO UPDATE SET status='met',status_source='manual',verified_at=now(),verified_by=auth.uid(),met_by_distribution_id=NEW.id,met_by_project_id=NEW.project_id;
 END IF;
 INSERT INTO public.audit_logs(event_type,entity_type,entity_id,user_id,metadata) VALUES('distribution_recorded','distribution',NEW.id,auth.uid(),jsonb_build_object('organization_id',NEW.organization_id,'status',NEW.status,'batch_id',NEW.batch_id)); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_private.distribution_verifies_need() FROM PUBLIC,anon;
CREATE TRIGGER distribution_verifies_need AFTER INSERT OR UPDATE ON public.distributions FOR EACH ROW EXECUTE FUNCTION app_private.distribution_verifies_need();
NOTIFY pgrst, 'reload schema';