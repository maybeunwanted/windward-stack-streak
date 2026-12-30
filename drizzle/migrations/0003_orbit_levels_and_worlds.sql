ALTER TABLE public.orbit_scores ADD COLUMN level text NOT NULL DEFAULT 'medium' CHECK (level IN ('easy', 'medium', 'hard'));
GRANT INSERT (level) ON public.orbit_scores TO anon, authenticated;
DROP INDEX public.orbit_scores_daily_idx;
CREATE INDEX orbit_scores_daily_idx ON public.orbit_scores (play_date, level, score DESC, created_at, id);
CREATE OR REPLACE FUNCTION private.orbit_top_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT ranked.id FROM (
    SELECT s.id, row_number() OVER (PARTITION BY s.level ORDER BY s.score DESC, s.created_at ASC, s.id ASC) AS place
    FROM public.orbit_scores s
    WHERE s.play_date = ((now() AT TIME ZONE 'utc')::date)
  ) ranked WHERE ranked.place <= 20
$$;

CREATE TYPE public.app_role AS ENUM ('creator');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
-- One creator, whatever happens at the same moment.
CREATE UNIQUE INDEX user_roles_one_creator ON public.user_roles (role) WHERE role = 'creator';

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE FUNCTION public.builder_access() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN public.has_role(auth.uid(), 'creator') THEN 'mine'
    WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'creator') THEN 'taken'
    ELSE 'open'
  END
$$;
REVOKE EXECUTE ON FUNCTION public.builder_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.builder_access() TO authenticated;

CREATE FUNCTION public.claim_builder() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), 'creator') ON CONFLICT DO NOTHING;
  RETURN public.builder_access();
END
$$;
REVOKE EXECUTE ON FUNCTION public.claim_builder() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_builder() TO authenticated;

CREATE TABLE public.orbit_worlds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  level text NOT NULL DEFAULT 'medium' CHECK (level IN ('easy', 'medium', 'hard')),
  stages jsonb NOT NULL CHECK (jsonb_typeof(stages) = 'array' AND jsonb_array_length(stages) BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orbit_worlds_owner_idx ON public.orbit_worlds (owner_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbit_worlds TO authenticated;
GRANT ALL ON public.orbit_worlds TO service_role;
ALTER TABLE public.orbit_worlds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Creator manages own worlds" ON public.orbit_worlds FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.has_role(auth.uid(), 'creator'))
  WITH CHECK (owner_id = auth.uid() AND public.has_role(auth.uid(), 'creator'));