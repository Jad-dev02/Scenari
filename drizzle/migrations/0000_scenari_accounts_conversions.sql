CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 email text NOT NULL DEFAULT '',
 plan_tier text NOT NULL DEFAULT 'free',
 conversions_used integer NOT NULL DEFAULT 0,
 usage_month date NOT NULL DEFAULT date_trunc('month', now() AT TIME ZONE 'UTC')::date,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_profile ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE FUNCTION public.create_scenari_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN INSERT INTO public.profiles(id, email) VALUES (NEW.id, coalesce(NEW.email, '')); RETURN NEW; END; $$;
CREATE TRIGGER scenari_profile_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_scenari_profile();
INSERT INTO public.profiles(id, email) SELECT id, coalesce(email, '') FROM auth.users ON CONFLICT DO NOTHING;
CREATE TABLE public.conversions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
 input_text text NOT NULL CHECK (char_length(input_text) BETWEEN 1 AND 15000),
 target_format text NOT NULL CHECK (target_format IN ('playwright','gherkin')),
 output_code text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','failed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.conversions TO authenticated;
GRANT ALL ON public.conversions TO service_role;
ALTER TABLE public.conversions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_conversions ON public.conversions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX conversion_user_month ON public.conversions(user_id, created_at);
CREATE FUNCTION public.reserve_conversion(p_input text, p_format text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles; v_id uuid; v_month date := date_trunc('month', now() AT TIME ZONE 'UTC')::date;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'SIGN_IN_REQUIRED'; END IF;
 IF char_length(btrim(p_input)) = 0 OR char_length(p_input) > 15000 OR p_format NOT IN ('playwright','gherkin') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 SELECT * INTO p FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PROFILE_NOT_FOUND'; END IF;
 IF p.usage_month <> v_month THEN UPDATE public.profiles SET conversions_used = 0, usage_month = v_month WHERE id = p.id; p.conversions_used := 0; END IF;
 IF p.plan_tier = 'free' AND p.conversions_used >= 5 THEN RAISE EXCEPTION 'MONTHLY_LIMIT'; END IF;
 UPDATE public.profiles SET conversions_used = conversions_used + 1 WHERE id = p.id;
 INSERT INTO public.conversions(user_id,input_text,target_format) VALUES(p.id,p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.reserve_conversion(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_conversion(text,text) TO authenticated;
CREATE TABLE public.guest_trials (fingerprint text PRIMARY KEY, conversions_used integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.guest_trials TO service_role;
ALTER TABLE public.guest_trials ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.reserve_guest_conversion(p_fingerprint text, p_input text, p_format text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_used integer; v_id uuid;
BEGIN
 IF char_length(btrim(p_input)) = 0 OR char_length(p_input) > 15000 OR p_format NOT IN ('playwright','gherkin') THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
 INSERT INTO public.guest_trials(fingerprint) VALUES(p_fingerprint) ON CONFLICT DO NOTHING;
 SELECT conversions_used INTO v_used FROM public.guest_trials WHERE fingerprint = p_fingerprint FOR UPDATE;
 IF v_used >= 3 THEN RAISE EXCEPTION 'GUEST_LIMIT'; END IF;
 UPDATE public.guest_trials SET conversions_used = conversions_used + 1 WHERE fingerprint = p_fingerprint;
 INSERT INTO public.conversions(input_text,target_format) VALUES(p_input,p_format) RETURNING id INTO v_id;
 RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.reserve_guest_conversion(text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_guest_conversion(text,text,text) TO service_role;
CREATE FUNCTION public.finish_conversion(p_id uuid, p_output text, p_failed boolean DEFAULT false, p_fingerprint text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversions;
BEGIN
 SELECT * INTO c FROM public.conversions WHERE id = p_id FOR UPDATE;
 IF NOT FOUND OR c.status <> 'pending' THEN RETURN; END IF;
 UPDATE public.conversions SET output_code = p_output, status = CASE WHEN p_failed THEN 'failed' ELSE 'completed' END WHERE id = p_id;
 IF p_failed THEN
  IF c.user_id IS NOT NULL THEN UPDATE public.profiles SET conversions_used = greatest(0, conversions_used - 1) WHERE id = c.user_id AND usage_month = date_trunc('month', c.created_at AT TIME ZONE 'UTC')::date;
  ELSIF p_fingerprint IS NOT NULL THEN UPDATE public.guest_trials SET conversions_used = greatest(0, conversions_used - 1) WHERE fingerprint = p_fingerprint; END IF;
 END IF;
END; $$;
REVOKE ALL ON FUNCTION public.finish_conversion(uuid,text,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_conversion(uuid,text,boolean,text) TO service_role;