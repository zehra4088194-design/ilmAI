import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin/auth';
import { createServiceClient } from '@/lib/supabase/service';
import { PROOF_BUCKET } from '@/lib/payments/proofs';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminUser())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id } = await context.params;
  const db = createServiceClient() as any;
  const proof = await db.from('payment_proofs').select('image_path,image_type').eq('id', id).maybeSingle();
  if (proof.error) return NextResponse.json({ error: 'Proof lookup failed' }, { status: 503 });
  if (!proof.data) return NextResponse.json({ error: 'Proof not found' }, { status: 404 });
  const { data, error } = await db.storage.from(PROOF_BUCKET).download(proof.data.image_path);
  if (error || !data) return NextResponse.json({ error: 'Screenshot unavailable' }, { status: 503 });
  return new Response(await data.arrayBuffer(), {
    headers: {
      'Content-Type': proof.data.image_type,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
}
