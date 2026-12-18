-- Run through the privileged database query tool; all test data is rolled back.
BEGIN;
DO $test$
DECLARE
 t text;
 p record;
 i integer;
 blocked boolean;
 test_user uuid := gen_random_uuid();
 ip_one text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
 ip_two text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
 guest_fingerprint text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
BEGIN
 FOREACH t IN ARRAY ARRAY['profiles','conversions','guest_trials','conversion_request_windows'] LOOP
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = ('public.' || t)::regclass) THEN RAISE EXCEPTION 'RLS disabled: %', t; END IF;
  IF has_table_privilege('anon','public.' || t,'SELECT') OR has_table_privilege('authenticated','public.' || t,'INSERT') OR has_table_privilege('authenticated','public.' || t,'UPDATE') OR has_table_privilege('authenticated','public.' || t,'DELETE') THEN RAISE EXCEPTION 'Client privileges too broad: %', t; END IF;
 END LOOP;
 FOR p IN SELECT oid, proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND prosecdef LOOP
  IF has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') THEN RAISE EXCEPTION 'Client can execute privileged function: %',p.proname; END IF;
 END LOOP;

 -- The sixteenth request from the same IP is blocked, even for a different user.
 FOR i IN 1..15 LOOP PERFORM public.check_conversion_burst(test_user,ip_one); END LOOP;
 blocked := false;
 BEGIN
  PERFORM public.check_conversion_burst(gen_random_uuid(),ip_one);
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM <> 'BURST_LIMIT' THEN RAISE; END IF;
  blocked := true;
 END;
 IF NOT blocked THEN RAISE EXCEPTION 'Sixteenth IP request was not blocked'; END IF;

 -- A user cannot evade the limit by changing IP address.
 blocked := false;
 BEGIN
  PERFORM public.check_conversion_burst(test_user,ip_two);
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM <> 'BURST_LIMIT' THEN RAISE; END IF;
  blocked := true;
 END;
 IF NOT blocked THEN RAISE EXCEPTION 'Sixteenth user request was not blocked'; END IF;

 -- Expired requests no longer count; successful checks retain only live timestamps.
 UPDATE public.conversion_request_windows SET requests = ARRAY[clock_timestamp() - interval '61 seconds'] WHERE scope IN ('ip:' || ip_one,'user:' || test_user::text);
 PERFORM public.check_conversion_burst(test_user,ip_one);
 IF EXISTS (SELECT 1 FROM public.conversion_request_windows WHERE scope IN ('ip:' || ip_one,'user:' || test_user::text) AND cardinality(requests) <> 1) THEN RAISE EXCEPTION 'Rolling minute did not expire'; END IF;

 -- Five guest reservations succeed; the sixth is rejected without changing usage.
 FOR i IN 1..5 LOOP PERFORM public.reserve_guest_conversion(guest_fingerprint,'Guest quota test','gherkin'); END LOOP;
 blocked := false;
 BEGIN
  PERFORM public.reserve_guest_conversion(guest_fingerprint,'Guest quota test','gherkin');
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM <> 'GUEST_LIMIT' THEN RAISE; END IF;
  blocked := true;
 END;
 IF NOT blocked THEN RAISE EXCEPTION 'Sixth guest conversion was not blocked'; END IF;
 IF (SELECT conversions_used FROM public.guest_trials WHERE fingerprint = guest_fingerprint) <> 5 THEN RAISE EXCEPTION 'Guest quota did not retain exactly five uses'; END IF;
END;
$test$;
ROLLBACK;