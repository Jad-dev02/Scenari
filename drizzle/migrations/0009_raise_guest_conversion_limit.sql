CREATE OR REPLACE FUNCTION public.reserve_guest_conversion(p_fingerprint text, p_input text, p_format text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE v_used integer; v_id uuid;
BEGIN
 IF p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$' OR p_input IS NULL OR char_length(btrim(p_input)) = 0 OR char_length(p_input) > 12000 OR p_format IS NULL OR p_format NOT IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 INSERT INTO public.guest_trials(fingerprint) VALUES(p_fingerprint) ON CONFLICT DO NOTHING;
 SELECT conversions_used INTO v_used FROM public.guest_trials WHERE fingerprint = p_fingerprint FOR UPDATE;
 IF v_used >= 5 THEN RAISE EXCEPTION 'GUEST_LIMIT'; END IF;
 UPDATE public.guest_trials SET conversions_used = conversions_used + 1 WHERE fingerprint = p_fingerprint;
 INSERT INTO public.conversions(input_text,target_format) VALUES(p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.reserve_guest_conversion(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_guest_conversion(text, text, text) TO service_role;