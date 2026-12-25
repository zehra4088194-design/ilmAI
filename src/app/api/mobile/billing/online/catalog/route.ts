import { authenticateMobile, mobileJson } from '@/lib/supabase/mobile-context';
import { readOnlinePlayState, onlinePlayCatalog } from '@/lib/payments/revenuecat/online-server';
import { ONLINE_PLAY_OFFERING } from '@/lib/payments/revenuecat/event';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const ctx = await authenticateMobile(request);
    if (!ctx || ctx.user.is_anonymous || request.headers.has('cookie')) return mobileJson({ error: 'Login required' }, 401);
    return mobileJson(onlinePlayCatalog(await readOnlinePlayState(ctx.user.id)));
  } catch {
    return mobileJson({ available: false, offeringId: ONLINE_PLAY_OFFERING, plans: [], reason: 'Billing status unavailable. Please retry.' }, 503);
  }
}
