import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// Keep the existing auth boundary for older web clients and the mobile
// dispatcher, but retire the unsupported tool before any provider or wallet call.
export async function POST(_req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ status: 'error', error: 'Login required' }, { status: 401 });

  return NextResponse.json(
    { status: 'error', error: 'Image generation is no longer available in Study.' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } }
  );
}
