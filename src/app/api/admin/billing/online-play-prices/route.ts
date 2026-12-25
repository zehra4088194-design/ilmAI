import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin/auth';
import { walletDb } from '@/lib/wallet/client';
export const runtime = 'nodejs';
export async function GET() {
  if (!(await requireAdminUser())) return NextResponse.json({error:'Forbidden'},{status:403});
  const { data, error } = await walletDb().from('online_play_price_sync')
    .select('plan_id,desired_usd,status,updated_at,verified_at,error_code');
  if (error) return NextResponse.json({error:'Online Play price status unavailable'},{status:503});
  return NextResponse.json({ enabled:process.env.ONLINE_GOOGLE_PLAY_PRICE_SYNC_ENABLED === 'true', plans:data });
}
