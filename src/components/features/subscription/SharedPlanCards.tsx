'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Crown, Rocket, Sparkles, Wallet } from 'lucide-react';
import type { PlanCycle, PlanFamily, PublicPlan, StudyTier } from '@/lib/wallet/types';
import { cn } from '@/lib/utils/cn';

const FAMILY_LABELS: Record<PlanFamily, string> = {
  student: 'Student',
  parent: 'Parent',
  teacher: 'Teacher',
  university: 'University',
};
const FAMILY_ORDER: PlanFamily[] = ['student', 'parent', 'teacher', 'university'];
const CYCLE_LABELS: Record<PlanCycle, string> = {
  monthly: 'Monthly',
  annual: 'Annual',
  one_time: 'One-time',
  none: 'Free',
};
const CYCLE_ORDER: PlanCycle[] = ['monthly', 'annual', 'one_time'];

const TIER_STYLES = {
  FREE: {
    Icon: Rocket,
    icon: 'bg-secondary text-secondary-foreground',
    strip: 'from-transparent via-muted-foreground/35 to-transparent',
    card: 'border-border',
    button: '',
  },
  PRO: {
    Icon: Sparkles,
    icon: 'bg-primary/12 text-primary',
    strip: 'from-primary/30 via-primary to-primary/30',
    card: 'border-primary/45 shadow-primary/10',
    button: 'bg-primary text-primary-foreground hover:bg-primary/90',
  },
  ELITE: {
    Icon: Crown,
    icon: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    strip: 'from-amber-500/25 via-amber-400 to-amber-500/25',
    card: 'border-amber-500/35 shadow-amber-500/10',
    button: 'bg-primary text-primary-foreground hover:bg-primary/90',
  },
} satisfies Record<
  StudyTier,
  {
    Icon: typeof Rocket;
    icon: string;
    strip: string;
    card: string;
    button: string;
  }
>;

/** The configured target is not evidence of a completed daily job or an extra grant. */
function DailyCreditTarget({ target }: { target?: number | null }) {
  if (target === undefined) return null;
  return (
    <div className="border-border/70 mt-3 border-t pt-3 text-xs leading-relaxed">
      {target === null ? (
        <p className="text-muted-foreground">Daily free top-up target is currently unavailable.</p>
      ) : (
        <>
          <p className="font-semibold">Daily free top-up target: {target.toLocaleString('en-US')} credits</p>
          <p className="text-muted-foreground mt-1">
            {target === 0
              ? 'Daily free top-up is disabled by the current settings.'
              : 'When the scheduled top-up runs, a free balance below the target is replenished up to it. It is not a guaranteed additional daily grant.'}
          </p>
        </>
      )}
    </div>
  );
}

