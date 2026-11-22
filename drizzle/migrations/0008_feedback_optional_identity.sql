CREATE OR REPLACE FUNCTION public.submit_feedback(p_user_id uuid DEFAULT NULL, p_user_email text DEFAULT NULL, p_category text DEFAULT NULL, p_message text DEFAULT NULL, p_output_format text DEFAULT NULL, p_ip_hash text DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_scope text; v_scopes text[]; v_now timestamptz; v_id uuid;
BEGIN
 IF p_ip_hash IS NULL OR p_ip_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'INVALID_IDENTITY'; END IF;
 v_scopes := ARRAY['feedback:ip:' || p_ip_hash];
 IF p_user_id IS NOT NULL THEN v_scopes := array_append(v_scopes, 'feedback:user:' || p_user_id::text); END IF;
 FOR v_scope IN SELECT unnest(v_scopes) ORDER BY 1 LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended(v_scope, 0));
 END LOOP;
 v_now := clock_timestamp();
 IF (SELECT count(*) FROM public.feedback WHERE ip_hash = p_ip_hash AND created_at > v_now - interval '24 hours') >= 3
 OR (p_user_id IS NOT NULL AND (SELECT count(*) FROM public.feedback WHERE user_id = p_user_id AND created_at > v_now - interval '24 hours') >= 3) THEN
  RAISE EXCEPTION 'FEEDBACK_LIMIT';
 END IF;
 INSERT INTO public.feedback(user_id,user_email,category,message,output_format,ip_hash,created_at)
 VALUES(p_user_id,p_user_email,p_category,p_message,p_output_format,p_ip_hash,v_now) RETURNING id INTO v_id;
 RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_feedback(uuid,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_feedback(uuid,text,text,text,text,text) TO service_role;