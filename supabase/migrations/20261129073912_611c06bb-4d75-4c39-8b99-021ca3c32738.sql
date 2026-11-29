-- API entry points are invokers; protected implementations remain internal.
ALTER FUNCTION public.register_organization(text,text,text,text,text,text,text,text,text,text,text,text,jsonb) SET SCHEMA app_private;
CREATE FUNCTION public.register_organization(_org_name text, _org_slug text, _org_type text, _description text DEFAULT NULL, _email text DEFAULT NULL, _phone text DEFAULT NULL, _website text DEFAULT NULL, _address text DEFAULT NULL, _country text DEFAULT NULL, _county text DEFAULT NULL, _registration_number text DEFAULT NULL, _subscription_tier text DEFAULT 'free', _features_enabled jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT app_private.register_organization(_org_name,_org_slug,_org_type,_description,_email,_phone,_website,_address,_country,_county,_registration_number,_subscription_tier,_features_enabled) $$;
REVOKE ALL ON FUNCTION public.register_organization(text,text,text,text,text,text,text,text,text,text,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.register_organization(text,text,text,text,text,text,text,text,text,text,text,text,jsonb) TO authenticated,service_role;

ALTER FUNCTION public.accept_invitation(text) SET SCHEMA app_private;
CREATE FUNCTION public.accept_invitation(_token text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT app_private.accept_invitation(_token) $$;
REVOKE ALL ON FUNCTION public.accept_invitation(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.accept_invitation(text) TO authenticated,service_role;

ALTER FUNCTION public.get_invitation_preview(text) SET SCHEMA app_private;
CREATE FUNCTION public.get_invitation_preview(_token text) RETURNS TABLE(organization_name text,role_display_name text,email text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM app_private.get_invitation_preview(_token) $$;
REVOKE ALL ON FUNCTION public.get_invitation_preview(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_invitation_preview(text) TO anon,authenticated,service_role;
GRANT USAGE ON SCHEMA app_private TO anon;

-- Serialize registrations for an account to make the ten-minute limit race-safe.
DO $$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef(oid) INTO d FROM pg_proc WHERE pronamespace='app_private'::regnamespace AND proname='register_organization';
 d := replace(d, 'IF EXISTS (SELECT 1 FROM organization_members', 'PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 471));' || E'\n  IF EXISTS (SELECT 1 FROM organization_members');
 EXECUTE d;
END $$;

CREATE OR REPLACE FUNCTION app_private.guard_last_org_admin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='public' AS $$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.rbac_roles WHERE id=NEW.role_id AND organization_id=NEW.organization_id AND is_active)
       OR NOT EXISTS (SELECT 1 FROM public.organization_members WHERE user_id=NEW.user_id AND organization_id=NEW.organization_id) THEN
      RAISE EXCEPTION 'Role and member must belong to the assignment organisation';
    END IF;
  END IF;
  IF TG_OP <> 'INSERT' THEN
    -- Lock the organisation row before checking other admins so simultaneous removals serialize.
    PERFORM 1 FROM public.organizations WHERE id=OLD.organization_id FOR UPDATE;
    IF OLD.is_active AND EXISTS (SELECT 1 FROM public.rbac_roles WHERE id=OLD.role_id AND name='org_admin')
       AND (TG_OP='DELETE' OR NOT NEW.is_active OR NEW.role_id<>OLD.role_id OR NEW.user_id<>OLD.user_id OR NEW.organization_id<>OLD.organization_id)
       AND NOT EXISTS (SELECT 1 FROM public.rbac_user_role_assignments a JOIN public.rbac_roles r ON r.id=a.role_id
                       WHERE a.organization_id=OLD.organization_id AND a.is_active AND r.name='org_admin' AND r.is_active
                         AND a.user_id<>OLD.user_id)
       AND EXISTS (SELECT 1 FROM public.organizations WHERE id=OLD.organization_id) THEN
      RAISE EXCEPTION 'This is the last active organisation admin. Assign another admin first.';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER guard_last_org_admin ON public.rbac_user_role_assignments;
CREATE TRIGGER guard_last_org_admin BEFORE INSERT OR UPDATE OR DELETE ON public.rbac_user_role_assignments FOR EACH ROW EXECUTE FUNCTION app_private.guard_last_org_admin();
REVOKE ALL ON FUNCTION app_private.guard_last_org_admin() FROM PUBLIC,anon,authenticated;

-- Token-only public endpoints require a real expiry.
DO $$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef(oid) INTO d FROM pg_proc WHERE proname='get_stakeholder_portal_data' AND pronamespace='public'::regnamespace;
 d := replace(d,'(token_expires_at IS NULL OR token_expires_at > now())','(token_expires_at IS NOT NULL AND token_expires_at > now())');
 EXECUTE d;
 SELECT pg_get_functiondef(oid) INTO d FROM pg_proc WHERE proname='get_shared_beneficiary_profile' AND pronamespace='public'::regnamespace;
 d := replace(d,'IF lnk.expires_at < now() THEN','IF lnk.expires_at IS NULL OR lnk.expires_at <= now() THEN');
 EXECUTE d;
END $$;

-- Preserve authenticated policy expressions while removing anonymous helper execution paths.
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT schemaname,tablename,policyname,roles FROM pg_policies
  WHERE ('public'=ANY(roles) OR 'anon'=ANY(roles)) AND
   (coalesce(qual,'')||coalesce(with_check,'')) ~ '(has_role|user_belongs_to_org|user_has_permission|is_super_admin|get_user_role|get_user_organization_id|get_org_member_role|is_donor_of_beneficiary|has_valid_photo_consent|can_view_sensitive_life_events|get_user_permissions)'
 LOOP EXECUTE format('ALTER POLICY %I ON %I.%I TO authenticated',r.policyname,r.schemaname,r.tablename); END LOOP;
END $$;
NOTIFY pgrst, 'reload schema';