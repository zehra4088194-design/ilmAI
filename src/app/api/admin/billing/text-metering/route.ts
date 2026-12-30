import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin/auth';
import { walletDb } from '@/lib/wallet/client';
import { TEXT_METERING_KEY, TEXT_RESERVATION_MAX_KEY, LOCAL_PRINTED_OCR_CREDITS_KEY, readTextMetering, textMeteringAdminSchema } from '@/lib/wallet/text-metering';
export const runtime = 'nodejs';
export async function GET() {
  if (!(await requireAdminUser())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try { return NextResponse.json({ settings: await readTextMetering(), pilotEnabled: process.env.WALLET_TOKEN_METERING_ENABLED === 'true' }); }
  catch { return NextResponse.json({ error: 'Text metering settings unavailable' }, { status: 503 }); }
}
export async function POST(req: NextRequest) {
  const admin = await requireAdminUser();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = textMeteringAdminSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }, { status: 400 });
  const db = walletDb();
  const { maxHoldCredits, localPrintedPageCredits, ...tariffs } = parsed.data;
  const updatedAt = new Date().toISOString();
  // Keep both settings updates in a single SQL statement; old readers and rollback
  // continue to understand the original strictly validated tariff document.
  const rows: {key:string;value:unknown;updated_at:string}[] = [{key:TEXT_METERING_KEY, value:tariffs, updated_at:updatedAt}];
  if (maxHoldCredits !== undefined) rows.push({key:TEXT_RESERVATION_MAX_KEY, value:maxHoldCredits ?? 0, updated_at:updatedAt});
  if (localPrintedPageCredits !== undefined) rows.push({key:LOCAL_PRINTED_OCR_CREDITS_KEY, value:localPrintedPageCredits ?? 0, updated_at:updatedAt});
  const { error } = await db.from('settings').upsert(rows, { onConflict: 'key' });
  if (error) return NextResponse.json({ error: 'Failed to save text metering' }, { status: 500 });
  const audit = await db.from('admin_actions').insert({ admin_email: admin.email ?? null, action: 'study_text_metering', details: parsed.data });
  if (audit.error) return NextResponse.json({ error: 'Settings saved but audit record failed; review before activation' }, { status: 500 });
  return NextResponse.json({ settings: parsed.data });
}
