import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { requireAdminUser } from '@/lib/admin/auth';
import { adminArchivePlan, adminListPlans, adminUpsertPlan } from '@/lib/wallet/admin';

export const runtime = 'nodejs';

export async function GET() {
  if (!(await requireAdminUser())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    return NextResponse.json({ plans: await adminListPlans() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to load plans' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await requireAdminUser();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    await adminUpsertPlan(await req.json(), admin.email ?? null);
    return NextResponse.json({ ok: true, plans: await adminListPlans() });
  } catch (error) {
    if (error instanceof ZodError) return NextResponse.json({ error: error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
    if (error instanceof SyntaxError) return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to save plan' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await requireAdminUser();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const id = req.nextUrl.searchParams.get('id') || '';
  if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(id)) return NextResponse.json({ error: 'Invalid plan id' }, { status: 400 });
  try {
    await adminArchivePlan(id, admin.email ?? null);
    return NextResponse.json({ ok: true, plans: await adminListPlans() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to archive plan' }, { status: 500 });
  }
}
