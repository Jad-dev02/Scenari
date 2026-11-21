REVOKE ALL ON TABLE public.profiles, public.conversions, public.guest_trials FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.profiles, public.conversions TO authenticated;
GRANT ALL ON TABLE public.profiles, public.conversions, public.guest_trials TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_trials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON FUNCTION public.create_scenari_profile() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_scenari_profile() TO service_role;
REVOKE ALL ON FUNCTION public.reserve_conversion(text, text) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.reserve_conversion(text, text) IS 'DEPRECATED: client execution revoked; use service-only reserve_conversion_for_user after JWT validation.';
REVOKE ALL ON FUNCTION public.reserve_guest_conversion(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_conversion(uuid, text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_guest_conversion(text, text, text), public.finish_conversion(uuid, text, boolean, text) TO service_role;

CREATE TABLE public.conversion_request_windows (
 scope text PRIMARY KEY,
 requests timestamptz[] NOT NULL DEFAULT ARRAY[]::timestamptz[],
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON TABLE public.conversion_request_windows TO service_role;
REVOKE ALL ON TABLE public.conversion_request_windows FROM PUBLIC, anon, authenticated;
ALTER TABLE public.conversion_request_windows ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_conversion_burst(p_user_id uuid, p_ip_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE v_scope text; v_scopes text[]; v_requests timestamptz[]; v_now timestamptz := clock_timestamp();
BEGIN
 IF p_ip_hash IS NULL OR p_ip_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'INVALID_IDENTITY'; END IF;
 v_scopes := ARRAY['ip:' || p_ip_hash];
 IF p_user_id IS NOT NULL THEN v_scopes := array_append(v_scopes, 'user:' || p_user_id::text); END IF;
 FOR v_scope IN SELECT unnest(v_scopes) ORDER BY 1 LOOP
  INSERT INTO public.conversion_request_windows(scope) VALUES(v_scope) ON CONFLICT DO NOTHING;
  SELECT requests INTO v_requests FROM public.conversion_request_windows WHERE scope = v_scope FOR UPDATE;
  SELECT coalesce(array_agg(t ORDER BY t), ARRAY[]::timestamptz[]) INTO v_requests FROM unnest(v_requests) AS t WHERE t > v_now - interval '1 minute';
  IF cardinality(v_requests) >= 15 THEN RAISE EXCEPTION 'BURST_LIMIT'; END IF;
  UPDATE public.conversion_request_windows SET requests = array_append(v_requests, v_now), updated_at = v_now WHERE scope = v_scope;
 END LOOP;
END;
$function$;
REVOKE ALL ON FUNCTION public.check_conversion_burst(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_conversion_burst(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_conversion_for_user(p_user_id uuid, p_input text, p_format text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE p public.profiles; v_id uuid; v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
 IF p_input IS NULL OR char_length(btrim(p_input)) = 0 OR char_length(p_input) > 12000 OR p_format IS NULL OR p_format NOT IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id = p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PROFILE_NOT_FOUND'; END IF;
 IF p.usage_month <> v_month THEN UPDATE public.profiles SET conversions_used = 0, usage_month = v_month WHERE id = p.id; p.conversions_used := 0; END IF;
 IF p.plan_tier = 'free' AND p.conversions_used >= 5 THEN RAISE EXCEPTION 'MONTHLY_LIMIT'; END IF;
 UPDATE public.profiles SET conversions_used = conversions_used + 1 WHERE id = p.id;
 INSERT INTO public.conversions(user_id,input_text,target_format) VALUES(p.id,p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.reserve_conversion_for_user(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_conversion_for_user(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_guest_conversion(p_fingerprint text, p_input text, p_format text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE v_used integer; v_id uuid;
BEGIN
 IF p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$' OR p_input IS NULL OR char_length(btrim(p_input)) = 0 OR char_length(p_input) > 12000 OR p_format IS NULL OR p_format NOT IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 INSERT INTO public.guest_trials(fingerprint) VALUES(p_fingerprint) ON CONFLICT DO NOTHING;
 SELECT conversions_used INTO v_used FROM public.guest_trials WHERE fingerprint = p_fingerprint FOR UPDATE;
 IF v_used >= 3 THEN RAISE EXCEPTION 'GUEST_LIMIT'; END IF;
 UPDATE public.guest_trials SET conversions_used = conversions_used + 1 WHERE fingerprint = p_fingerprint;
 INSERT INTO public.conversions(input_text,target_format) VALUES(p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.reserve_guest_conversion(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_guest_conversion(text, text, text) TO service_role;