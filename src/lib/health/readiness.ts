import { createServiceClient } from '@/lib/supabase/service';
import { isEmailConfigured } from '@/lib/email/send';

export type Readiness = {
  ready: boolean;
  version: string;
  checks: Record<string, 'ok' | 'missing' | 'failed'>;
  optionalProviders: Record<string, boolean>;
};

// Shared by the public /api/health/ready probe and the admin diagnostics view. Called directly
// rather than through an HTTP self-fetch: a container asking for its own public URL can fail
// (no egress, TLS, or the domain not resolving yet during boot).
export async function runReadinessChecks(): Promise<Readiness> {
  const checks: Readiness['checks'] = {
    supabase_url: process.env.NEXT_PUBLIC_SUPABASE_URL ? 'ok' : 'missing',
    supabase_service_key: process.env.SUPABASE_SERVICE_ROLE_KEY ? 'ok' : 'missing',
    ai_gateway: process.env.AI_GATEWAY_URL && process.env.AI_GATEWAY_SECRET ? 'ok' : 'missing',
  };
  try {
    const db = createServiceClient() as any;
    const { error } = await db.from('platform_settings').select('key').eq('key', 'subscription_plans').maybeSingle();
    checks.database = error ? 'failed' : 'ok';
  } catch {
    checks.database = 'failed';
  }

  return {
    ready: Object.values(checks).every((value) => value === 'ok'),
    version: process.env.NEXT_PUBLIC_APP_VERSION || 'local',
    checks,
    optionalProviders: {
      redis: Boolean(process.env.REDIS_URL),
      posthog: Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
      resend_email: isEmailConfigured(),
      brevo_whatsapp: Boolean(process.env.BREVO_API_KEY && process.env.BREVO_WHATSAPP_SENDER),
      sentry: Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN),
      firebase_push: Boolean(process.env.FIREBASE_PROJECT_ID && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
      r2: Boolean(
        process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET
      ),
      algolia: process.env.ALGOLIA_ENABLED === 'true' && Boolean(process.env.ALGOLIA_APP_ID),
    },
  };
}
