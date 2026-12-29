-- Stack Streak: one row per posted run. Runs are anonymous unless a name is given.
CREATE TABLE public.scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_name text,
  score integer NOT NULL,
  play_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scores_player_name_length CHECK (
    player_name IS NULL
    OR (char_length(player_name) BETWEEN 1 AND 12 AND player_name = btrim(player_name))
  ),
  CONSTRAINT scores_score_range CHECK (score BETWEEN 0 AND 100000)
);

-- Serves the daily board: best score first, earliest run wins a tie.
CREATE INDEX scores_daily_board_idx
  ON public.scores (play_date, score DESC, created_at ASC, id ASC);

-- Browsers may read rows and add rows, nothing else. created_at is not in the
-- insert grant, so a caller cannot backdate a run to win a tie.
REVOKE ALL ON public.scores FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.scores TO anon, authenticated;
GRANT INSERT (id, player_name, score, play_date) ON public.scores TO anon, authenticated;
GRANT ALL ON public.scores TO service_role;

ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;

-- The read policy needs to know which rows are in today's top 20. A policy cannot
-- query its own table, so this helper does it. It lives in a schema that the public
-- API does not serve, and returns only ids that the policy makes readable anyway.
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE FUNCTION private.todays_top_score_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.id
  FROM public.scores AS s
  WHERE s.play_date = (now() AT TIME ZONE 'utc')::date
  ORDER BY s.score DESC, s.created_at ASC, s.id ASC
  LIMIT 20
$$;

REVOKE ALL ON FUNCTION private.todays_top_score_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.todays_top_score_ids() TO anon, authenticated, service_role;

CREATE POLICY "Anyone can read today's top 20"
  ON public.scores
  FOR SELECT
  TO anon, authenticated
  USING (id IN (SELECT private.todays_top_score_ids()));

-- A run counts for the UTC date it started on. The 15 minute grace lets a run that
-- starts just before midnight UTC still be posted to the day it was played.
CREATE POLICY "Anyone can add a score for today"
  ON public.scores
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    play_date IN (
      (now() AT TIME ZONE 'utc')::date,
      ((now() - interval '15 minutes') AT TIME ZONE 'utc')::date
    )
  );

-- No UPDATE or DELETE grant or policy exists, so both are refused.