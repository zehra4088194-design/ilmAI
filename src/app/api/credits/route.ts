import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getAiCreditStatus } from '@/lib/rate-limit';
import type { SubscriptionTier } from '@/types';
import {walletUsageGauge} from '@/lib/wallet/usage-display';
import {legacyUsageGauge} from '@/lib/wallet/usage-display-model';

export const runtime = 'nodejs';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Authentication is required' }, { status: 401 });

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('subscription_tier')
    .eq('id', user.id)
    .maybeSingle();
  // A missing profile row really is FREE; a failed read used to fall through to the same default,
  // quietly applying FREE limits (and reporting them to the client) for a paying user.
  if (error) {
    console.error('[credits]', error);
    return NextResponse.json({ error: 'Unable to load credit status.' }, { status: 500 });
  }
  const tier = (profile?.subscription_tier as SubscriptionTier) || 'FREE';
  const status=await getAiCreditStatus(user.id,tier);
  const usageGauge='wallet' in status&&status.wallet ? await walletUsageGauge(user.id,status.wallet):legacyUsageGauge(status.remaining,status.limit,status.reset);
  return NextResponse.json({ status: 'success', data: {...status,usageGauge} });
}
