DO $do$ DECLARE d text; BEGIN
  d := pg_get_functiondef('app_private.donor_institution_overview(uuid)'::regprocedure);
  d := replace(d, $x$lower(coalesce(a.status,''))$x$, $x$lower(coalesce(a.status::text,''))$x$);
  d := replace(d, $x$lower(coalesce(bs.status,''))$x$, $x$lower(coalesce(bs.status::text,''))$x$);
  d := replace(d, $x$lower(sr.status)$x$, $x$lower(sr.status::text)$x$);
  d := replace(d, $x$lower(coalesce(st.status,''))$x$, $x$lower(coalesce(st.status::text,''))$x$);
  EXECUTE d;
END $do$;
NOTIFY pgrst, 'reload schema';