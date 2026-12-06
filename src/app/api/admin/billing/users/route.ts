import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin/auth';
import { adminGetLedger, adminSearchUsers } from '@/lib/wallet/admin';

export const runtime = 'nodejs';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET ?q=<email or name, 3+ chars>  -> matching users with wallet balance
// GET ?userId=<uuid>               -> that user's ledger (latest 50)
export async function GET(req: NextRequest) {
  if (!(await requireAdminUser())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    const userId = req.nextUrl.searchParams.get('userId');
    if (userId) {
      if (!UUID.test(userId)) return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
      return NextResponse.json({ ledger: await adminGetLedger(userId, 50) });
    }
    return NextResponse.json({ users: await adminSearchUsers(req.nextUrl.searchParams.get('q') || '') });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Lookup failed' }, { status: 500 });
  }
}
