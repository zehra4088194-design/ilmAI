import { Suspense } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { PaddleCheckoutClient } from './PaddleCheckoutClient';
import { PlanCheckoutStarter } from './PlanCheckoutStarter';
import { isPlayConsumptionOnlyRequest } from '@/lib/payments';
import { OnlineOnlyGate } from '@/components/features/offline/OnlineOnlyGate';
import { createClient } from '@/lib/supabase/server';

const PLAN_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,62}$/;

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const requestHeaders = await headers();
  if (isPlayConsumptionOnlyRequest(requestHeaders)) {
    redirect('/subscription');
  }

  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const planId = first(params.plan);
  const hasTransaction = Boolean(first(params.transaction_id) || first(params._ptxn));

  // ?plan=<id> from the ilmai.online pricing page: needs a login, then we start the Paddle checkout for that plan.
  if (planId && !hasTransaction) {
    if (!PLAN_ID_PATTERN.test(planId)) redirect('/subscription');
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect(`/login?redirect=${encodeURIComponent(`/checkout?plan=${planId}`)}`);
    return (
      <OnlineOnlyGate feature="Checkout" description="Secure payment needs a live connection.">
        <PlanCheckoutStarter planId={planId} />
      </OnlineOnlyGate>
    );
  }

  return (
    <OnlineOnlyGate feature="Checkout" description="Secure payment needs a live connection.">
      <Suspense
        fallback={<div className="flex min-h-[70vh] items-center justify-center">Loading secure checkout...</div>}
      >
        <PaddleCheckoutClient />
      </Suspense>
    </OnlineOnlyGate>
  );
}
