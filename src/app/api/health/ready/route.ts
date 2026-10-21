import { NextRequest, NextResponse } from 'next/server';
import { runReadinessChecks } from '@/lib/health/readiness';

export const runtime = 'nodejs';

// Coolify, Docker and uptime monitors only need the ready/not_ready verdict, so the provider
// topology stays behind CRON_SECRET — an unauthenticated reader could otherwise map which
// integrations this deployment uses. The admin panel reads the detailed view through
// /api/admin/health-ready instead of sending a secret from the browser.
export async function GET(req: NextRequest) {
  const result = await runReadinessChecks();
  const status = result.ready ? 200 : 503;
  const body: Record<string, unknown> = { status: result.ready ? 'ready' : 'not_ready', version: result.version };

  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') || '';
  if (cronSecret && auth === `Bearer ${cronSecret}`) {
    body.checks = result.checks;
    body.optionalProviders = result.optionalProviders;
  }

  return NextResponse.json(body, { status });
}
