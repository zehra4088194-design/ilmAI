import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { walletRpc } from '@/lib/wallet/client';

export const runtime = 'nodejs';
export const maxDuration = 120;

function authorised(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Daily wallet housekeeping (schedule once a day, e.g. 00:05 UTC):
 *  1. tops FREE-tier wallets up to wallet.settings.daily_free_credits (once per user per UTC day)
 *  2. expires plan-credit buckets whose period ended
 *  3. releases stale generation reservations
 * Auth: `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const topUps = await walletRpc<number>('grant_daily_credits', {});
    const expiredBuckets = await walletRpc<number>('expire_billing_subscriptions', {});
    const releasedReservations = await walletRpc<number>('expire_generation_reservations', {});
    return NextResponse.json({ ok: true, topUps, expiredBuckets, releasedReservations });
  } catch (error) {
    console.error('[cron/wallet-daily]', error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: 'wallet cron failed' }, { status: 500 });
  }
}
export const POST = GET;
