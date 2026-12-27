import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { signStoreHandoffToken, STORE_ORIGIN } from '@/lib/store-handoff';

function storePath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/';
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.includes('\\') || Array.from(decoded).some(c => c < ' ' || c === '\x7f')) return '/';
    for (const input of [value, decoded]) {
      const url = new URL(input, STORE_ORIGIN);
      if (url.origin !== STORE_ORIGIN || url.pathname.startsWith('//') || /^\/auth(?:\/|$)/i.test(url.pathname)) return '/';
    }
    const url = new URL(value, STORE_ORIGIN);
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}

function go(url: URL) {
  const response = NextResponse.redirect(url, 303);
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

export async function GET(request: NextRequest) {
  const path = storePath(request.nextUrl.searchParams.get('next'));
  const direct = new URL(path, STORE_ORIGIN);
  // No token to a different deployment, even if misconfigured.
  const configured = process.env.STORE_URL || STORE_ORIGIN;
  if (configured !== STORE_ORIGIN && configured !== STORE_ORIGIN + '/') return go(direct);
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return go(direct);
  const token = signStoreHandoffToken(user);
  if (!token) return go(direct);
  const url = new URL('/auth/handoff', STORE_ORIGIN);
  url.searchParams.set('token', token);
  if (path !== '/') url.searchParams.set('next', path);
  return go(url);
}
