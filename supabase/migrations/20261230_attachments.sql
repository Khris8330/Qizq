-- Giggi #12: File attachments (deliverables, messages, proposals)
-- Run in Supabase SQL Editor if migrations are not auto-applied.

-- Metadata table
CREATE TABLE IF NOT EXISTS public.attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('deliverable', 'message', 'proposal')),
  contract_id UUID REFERENCES public.contracts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE,
  proposal_id UUID REFERENCES public.proposals(id) ON DELETE CASCADE,
  uploader_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT attachments_kind_ref CHECK (
    (kind = 'deliverable' AND contract_id IS NOT NULL)
    OR (kind = 'message' AND conversation_id IS NOT NULL)
    OR (kind = 'proposal' AND proposal_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS attachments_contract_id_idx ON public.attachments(contract_id);
CREATE INDEX IF NOT EXISTS attachments_conversation_id_idx ON public.attachments(conversation_id);
CREATE INDEX IF NOT EXISTS attachments_proposal_id_idx ON public.attachments(proposal_id);
CREATE INDEX IF NOT EXISTS attachments_message_id_idx ON public.attachments(message_id);

ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachments_select" ON public.attachments;
CREATE POLICY "attachments_select" ON public.attachments
  FOR SELECT TO authenticated
  USING (
    uploader_id = auth.uid()
    OR (
      kind = 'deliverable'
      AND contract_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.contracts c
        WHERE c.id = attachments.contract_id
          AND (c.client_id = auth.uid() OR c.freelancer_id = auth.uid())
      )
    )
    OR (
      kind = 'message'
      AND conversation_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.conversations cv
        WHERE cv.id = attachments.conversation_id
          AND (cv.participant_1 = auth.uid() OR cv.participant_2 = auth.uid())
      )
    )
    OR (
      kind = 'proposal'
      AND proposal_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.proposals p
        JOIN public.jobs j ON j.id = p.job_id
        WHERE p.id = attachments.proposal_id
          AND (p.freelancer_id = auth.uid() OR j.client_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "attachments_insert" ON public.attachments;
CREATE POLICY "attachments_insert" ON public.attachments
  FOR INSERT TO authenticated
  WITH CHECK (uploader_id = auth.uid());

DROP POLICY IF EXISTS "attachments_delete" ON public.attachments;
CREATE POLICY "attachments_delete" ON public.attachments
  FOR DELETE TO authenticated
  USING (uploader_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.attachments TO authenticated;

-- Optional: link message rows to files (content can still hold caption)
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS attachment_path TEXT;

-- Storage bucket (private)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'giggi-attachments',
  'giggi-attachments',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/zip',
    'application/x-zip-compressed',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types,
  public = false;

-- Storage policies: path = {kind}/{entity_id}/{user_id}/{filename}
DROP POLICY IF EXISTS "giggi_attachments_select" ON storage.objects;
CREATE POLICY "giggi_attachments_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'giggi-attachments'
    AND (
      (storage.foldername(name))[3] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.attachments a
        WHERE a.storage_path = name
          AND (
            a.uploader_id = auth.uid()
            OR (
              a.kind = 'deliverable' AND a.contract_id IS NOT NULL
              AND EXISTS (
                SELECT 1 FROM public.contracts c
                WHERE c.id = a.contract_id
                  AND (c.client_id = auth.uid() OR c.freelancer_id = auth.uid())
              )
            )
            OR (
              a.kind = 'message' AND a.conversation_id IS NOT NULL
              AND EXISTS (
                SELECT 1 FROM public.conversations cv
                WHERE cv.id = a.conversation_id
                  AND (cv.participant_1 = auth.uid() OR cv.participant_2 = auth.uid())
              )
            )
            OR (
              a.kind = 'proposal' AND a.proposal_id IS NOT NULL
              AND EXISTS (
                SELECT 1 FROM public.proposals p
                JOIN public.jobs j ON j.id = p.job_id
                WHERE p.id = a.proposal_id
                  AND (p.freelancer_id = auth.uid() OR j.client_id = auth.uid())
              )
            )
          )
      )
    )
  );

DROP POLICY IF EXISTS "giggi_attachments_insert" ON storage.objects;
CREATE POLICY "giggi_attachments_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'giggi-attachments'
    AND (storage.foldername(name))[3] = auth.uid()::text
  );

DROP POLICY IF EXISTS "giggi_attachments_delete" ON storage.objects;
CREATE POLICY "giggi_attachments_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'giggi-attachments'
    AND (storage.foldername(name))[3] = auth.uid()::text
  );
