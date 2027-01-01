CREATE TABLE public.orbit_story_saves (
  token_hash text PRIMARY KEY CHECK (length(token_hash) = 64),
  easy integer NOT NULL DEFAULT 1 CHECK (easy BETWEEN 1 AND 101),
  medium integer NOT NULL DEFAULT 1 CHECK (medium BETWEEN 1 AND 101),
  hard integer NOT NULL DEFAULT 1 CHECK (hard BETWEEN 1 AND 101)
);
REVOKE ALL ON public.orbit_story_saves FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orbit_story_saves TO service_role;
ALTER TABLE public.orbit_story_saves ENABLE ROW LEVEL SECURITY;