import { headers } from 'next/headers';
import { isPlayConsumptionOnlyRequest } from '@/lib/payments';
import { SharedPlanCards } from '@/components/features/subscription/SharedPlanCards';
import { listPublicPlans } from '@/lib/wallet/plans';
import { Metadata } from 'next';
import { Navbar } from '@/components/features/landing/Navbar';
import { LandingFooter } from '@/components/features/landing/Footer';
import { PricingSectionV2 } from '@/components/features/landing/PricingSectionV2';
import { FaqSection } from '@/components/features/landing/FaqSection';
export const metadata: Metadata = {
  title: 'Pricing - ilm AI',
  description: 'Compare ilm AI plans for students, parents, teachers, universities, and schools or colleges.',
  alternates: { canonical: '/pricing' },
};
export default async function PricingPage() {
  if (process.env.WALLET_CHARGING_ENABLED === 'true') {
    const requestHeaders = await headers();
    const plans = await listPublicPlans().catch(()=>null);
    return <div className="bg-background min-h-screen"><Navbar /><main className="pt-24 pb-12 max-w-6xl mx-auto px-4 space-y-6"><h1 className="text-3xl font-bold">Plans for Study and Online</h1>{plans ? <SharedPlanCards plans={plans} allowCheckout={!isPlayConsumptionOnlyRequest(requestHeaders)} /> : <p role="alert">Central pricing is temporarily unavailable.</p>}</main><FaqSection /><LandingFooter /></div>;
  }
  return <div className="bg-background min-h-screen"><Navbar /><main className="pt-20"><PricingSectionV2 /><FaqSection /></main><LandingFooter /></div>;
}
