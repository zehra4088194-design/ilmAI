import { randomUUID } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { sendAdminNotification } from '@/lib/adminMail';

export const PROOF_BUCKET = 'payment-proofs';
export type PaymentProof = {
  id: string;
  user_id: string | null;
  account_email: string;
  payer_name: string;
  payer_phone: string;
  context: string;
  image_path: string;
  image_type: string;
  request_hash: string;
  status: 'pending' | 'reviewed' | 'rejected';
  email_sent_at: string | null;
  created_at: string;
};

export async function savePaymentProof(
  input: Pick<
    PaymentProof,
    'id' | 'user_id' | 'account_email' | 'payer_name' | 'payer_phone' | 'context' | 'image_type' | 'request_hash'
  >,
  content: Buffer
): Promise<PaymentProof> {
  const db = createServiceClient() as any;
  const existing = await db.from('payment_proofs').select('*').eq('id', input.id).maybeSingle();
  if (existing.error) throw new Error('Payment proof lookup failed');
  if (existing.data) {
    if (existing.data.request_hash !== input.request_hash) throw new Error('Submission identifier already used');
    return existing.data;
  }
  const imagePath = `${input.id}/${randomUUID()}`;
  const bucket = db.storage.from(PROOF_BUCKET);
  const upload = await bucket.upload(imagePath, content, { contentType: input.image_type, upsert: false });
  if (upload.error) throw new Error('Payment proof upload failed');
  const result = await db
    .from('payment_proofs')
    .insert({ ...input, image_path: imagePath })
    .select('*')
    .single();
  if (!result.error) return result.data;

  // A concurrent retry or a lost insert response can already have committed this submission.
  const recovered = await db.from('payment_proofs').select('*').eq('id', input.id).maybeSingle();
  if (recovered.error) throw new Error('Payment proof save could not be confirmed');
  if (recovered.data?.image_path !== imagePath) await bucket.remove([imagePath]);
  if (recovered.data?.request_hash === input.request_hash) return recovered.data;
  throw new Error('Payment proof save failed');
}

export async function notifyPaymentProof(proof: PaymentProof) {
  if (proof.email_sent_at) return;
  const db = createServiceClient() as any;
  const { data, error } = await db.storage.from(PROOF_BUCKET).download(proof.image_path);
  if (error || !data) throw new Error('Payment proof attachment unavailable');
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[proof.image_type] || 'png';
  await sendAdminNotification({
    to:
      process.env.PAYMENT_PROOF_EMAIL ||
      process.env.MISTAKE_REPORT_EMAIL ||
      process.env.CONTACT_EMAIL ||
      'ilmai.study1@gmail.com',
    subject: `[ilm AI] Payment proof ${proof.id}`,
    idempotencyKey: `payment-proof/${proof.id}`,
    fields: {
      Reference: proof.id,
      'Account email': proof.account_email,
      'Account user ID': proof.user_id || '',
      'Name on transaction': proof.payer_name,
      'Sender number': proof.payer_phone,
      Context: proof.context,
      Review: `${(process.env.NEXT_PUBLIC_APP_URL || 'https://ilmai.study').replace(/\/$/, '')}/admin/payment-proofs`,
    },
    attachments: [
      {
        filename: `payment-proof.${extension}`,
        content: Buffer.from(await data.arrayBuffer()),
        contentType: proof.image_type,
      },
    ],
  });
  const update = await db.from('payment_proofs').update({ email_sent_at: new Date().toISOString() }).eq('id', proof.id);
  if (update.error) throw new Error('Payment proof email status could not be saved');
}
