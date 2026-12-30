ALTER TABLE public.orbit_scores DROP CONSTRAINT orbit_scores_score_check;
ALTER TABLE public.orbit_scores ADD CONSTRAINT orbit_scores_score_check CHECK (score BETWEEN 0 AND 1000000);