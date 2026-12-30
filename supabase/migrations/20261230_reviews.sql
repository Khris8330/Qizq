-- #14 Ratings & reviews
-- One review per (contract, reviewer). Both client and freelancer can rate after completion.

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_no_self CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT reviews_one_per_contract_reviewer UNIQUE (contract_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS reviews_reviewee_id_idx ON public.reviews (reviewee_id);
CREATE INDEX IF NOT EXISTS reviews_contract_id_idx ON public.reviews (contract_id);
CREATE INDEX IF NOT EXISTS reviews_reviewer_id_idx ON public.reviews (reviewer_id);

-- Ensure profile aggregates exist
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS average_rating numeric(3,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reviews_count integer DEFAULT 0;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Public can read public reviews (authenticated app users)
DROP POLICY IF EXISTS "reviews_select_public" ON public.reviews;
CREATE POLICY "reviews_select_public"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (is_public = true OR reviewer_id = auth.uid() OR reviewee_id = auth.uid());

-- Insert only if you are a party on a completed contract and reviewing the other party
DROP POLICY IF EXISTS "reviews_insert_party" ON public.reviews;
CREATE POLICY "reviews_insert_party"
  ON public.reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.contracts c
      WHERE c.id = contract_id
        AND c.status = 'completed'
        AND (
          (c.client_id = auth.uid() AND c.freelancer_id = reviewee_id)
          OR (c.freelancer_id = auth.uid() AND c.client_id = reviewee_id)
        )
    )
  );

-- Update own review only
DROP POLICY IF EXISTS "reviews_update_own" ON public.reviews;
CREATE POLICY "reviews_update_own"
  ON public.reviews FOR UPDATE
  TO authenticated
  USING (reviewer_id = auth.uid())
  WITH CHECK (reviewer_id = auth.uid());

-- Optional: allow delete own review
DROP POLICY IF EXISTS "reviews_delete_own" ON public.reviews;
CREATE POLICY "reviews_delete_own"
  ON public.reviews FOR DELETE
  TO authenticated
  USING (reviewer_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;

-- Recalculate average_rating + reviews_count on the reviewee profile
CREATE OR REPLACE FUNCTION public.refresh_profile_rating(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  avg_r numeric;
  cnt integer;
BEGIN
  SELECT
    COALESCE(ROUND(AVG(rating)::numeric, 2), 0),
    COUNT(*)::integer
  INTO avg_r, cnt
  FROM public.reviews
  WHERE reviewee_id = p_user_id
    AND is_public = true;

  UPDATE public.profiles
  SET
    average_rating = avg_r,
    reviews_count = cnt,
    updated_at = now()
  WHERE id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.refresh_profile_rating(uuid) TO authenticated;

-- Keep aggregates in sync on insert/update/delete
CREATE OR REPLACE FUNCTION public.reviews_after_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.refresh_profile_rating(OLD.reviewee_id);
    RETURN OLD;
  END IF;
  PERFORM public.refresh_profile_rating(NEW.reviewee_id);
  IF TG_OP = 'UPDATE' AND OLD.reviewee_id IS DISTINCT FROM NEW.reviewee_id THEN
    PERFORM public.refresh_profile_rating(OLD.reviewee_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reviews_refresh_rating ON public.reviews;
CREATE TRIGGER reviews_refresh_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.reviews_after_change();
