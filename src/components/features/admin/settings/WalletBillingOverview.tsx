import Link from 'next/link';
import type { PublicPlan } from '@/lib/wallet/types';

type Props = {
  walletCharging: boolean;
  signupCredits: number | null;
  dailyTarget: number | null;
  plans: PublicPlan[] | null;
};

const credits = (value: number | null) =>
  value === null ? 'Unavailable' : value.toLocaleString('en-US');
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Read-only snapshot of the same catalogue and grant values consumed by the public apps. */
export function WalletBillingOverview({ walletCharging, signupCredits, dailyTarget, plans }: Props) {
  const studentPlans = plans?.filter((plan) =>
    plan.family === 'student' && plan.tier !== 'FREE' && (plan.cycle === 'monthly' || plan.cycle === 'annual')
  );
  return (
    <section aria-labelledby="wallet-billing-overview" className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">Shared wallet · Study &amp; Online</p>
          <h2 id="wallet-billing-overview" className="text-xl font-bold">Current wallet credits and plan prices</h2>
          <p className="text-sm text-muted-foreground">
            Read-only live catalogue. Edit shared credits, prices and plan features in Billing &amp; Credits.
          </p>
        </div>
        <Link href="/admin/billing-plans" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
          Open Billing &amp; Credits
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        Study wallet charging: <strong>{walletCharging ? 'On' : 'Off — legacy limits active'}</strong>.
        {' '}Institution-sponsored accounts retain their separate limits.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border bg-background p-3">
          <p className="text-sm text-muted-foreground">New-account signup credits (one time)</p>
          <p className="text-2xl font-bold">{credits(signupCredits)}</p>
        </div>
        <div className="rounded-lg border bg-background p-3">
          <p className="text-sm text-muted-foreground">Daily free top-up target</p>
          <p className="text-2xl font-bold">{credits(dailyTarget)}</p>
          <p className="text-xs text-muted-foreground">Refills balances below the target; not an additive daily grant.</p>
        </div>
      </div>
      {studentPlans === undefined ? (
        <p role="alert" className="text-sm text-muted-foreground">Live plan catalogue unavailable. Reload or open Billing &amp; Credits to check it.</p>
      ) : studentPlans.length === 0 ? (
        <p className="text-sm text-muted-foreground">No active paid student plans in the shared catalogue.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {studentPlans.map((plan) => {
            const price = plan.prices.find((item) => item.provider === 'paddle' && item.currency === 'USD');
            return (
              <div key={plan.id} className="rounded-lg border bg-background p-3">
                <p className="font-semibold">{plan.tier === 'PRO' ? 'Pro' : 'Elite'} · {plan.cycle === 'monthly' ? 'Monthly' : 'Yearly'}</p>
                <p className="text-lg font-bold">{price ? dollars.format(price.amount) : 'USD price unavailable'}</p>
                <p className="text-sm text-muted-foreground">{credits(plan.creditsPerPeriod)} credits / {plan.periodDays} days</p>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        This is the shared USD catalogue, not a confirmation of taxes, regional Play prices or availability. Use Billing &amp; Credits for provider-specific status.
      </p>
    </section>
  );
}
