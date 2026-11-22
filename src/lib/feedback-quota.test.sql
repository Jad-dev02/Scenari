-- Run through the privileged database data-query tool. All fixture writes roll back.
DO $$
DECLARE n integer; blocked boolean;
BEGIN
 BEGIN
  -- Three per authenticated user, even when their IP changes.
  FOR n IN 1..3 LOOP
   PERFORM public.submit_feedback('f6c1ecb3-9cd5-4787-bcfe-2fd2fbb491d0', NULL, 'Other', 'Quota verification fixture', 'gherkin', md5('feedback-user-test-' || n) || md5('feedback-user-test-' || n));
  END LOOP;
  blocked := false;
  BEGIN
   PERFORM public.submit_feedback('f6c1ecb3-9cd5-4787-bcfe-2fd2fbb491d0', NULL, 'Other', 'Quota verification fixture', 'gherkin', repeat('a',64));
  EXCEPTION WHEN OTHERS THEN
   IF SQLERRM <> 'FEEDBACK_LIMIT' THEN RAISE; END IF;
   blocked := true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Fourth submission by the same user was accepted'; END IF;

  -- Three per IP shared by guest and signed-in submissions.
  PERFORM public.submit_feedback(NULL,NULL,'Other','Quota verification fixture','gherkin',repeat('b',64));
  PERFORM public.submit_feedback('e84761d0-7327-4f02-a4e0-bb1ef0481581',NULL,'Other','Quota verification fixture','gherkin',repeat('b',64));
  PERFORM public.submit_feedback(NULL,NULL,'Other','Quota verification fixture','gherkin',repeat('b',64));
  blocked := false;
  BEGIN
   PERFORM public.submit_feedback(NULL,NULL,'Other','Quota verification fixture','gherkin',repeat('b',64));
  EXCEPTION WHEN OTHERS THEN
   IF SQLERRM <> 'FEEDBACK_LIMIT' THEN RAISE; END IF;
   blocked := true;
  END;
  IF NOT blocked THEN RAISE EXCEPTION 'Fourth submission from the same IP was accepted'; END IF;

  -- Only submissions inside the rolling 24 hours count.
  FOR n IN 1..3 LOOP
   INSERT INTO public.feedback(category,message,output_format,ip_hash,created_at)
   VALUES('Other','Quota verification fixture','gherkin',repeat('c',64),clock_timestamp() - interval '24 hours 1 minute');
  END LOOP;
  PERFORM public.submit_feedback(NULL,NULL,'Other','Quota verification fixture','gherkin',repeat('c',64));
  IF (SELECT count(*) FROM public.feedback WHERE ip_hash=repeat('c',64)) <> 4 THEN RAISE EXCEPTION 'Expired submissions did not release capacity'; END IF;

  IF has_table_privilege('anon','public.feedback','SELECT,INSERT,UPDATE,DELETE')
     OR has_table_privilege('authenticated','public.feedback','SELECT,INSERT,UPDATE,DELETE')
     OR has_function_privilege('authenticated','public.submit_feedback(uuid,text,text,text,text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'Client feedback access is not blocked';
  END IF;
  RAISE EXCEPTION USING ERRCODE='P0002', MESSAGE='ROLLBACK_FEEDBACK_FIXTURES';
 EXCEPTION WHEN no_data_found THEN
  IF SQLERRM <> 'ROLLBACK_FEEDBACK_FIXTURES' THEN RAISE; END IF;
 END;
END;
$$;