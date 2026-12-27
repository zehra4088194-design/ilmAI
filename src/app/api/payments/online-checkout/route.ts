import { NextRequest, NextResponse } from 'next/server';
import { authenticateMobile, inMobileContext } from '@/lib/supabase/mobile-context';
import { getRequestHost, isPlayConsumptionOnlyRequest } from '@/lib/payments';
import { onlineCheckoutUrl, validOnlineCheckoutProof, ONLINE_CHECKOUT_SECRET } from '@/lib/payments/online-checkout-bridge';
import { POST as centralCheckout } from '../create-session/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const reply = (status: number, error: string) => NextResponse.json({ status: 'error', error }, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Private server-to-server web checkout. Never creates a Study session or accepts a browser/native bearer by itself. */
export async function POST(req: NextRequest) {
  if (isPlayConsumptionOnlyRequest(req.headers) || getRequestHost(req.headers)?.trim().toLowerCase() !== 'ilmai.study') {
    return reply(403, 'Checkout unavailable on this host.');
  }
  const secret = process.env.ONLINE_CHECKOUT_BRIDGE_SECRET || '';
  if (!ONLINE_CHECKOUT_SECRET.test(secret) || process.env.WALLET_BILLING_ENABLED === 'false') return reply(503, 'Shared checkout temporarily unavailable.');
  const token = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(req.headers.get('authorization') || '')?.[1] || '';
  const timestamp = req.headers.get('x-ilmai-checkout-time') || '';
  const signature = req.headers.get('x-ilmai-checkout-signature') || '';
  let planId: string;
  try {
    const raw = await req.text();
    if (raw.length > 512) return reply(400, 'Invalid checkout request.');
    const body = JSON.parse(raw);
    if (!body || typeof body.planId !== 'string' || Object.keys(body).length !== 1) return reply(400, 'Invalid checkout request.');
    planId = body.planId;
  } catch { return reply(400, 'Invalid checkout request.'); }
  if (!validOnlineCheckoutProof({ secret, timestamp, token, planId, signature })) return reply(403, 'Invalid checkout authorization.');
  try {
    const context = await authenticateMobile(req);
    if (!context || context.user.is_anonymous || !context.user.email || !context.user.email_confirmed_at) return reply(401, 'Sign in to Online again.');
    const { data: profile, error } = await context.client.from('profiles')
      .select('subscription_tier, subscription_expires_at').eq('id', context.user.id).maybeSingle();
    if (error || !profile) return reply(503, 'Account status unavailable.');
    const expiry = profile.subscription_expires_at;
    // Existing paid/granted tier must not start a second subscription.
    if (profile.subscription_tier !== 'FREE' && (!expiry || !Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) > Date.now())) return reply(409, 'A paid membership is already active.');
    const headers = new Headers(req.headers);
    headers.set('x-ilmai-online-checkout', '1'); // only adds stricter plan visibility validation
    headers.delete('cookie');
    headers.delete('x-ilmai-checkout-signature');
    headers.delete('x-ilmai-checkout-time');
    const request = new NextRequest(req.url, { method: 'POST', headers, body: JSON.stringify({ planId }) });
    const result = await inMobileContext(context, () => centralCheckout(request));
    if (!result.ok) return reply(result.status, result.status === 409 ? 'A paid membership is already active.' : 'Unable to start shared checkout. Please try again.');
    const data = await result.json();
    const url = typeof data.url === 'string' ? onlineCheckoutUrl(data.url) : null;
    if (!url) return reply(502, 'Invalid checkout response.');
    return NextResponse.json({ url }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return reply(503, 'Shared checkout temporarily unavailable.'); }
}
