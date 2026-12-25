import 'server-only';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { walletChargingEnabled } from '@/lib/wallet/charge';
import { listPublicPlans } from '@/lib/wallet/plans';
import { getPublicSignupCredits, getDailyFreeCreditTarget } from '@/lib/wallet/public-signup';
import { PricingSectionV2 } from './PricingSectionV2';

/** Both anonymous entry points use the same billing mode and server-loaded source of truth. */
export async function PublicPricingSection({ allowCheckout = true }: { allowCheckout?: boolean }) {
  if (!walletChargingEnabled()) {
    return <PricingSectionV2 initialSettings={await getPlatformSettings()} allowCheckout={allowCheckout} />;
  }

  const [initialSettings, plans, signupCredits, dailyFreeCreditTarget] = await Promise.all([
    getPlatformSettings(),
    listPublicPlans().catch(() => null),
    getPublicSignupCredits(),
    getDailyFreeCreditTarget(),
  ]);

  return (
    <PricingSectionV2
      initialSettings={initialSettings}
      allowCheckout={allowCheckout}
      walletCatalog={{ plans, signupCredits, dailyFreeCreditTarget }}
    />
  );
}
