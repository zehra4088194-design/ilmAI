import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { checkIpRateLimit, getClientIp } from '@/lib/rate-limit/ip';

const USERNAME_REGEX = /^[a-z0-9._]{3,30}$/i;
// Same reasoning as check-email: a shared classroom IP must not get locked out mid-signup.
const MAX_REQUESTS = 30;
const WINDOW_MS = 60_000;

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkIpRateLimit(ip, 'check-username', MAX_REQUESTS, WINDOW_MS);
  if (!rate.allowed) {
    return NextResponse.json(
      { available: false, error: 'Too many requests. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfter) } }
    );
  }

  const username = req.nextUrl.searchParams.get('username')?.trim().toLowerCase() || '';
  if (!USERNAME_REGEX.test(username)) {
    return NextResponse.json(
      {
        available: false,
        error: 'Usernames must be 3-30 characters and contain only letters, numbers, dots, or underscores.',
      },
      { status: 400 }
    );
  }

  const admin = await createAdminClient();
  const { data } = await admin.from('profiles').select('id').ilike('username', username).maybeSingle();
  return NextResponse.json({ available: !data });
}
