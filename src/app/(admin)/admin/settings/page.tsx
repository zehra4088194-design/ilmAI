import { Metadata } from 'next';
import Link from 'next/link';
import { PlatformSettingsForm } from '@/components/features/admin/settings/PlatformSettingsForm';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { Button } from '@/components/ui/button';
import { WalletBillingOverview } from '@/components/features/admin/settings/WalletBillingOverview';
import { walletChargingEnabled } from '@/lib/wallet/charge';
import { getPublicSignupCredits, getDailyFreeCreditTarget } from '@/lib/wallet/public-signup';
import { listPublicPlans } from '@/lib/wallet/plans';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Admin - Settings' };

export default async function AdminSettingsPage() {
  const [settings, signupCredits, dailyTarget, plans] = await Promise.all([
    getPlatformSettings(),
    getPublicSignupCredits(),
    getDailyFreeCreditTarget(),
    listPublicPlans().catch(() => null),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Platform Settings</h1>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/admin/settings/curriculum">Curriculum / Smart Book</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/settings/document-ocr-smoke">Private OCR smoke</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/teacher-plans">Teacher Plans & Student Limits</Link></Button>
          <Button asChild variant="outline"><Link href="/admin/institution-plans">Institution Student Plans</Link></Button>
        </div>
      </div>
      <WalletBillingOverview
        walletCharging={walletChargingEnabled()}
        signupCredits={signupCredits}
        dailyTarget={dailyTarget}
        plans={plans}
      />
      <PlatformSettingsForm initialSettings={settings} />
    </div>
  );
}
