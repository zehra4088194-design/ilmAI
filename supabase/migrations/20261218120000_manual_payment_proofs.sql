BEGIN;
CREATE TABLE IF NOT EXISTS public.payment_proofs (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  account_email text NOT NULL DEFAULT '',
  payer_name text NOT NULL,
  payer_phone text NOT NULL,
  context text NOT NULL DEFAULT '',
  image_path text NOT NULL UNIQUE,
  image_type text NOT NULL,
  request_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'rejected')),
  email_sent_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payment_proofs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payment_proofs TO service_role;
CREATE INDEX IF NOT EXISTS payment_proofs_created ON public.payment_proofs(created_at DESC);
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('payment-proofs', 'payment-proofs', false, 5242880, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO UPDATE SET public=false, file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;
COMMIT;