function PlanCard({
  plan,
  currentTier,
  allowCheckout,
  signupCredits,
  dailyFreeCreditTarget,
}: {
  plan: PublicPlan;
  currentTier?: string;
  allowCheckout: boolean;
  signupCredits?: number | null;
  dailyFreeCreditTarget?: number | null;
}) {
  // Checkout accepts only the authoritative Paddle USD price for a recurring, paid plan.
  const price = plan.prices.find((p) => p.provider === 'paddle' && p.currency === 'USD');
  const isFree = plan.tier === 'FREE';
  const isCurrent = plan.tier === currentTier;
  const canPurchase = !isFree && !!price && price.amount > 0 && (plan.cycle === 'monthly' || plan.cycle === 'annual');
  const style = TIER_STYLES[plan.tier];
  const Icon = style.Icon;
  const cycleSuffix = plan.cycle === 'monthly' ? '/ month' : plan.cycle === 'annual' ? '/ year' : '';
  const features = plan.features.filter((feature) => feature.trim().length > 0);

  return (
    <article
      className={cn(
        'bg-card text-card-foreground relative flex min-w-0 flex-col overflow-hidden rounded-3xl border shadow-sm transition-shadow hover:shadow-lg',
        style.card
      )}
    >
      <div aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1 bg-linear-to-r', style.strip)} />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <span className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-2xl', style.icon)}>
            <Icon aria-hidden="true" className="size-5" strokeWidth={2} />
          </span>
          {isCurrent ? (
            <span className="border-primary/20 bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold">
              <Check aria-hidden="true" className="size-3.5" />
              Current tier
            </span>
          ) : (
            <span className="border-border text-muted-foreground rounded-full border px-3 py-1 text-xs font-medium">
              {CYCLE_LABELS[plan.cycle]}
            </span>
          )}
        </div>

        <h2 className="text-xl font-bold tracking-tight break-words">{plan.name}</h2>
        {plan.description && <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{plan.description}</p>}

        <div className="border-border my-6 border-b pb-5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-4xl font-bold tracking-tight break-words tabular-nums">
              {isFree ? 'Free' : price && price.amount > 0 ? `$${price.amount.toFixed(2)}` : 'Unavailable'}
            </span>
            {!isFree && price && price.amount > 0 && cycleSuffix && (
              <span className="text-muted-foreground text-sm font-medium">{cycleSuffix}</span>
            )}
          </div>
          {!isFree && price && price.amount > 0 && (
            <p className="text-muted-foreground mt-2 text-xs">
              USD ·{' '}
              {plan.cycle === 'annual'
                ? 'Billed annually'
                : plan.cycle === 'monthly'
                  ? 'Billed monthly'
                  : CYCLE_LABELS[plan.cycle]}
            </p>
          )}
        </div>

        <div className="border-border/70 bg-muted/45 rounded-2xl border p-4">
          <div className="text-muted-foreground mb-1.5 flex items-center gap-2 text-xs font-semibold">
            <Wallet aria-hidden="true" className="text-primary size-4" />
            Shared AI balance
          </div>
          {isFree ? (
            typeof signupCredits === 'number' ? (
              <>
                <p className="text-2xl font-bold tracking-tight break-words tabular-nums">
                  {signupCredits.toLocaleString('en-US')}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">Shared AI credits at signup</p>
              </>
            ) : (
              <p className="text-sm leading-relaxed">Free allowance follows the current billing policy.</p>
            )
          ) : (
            <>
              <p className="text-2xl font-bold tracking-tight break-words tabular-nums">
                {plan.creditsPerPeriod.toLocaleString('en-US')}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">Shared AI credits / {plan.periodDays} days</p>
            </>
          )}
          {isFree && <DailyCreditTarget target={dailyFreeCreditTarget} />}
        </div>

        {features.length > 0 && (
          <ul className="mt-5 space-y-3 text-sm leading-relaxed">
            {features.map((feature, index) => (
              <li key={`${index}-${feature}`} className="flex min-w-0 items-start gap-2.5">
                <Check aria-hidden="true" className="text-primary mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 break-words">{feature}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-6">
          {isCurrent ? (
            <p className="border-primary/25 bg-primary/8 text-primary flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-semibold">
              <Check aria-hidden="true" className="size-4" /> Current tier
            </p>
          ) : isFree && !currentTier && signupCredits !== undefined ? (
            <Link
              href="/register"
              className="border-primary/30 text-primary hover:bg-primary/10 focus-visible:outline-primary flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-center text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Get started <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : allowCheckout && canPurchase ? (
            <Link
              href={`/checkout?plan=${encodeURIComponent(plan.id)}`}
              aria-label={`Choose plan ${plan.name} (${CYCLE_LABELS[plan.cycle]})`}
              className={cn(
                'focus-visible:outline-primary flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                style.button
              )}
            >
              Choose plan <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <p className="border-border text-muted-foreground flex min-h-11 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-medium">
              {isFree ? 'Free tier' : allowCheckout ? 'Plan unavailable' : 'Plan details only'}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

/** Only authoritative Study billing catalogue values appear in shared mode. */
export function SharedPlanCards({
  plans,
  currentTier,
  allowCheckout = true,
  signupCredits,
  dailyFreeCreditTarget,
}: {
  plans: PublicPlan[];
  currentTier?: string;
  allowCheckout?: boolean;
  /** New-account signup offer, never the existing user balance or a recurring grant. */
  signupCredits?: number | null;
  dailyFreeCreditTarget?: number | null;
}) {
  const families = FAMILY_ORDER.filter((family) => plans.some((plan) => plan.family === family));
  const [requestedFamily, setRequestedFamily] = useState<PlanFamily | undefined>(families[0]);
  const [requestedCycle, setRequestedCycle] = useState<PlanCycle>('monthly');
  const family = requestedFamily && families.includes(requestedFamily) ? requestedFamily : families[0];
  const familyPlans = plans.filter((plan) => plan.family === family);
  const cycles = CYCLE_ORDER.filter((cycle) => familyPlans.some((plan) => plan.cycle === cycle));
  const cycle = cycles.includes(requestedCycle) ? requestedCycle : cycles[0];
  const visiblePlans = familyPlans
    .filter((plan) => plan.cycle === cycle || plan.cycle === 'none')
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <section aria-label="Study and Online plans" className="space-y-7">
      <div className="border-primary/20 bg-card relative overflow-hidden rounded-3xl border p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="bg-primary/12 pointer-events-none absolute -top-28 -right-16 size-72 rounded-full blur-3xl"
        />
        <div className="relative flex items-start gap-4">
          <span className="bg-primary/12 text-primary hidden size-12 shrink-0 items-center justify-center rounded-2xl sm:inline-flex">
            <Wallet aria-hidden="true" className="size-6" />
          </span>
          <div>
            <p className="text-primary text-xs font-semibold tracking-widest uppercase">One shared AI wallet</p>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
              One subscription for Study and Online
            </h2>
            <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
              Use the same balance on both platforms. AI usage is priced according to billing settings and provider
              usage. Your allowance is set by the central billing catalogue.
            </p>
            {typeof signupCredits === 'number' && (
              <p className="text-primary mt-3 text-sm font-semibold">
                New accounts receive {signupCredits.toLocaleString('en-US')} shared AI credits at signup.
              </p>
            )}
            {!visiblePlans.some(plan => plan.tier === 'FREE') && <DailyCreditTarget target={dailyFreeCreditTarget} />}
          </div>
        </div>
      </div>

      {plans.length === 0 ? (
        <p
          role="status"
          className="border-border bg-card text-muted-foreground rounded-2xl border p-6 text-center text-sm"
        >
          No plans are currently available.
        </p>
      ) : (
        <>
          <div className="flex flex-col items-center gap-4">
            {families.length > 1 && (
              <div role="group" aria-label="Plan family" className="flex w-full flex-wrap justify-center gap-1.5">
                {families.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={item === family}
                    onClick={() => setRequestedFamily(item)}
                    className={cn(
                      'focus-visible:outline-primary min-h-10 rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                      item === family
                        ? 'border-primary/40 bg-primary/10 text-primary'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {FAMILY_LABELS[item]}
                  </button>
                ))}
              </div>
            )}
            {cycles.length > 1 && (
              <div
                role="group"
                aria-label="Billing period"
                className="border-border bg-muted/65 flex max-w-full flex-wrap justify-center gap-1 rounded-2xl border p-1.5"
              >
                {cycles.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={item === cycle}
                    onClick={() => setRequestedCycle(item)}
                    className={cn(
                      'focus-visible:outline-primary min-h-10 min-w-24 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                      item === cycle
                        ? 'bg-card text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {CYCLE_LABELS[item]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className={cn(
              'mx-auto grid gap-4 sm:gap-5',
              visiblePlans.length === 1
                ? 'max-w-sm'
                : visiblePlans.length === 2
                  ? 'max-w-3xl sm:grid-cols-2'
                  : 'sm:grid-cols-2 lg:grid-cols-3'
            )}
          >
            {visiblePlans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                currentTier={currentTier}
                allowCheckout={allowCheckout}
                signupCredits={signupCredits}
                dailyFreeCreditTarget={dailyFreeCreditTarget}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
