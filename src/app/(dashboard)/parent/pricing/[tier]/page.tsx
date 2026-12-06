import { notFound, redirect } from 'next/navigation';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { convertUsdToPkr } from '@/lib/platform-settings/shared';
import { calculateTransactionFee } from '@/lib/constants';
import { generatePaymentQR } from '@/lib/payments/paymentQr';
import { ParentPlanCheckout } from '@/components/features/parent/ParentPlanCheckout';
import { ParentPaddleCheckout } from '@/components/features/parent/ParentPaddleCheckout';

export const metadata = { title: 'Parent Plan Checkout | ilm AI' };

export default async function ParentPricingCheckoutPage({ params }: { params: Promise<{ tier: string }> }) {
  const { tier } = await params;
  if (tier !== 'paid' && tier !== 'elite') notFound();

  if (process.env.WALLET_CHARGING_ENABLED === 'true') redirect('/subscription');
  const settings = await getPlatformSettings();
  const plan = settings.parentPlans[tier];
  const pkrPrice = convertUsdToPkr(plan.priceUsdMonthly, settings);
  const feePkr = calculateTransactionFee(pkrPrice, 'PKR');
  const totalPkr = pkrPrice + feePkr;
  // Same JazzCash merchant account as consumer/institutional checkout — explicitly confirmed
  // intentional (not a mistake) with the app owner, see lib/payments/paymentQr.ts's own comment.
  const walletQr = totalPkr > 0 ? await generatePaymentQR(totalPkr) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <ParentPaddleCheckout tier={tier} monthlyPriceUsd={plan.priceUsdMonthly} />
      <ParentPlanCheckout
        tier={tier}
        priceUsd={plan.priceUsdMonthly}
        pkrPrice={pkrPrice}
        feePkr={feePkr}
        totalPkr={totalPkr}
        childrenMax={plan.childrenMax}
        walletQrDataUrl={walletQr?.qrDataUrl ?? null}
      />
    </div>
  );
}
