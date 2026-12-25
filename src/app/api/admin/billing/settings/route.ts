import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminUser } from '@/lib/admin/auth';
import { getWalletSettings } from '@/lib/wallet/settings';
import { adminSaveWalletSettings } from '@/lib/wallet/admin';

export const runtime = 'nodejs';

const schema = z.object({
  creditsPerUsd: z.number().int().min(1).max(1_000_000).optional(),
  defaultCredits: z.number().int().min(0).max(1_000_000_000).optional(),
  dailyFreeCredits: z.number().int().min(0).max(1_000_000_000).optional(),
  minCreditsPerMsg: z.number().int().min(1).max(1_000_000).optional(),
  studyCreditWeight: z.number().int().min(1).max(1_000_000).optional(),
  standardModelMultiplier: z.number().finite().positive().max(20).optional(),
  premiumModelMultiplier: z.number().finite().positive().max(20).optional(),
}).strict();

export async function GET() {
  if (!(await requireAdminUser())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    return NextResponse.json({ settings: await getWalletSettings(true, true) });
  } catch {
    return NextResponse.json({ error: 'Wallet settings are temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await requireAdminUser();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
  try {
    await adminSaveWalletSettings(parsed.data, admin.email ?? null);
    return NextResponse.json({ ok: true, settings: await getWalletSettings(true, true) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to save settings' }, { status: 500 });
  }
}
