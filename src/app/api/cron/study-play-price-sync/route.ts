import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { runStudyPriceSync } from '@/lib/payments/revenuecat/google-price-sync';
export const runtime = 'nodejs';
export const maxDuration = 120;
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from('Bearer ' + (secret || ''));
  const actual = Buffer.from(req.headers.get('authorization') || '');
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual,expected))
    return NextResponse.json({ error:'Unauthorized' },{ status:401 });
  try { return NextResponse.json(await runStudyPriceSync()); }
  catch { return NextResponse.json({ error:'Study price sync unavailable' },{ status:503 }); }
}
