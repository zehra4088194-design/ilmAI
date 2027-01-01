import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin/auth';
import { walletRpc } from '@/lib/wallet/client';

type SubscriptionTier = 'FREE' | 'PRO' | 'ELITE';
type ManualSubscriptionDuration = 'monthly' | 'yearly' | 'lifetime';
type CreditMode = 'include_credits' | 'access_only';

const errorMessages: Record<string, [number, string]> = {
  invalid_manual_grant: [400, 'Invalid manual grant.'],
  manual_grant_user_not_found: [404, 'The user profile was not found.'],
  manual_grant_existing_allowance: [409, 'An existing plan allowance or paid membership is active. Use access-only if you need to change access without issuing another allowance.'],
  manual_grant_existing_period: [409, 'A manual allowance has already been granted for an unexpired period. Use access-only until it expires.'],
  manual_grant_plan_unavailable: [409, 'The matching plan is unavailable in the central billing catalogue.'],
  manual_grant_wallet_frozen: [409, 'The wallet is frozen. No credits or access were changed.'],
  manual_grant_period_changed: [409, 'The manual subscription period changed. Reload the user before retrying.'],
  manual_grant_identity_conflict: [409, 'The subscription identity conflicts with another record. No changes were made.'],
};

export async function POST(req: NextRequest) {
  const adminUser = await requireAdminUser();
  if (!adminUser) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  const { userId, tier, lifetime, duration: rawDuration, creditMode,
    sponsoredInstitutionName, sponsoredInstitutionType } = body as {
    userId: string; tier: SubscriptionTier; lifetime?: boolean; duration?: ManualSubscriptionDuration;
    creditMode?: CreditMode; sponsoredInstitutionName?: string; sponsoredInstitutionType?: 'school' | 'college';
  };
  if (typeof userId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)
      || !['FREE', 'PRO', 'ELITE'].includes(tier)) {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
  }
  const duration: ManualSubscriptionDuration = tier === 'FREE' || lifetime ? 'lifetime' : rawDuration || 'monthly';
  if (!['monthly', 'yearly', 'lifetime'].includes(duration)) {
    return NextResponse.json({ error: 'Invalid subscription duration' }, { status: 400 });
  }
  const mode: CreditMode = creditMode ?? (tier === 'FREE' || duration === 'lifetime' ? 'access_only' : 'include_credits');
  if (!['include_credits', 'access_only'].includes(mode) || ((tier === 'FREE' || duration === 'lifetime') && mode !== 'access_only')) {
    return NextResponse.json({ error: 'Lifetime and Free grants must be access-only.' }, { status: 400 });
  }
  const institutionName = typeof sponsoredInstitutionName === 'string' ? sponsoredInstitutionName.trim() : '';
  const institutionType = sponsoredInstitutionType === 'school' || sponsoredInstitutionType === 'college' ? sponsoredInstitutionType : null;
  if (institutionName.length > 160 || (institutionName && !institutionType)) {
    return NextResponse.json({ error: 'Select School or College for a sponsor name (up to 160 characters).' }, { status: 400 });
  }
  try {
    const result = await walletRpc<{ success: boolean }>('apply_manual_plan_grant', {
      p_user: userId, p_tier: tier, p_duration: duration, p_mode: mode,
      p_sponsor_name: institutionName || null, p_sponsor_type: institutionType,
    });
    if (!result?.success) throw new Error('manual_grant_invalid_response');
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const [status, safeMessage] = errorMessages[message] ?? [500, 'The plan grant failed. No partial grant was made.'];
    if (status === 500) console.error('manual plan grant failed:', message);
    return NextResponse.json({ error: safeMessage }, { status });
  }
}
