CREATE OR REPLACE FUNCTION public.get_user_current_organization(_user_id uuid)
RETURNS TABLE(organization_id uuid, organization_name text, organization_slug text, user_role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT
    o.id AS organization_id,
    o.name AS organization_name,
    o.slug AS organization_slug,
    om.role AS user_role
  FROM public.organization_members om
  JOIN public.organizations o ON o.id = om.organization_id
  WHERE om.user_id = (select auth.uid())
    AND om.is_primary = true
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.switch_user_organization(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  caller_id uuid := (select auth.uid());
BEGIN
  IF caller_id IS NULL THEN
    RETURN false;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE user_id = caller_id
      AND organization_id = _org_id
  ) THEN
    RETURN false;
  END IF;

  UPDATE public.organization_members
  SET is_primary = false
  WHERE user_id = caller_id;

  UPDATE public.organization_members
  SET is_primary = true
  WHERE user_id = caller_id
    AND organization_id = _org_id;

  RETURN true;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_current_organization(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.switch_user_organization(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_current_organization(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.switch_user_organization(uuid, uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';