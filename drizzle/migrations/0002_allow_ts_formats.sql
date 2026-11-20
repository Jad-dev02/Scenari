DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT oid FROM pg_proc WHERE proname IN ('reserve_conversion','reserve_guest_conversion') AND pronamespace = 'public'::regnamespace LOOP
    EXECUTE replace(pg_get_functiondef(r.oid), $q$NOT IN ('playwright','gherkin')$q$, $q$NOT IN ('playwright','playwright_ts','cypress','gherkin')$q$);
  END LOOP;
END $$;