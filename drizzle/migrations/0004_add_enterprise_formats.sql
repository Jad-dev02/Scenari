DO $$ DECLARE c text; BEGIN
 SELECT conname INTO c FROM pg_constraint WHERE conrelid='public.conversions'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%target_format%';
 EXECUTE format('ALTER TABLE public.conversions DROP CONSTRAINT %I', c);
END $$;
ALTER TABLE public.conversions ADD CONSTRAINT conversions_target_format_check CHECK (target_format IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java'));

CREATE OR REPLACE FUNCTION public.reserve_conversion(p_input text, p_format text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE p public.profiles; v_id uuid; v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
 IF char_length(btrim(p_input)) = 0 OR char_length(p_input) > 15000 OR p_format NOT IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PROFILE_NOT_FOUND'; END IF;
 IF p.usage_month <> v_month THEN UPDATE public.profiles SET conversions_used = 0, usage_month = v_month WHERE id = p.id; p.conversions_used := 0; END IF;
 IF p.plan_tier = 'free' AND p.conversions_used >= 5 THEN RAISE EXCEPTION 'MONTHLY_LIMIT'; END IF;
 UPDATE public.profiles SET conversions_used = conversions_used + 1 WHERE id = p.id;
 INSERT INTO public.conversions(user_id,input_text,target_format) VALUES(p.id,p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.reserve_guest_conversion(p_fingerprint text, p_input text, p_format text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_used integer; v_id uuid;
BEGIN
 IF char_length(btrim(p_input)) = 0 OR char_length(p_input) > 15000 OR p_format NOT IN ('playwright','playwright_ts','cypress','gherkin','playwright_csharp','playwright_java','selenium_java') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 INSERT INTO public.guest_trials(fingerprint) VALUES(p_fingerprint) ON CONFLICT DO NOTHING;
 SELECT conversions_used INTO v_used FROM public.guest_trials WHERE fingerprint = p_fingerprint FOR UPDATE;
 IF v_used >= 3 THEN RAISE EXCEPTION 'GUEST_LIMIT'; END IF;
 UPDATE public.guest_trials SET conversions_used = conversions_used + 1 WHERE fingerprint = p_fingerprint;
 INSERT INTO public.conversions(input_text,target_format) VALUES(p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END; $function$;