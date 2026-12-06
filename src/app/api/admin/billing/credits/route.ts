import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminUser } from '@/lib/admin/auth';
import { adminAdjustCredits, adminSetFrozen } from '@/lib/wallet/admin';

export const runtime = 'nodejs';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('adjust'), userId: z.string().uuid(), amount: z.number().int().min(-10_000_000).max(10_000_000).refine((n) => n !== 0, 'Amount must be non-zero'), reason: z.string().trim().min(3).max(160) }),
  z.object({ action: z.literal('freeze'), userId: z.string().uuid(), frozen: z.boolean() }),
]);

// Grant (amount > 0) or deduct (amount < 0) credits with a mandatory reason. Every call is audit-logged in wallet.admin_actions.
export async function POST(req: NextRequest) {
  const admin = await requireAdminUser();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
  try {
    if (parsed.data.action === 'freeze') {
      await adminSetFrozen(parsed.data.userId, parsed.data.frozen, admin.email ?? null);
      return NextResponse.json({ ok: true });
    }
    const result = await adminAdjustCredits({ adminId: admin.id, adminEmail: admin.email ?? null, userId: parsed.data.userId, amount: parsed.data.amount, reason: parsed.data.reason });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed';
    return NextResponse.json({ error: message.includes('insufficient_credits') ? 'User does not have that many credits to deduct.' : message }, { status: message.includes('insufficient_credits') ? 409 : 500 });
  }
}
