import { Metadata } from 'next';
import { BillingPlansManager } from '@/components/features/admin/BillingPlansManager';
import { adminListPlans } from '@/lib/wallet/admin';
import { getWalletSettings } from '@/lib/wallet/settings';

export const metadata: Metadata = { title: 'Admin - Billing plans & credits' };
export const dynamic = 'force-dynamic';

export default async function AdminBillingPlansPage() {
  let plans: Awaited<ReturnType<typeof adminListPlans>> = [];
  let loadError: string | null = null;
  try {
    plans = await adminListPlans();
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Could not load plans';
  }
  const settings = await getWalletSettings(true, true).catch(() => null);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing plans &amp; credits</h1>
        <p className="text-muted-foreground text-sm">
          One catalogue for ilmai.study and ilmai.online. Prices, credits and features set here are what checkout charges and what ilmai.online shows.
          AI credits are the usage wallet (1 credit = $0.0001 of AI cost); they are separate from gamification coins.
        </p>
      </div>
      {loadError && <p className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600">{loadError}</p>}
      {settings ? <BillingPlansManager initialPlans={plans} initialSettings={settings} /> : (
        <p role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600">
          Live wallet settings are temporarily unavailable. Please reload before making billing changes.
        </p>
      )}
    </div>
  );
}
