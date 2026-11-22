CREATE TABLE public.feedback (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid,
 user_email text,
 category text NOT NULL CHECK (category IN ('Bug report','Feature request','Test quality','Other')),
 message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 1000),
 output_format text NOT NULL CHECK (output_format IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java')),
 ip_hash text NOT NULL CHECK (ip_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT feedback_word_limit CHECK (cardinality(regexp_split_to_array(btrim(message), '\s+')) <= 150)
);
GRANT ALL ON public.feedback TO service_role;
REVOKE ALL ON public.feedback FROM PUBLIC, anon, authenticated;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE INDEX feedback_user_created ON public.feedback(user_id, created_at);
CREATE INDEX feedback_ip_created ON public.feedback(ip_hash, created_at);
CREATE FUNCTION public.submit_feedback(p_user_id uuid, p_user_email text, p_category text, p_message text, p_output_format text, p_ip_hash text) RETURNS uuid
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