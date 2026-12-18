'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminUser } from '@/lib/admin/auth';
import { createServiceClient } from '@/lib/supabase/service';
import { notifyPaymentProof } from '@/lib/payments/proofs';

export async function reviewPaymentProof(form: FormData) {
  const admin = await requireAdminUser();
  if (!admin) throw new Error('Forbidden');
  const id = String(form.get('id') || '');
  const action = String(form.get('action') || '');
  const db = createServiceClient() as any;
  if (action === 'email') {
    const { data, error } = await db.from('payment_proofs').select('*').eq('id', id).single();
    if (error || !data) throw new Error('Payment proof unavailable');
    await notifyPaymentProof(data);
  } else {
    if (!['reviewed', 'rejected', 'pending'].includes(action)) throw new Error('Invalid review status');
    const { error } = await db
      .from('payment_proofs')
      .update({
        status: action,
        reviewed_by: admin.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error('Review could not be saved');
  }
  revalidatePath('/admin/payment-proofs');
}
