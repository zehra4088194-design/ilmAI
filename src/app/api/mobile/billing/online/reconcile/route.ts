import { authenticateMobile, mobileJson } from '@/lib/supabase/mobile-context';
import { readOnlinePlayState, onlinePlayStatus } from '@/lib/payments/revenuecat/online-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Read-only: the signed-in caller cannot submit a claimed purchase or change access.
export async function POST(request: Request) {
  try {
    const ctx = await authenticateMobile(request);
    if (!ctx || ctx.user.is_anonymous || request.headers.has('cookie')) return mobileJson({ error: 'Login required' }, 401);
    return mobileJson(onlinePlayStatus(await readOnlinePlayState(ctx.user.id)));
  } catch {
    return mobileJson({ error: 'Billing status unavailable', available: false, pending: true }, 503);
  }
}
