CREATE OR REPLACE FUNCTION public.check_conversion_burst(p_user_id uuid DEFAULT NULL, p_ip_hash text DEFAULT NULL)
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