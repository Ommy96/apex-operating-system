DO $do$ DECLARE d text; BEGIN
  d := pg_get_functiondef('app_private.sponsor_profile_pack(uuid)'::regprocedure);
  IF position($q$nullif(concat_ws(', ', nullif(trim(coalesce(o.physical_address,o.address)),''), nullif(trim(o.country),'')),'')$q$ IN d) = 0 THEN RAISE EXCEPTION 'place expression not found'; END IF;
  d := replace(d, $q$nullif(concat_ws(', ', nullif(trim(coalesce(o.physical_address,o.address)),''), nullif(trim(o.country),'')),'')$q$, $q$nullif(trim(o.country),'')$q$);
  EXECUTE d;
END $do$;
NOTIFY pgrst, 'reload schema';