import { NextRequest, NextResponse } from 'next/server';
import { listPublicPlans } from '@/lib/wallet';
import { getSiteUrl } from '@/lib/utils/siteUrl';
import { TRANSACTION_FEE_RATE } from '@/lib/constants';

export const runtime = 'nodejs';

/**
 * GET /api/public/plans[?audience=online]
 * Public, read-only, no secrets: plans exactly as configured in Admin > Billing plans (name, price per currency,
 * credits, features) plus the checkout link. ilmai.online renders its pricing page from this.
 * CORS: only origins listed in PUBLIC_PLANS_ALLOWED_ORIGINS (comma separated, e.g. https://ilmai.online) get the header.
 */
function allowedOrigins(): string[] {
  return (process.env.PUBLIC_PLANS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function corsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin')?.replace(/\/$/, '');
  const headers: Record<string, string> = { Vary: 'Origin' };
  if (origin && allowedOrigins().includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '600';
  }
  return headers;
}

export function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const audience = request.nextUrl.searchParams.get('audience');
  try {
    const plans = await listPublicPlans({ onlineOnly: audience === 'online' });
    const base = getSiteUrl().replace(/\/$/, '');
    return NextResponse.json(
      {
        plans: plans.map((plan) => ({
          ...plan,
          checkoutUrl: plan.tier === 'FREE' ? null : `${base}/checkout?plan=${encodeURIComponent(plan.id)}`,
        })),
        generatedAt: new Date().toISOString(),
        transactionFeeRate: TRANSACTION_FEE_RATE,
      },
      { headers: { ...corsHeaders(request), 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
    );
  } catch (error) {
    console.error('[public/plans]', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Plans are temporarily unavailable.' }, { status: 503, headers: { ...corsHeaders(request), 'Cache-Control': 'no-store' } });
  }
}
