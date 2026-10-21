import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin/auth';
import { runReadinessChecks } from '@/lib/health/readiness';

export const runtime = 'nodejs';

// Detailed readiness view for the admin panel. /api/health/ready only reports the verdict to
// unauthenticated callers, so the per-check breakdown is served here behind the admin gate.
export async function GET() {
  const admin = await requireAdminUser();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const result = await runReadinessChecks();
  return NextResponse.json(
    {
      status: result.ready ? 'ready' : 'not_ready',
      version: result.version,
      checks: result.checks,
      optionalProviders: result.optionalProviders,
    },
    { status: result.ready ? 200 : 503 }
  );
}
