import { headers } from 'next/headers';
import { Metadata } from 'next';
import { isPlayConsumptionOnlyRequest } from '@/lib/payments/distribution';
import { Navbar } from '@/components/features/landing/Navbar';
import { LandingFooter } from '@/components/features/landing/Footer';
import { PublicPricingSection } from '@/components/features/landing/PublicPricingSection';
import { FaqSection } from '@/components/features/landing/FaqSection';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Pricing - ilm AI',
  description: 'Compare ilm AI plans for students, parents, teachers, universities, and schools or colleges.',
  alternates: { canonical: '/pricing' },
};

export default async function PricingPage() {
  const requestHeaders = await headers();
  return (
    <div className="bg-background min-h-screen">
      <Navbar />
      <main className="pt-20">
        <PublicPricingSection allowCheckout={!isPlayConsumptionOnlyRequest(requestHeaders)} />
        <FaqSection />
      </main>
      <LandingFooter />
    </div>
  );
}
