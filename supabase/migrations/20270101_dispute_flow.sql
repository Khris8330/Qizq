-- Stronger dispute / resolution fields on contracts
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS dispute_opened_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS dispute_category text,
  ADD COLUMN IF NOT EXISTS dispute_response text,
  ADD COLUMN IF NOT EXISTS dispute_response_by uuid REFERENCES public.profiles(id),
  ADD COLUMN IF NOT EXISTS dispute_response_at timestamptz;

COMMENT ON COLUMN public.contracts.dispute_category IS 'work_quality | incomplete | scope | payment | communication | other';
COMMENT ON COLUMN public.contracts.dispute_response IS 'Counterparty written response while dispute is open';
