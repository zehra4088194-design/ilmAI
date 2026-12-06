import Link from 'next/link';
import type { PublicPlan } from '@/lib/wallet/types';

/** Only authoritative Study billing catalogue values appear in shared mode. */
export function SharedPlanCards({plans,currentTier,allowCheckout=true}:{plans:PublicPlan[];currentTier?:string;allowCheckout?:boolean}) {
  return <section className="space-y-4">
    <div className="rounded-xl border p-4"><p className="font-semibold">One subscription and shared AI balance</p><p className="text-sm text-muted-foreground">Use the same balance on Study and Online. AI usage is priced according to the billing settings and provider usage. Your plan allowance is set by the central billing catalogue.</p></div>
    {!plans.length && <p role="status">No plans are currently available.</p>}
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{plans.map(plan=>{
      const price=plan.prices.find(p=>p.provider==='paddle'&&p.currency==='USD');
      return <article className="rounded-2xl border bg-card p-5 space-y-3" key={plan.id}>
        <h2 className="font-bold text-lg">{plan.name}</h2>
        <p className="capitalize text-sm text-muted-foreground">{plan.cycle==='none'?'Free':plan.cycle}</p>
        <p className="text-2xl font-bold">{plan.tier==='FREE'?'Free':price?`$${price.amount.toFixed(2)}`:'Unavailable'}</p>
        {plan.tier!=='FREE'&&<p className="text-sm">{plan.creditsPerPeriod.toLocaleString()} shared AI credits / {plan.periodDays} days</p>}
        {plan.tier==='FREE'&&<p className="text-sm">Shared free allowance follows the current billing policy.</p>}
        {plan.tier===currentTier?<p className="font-semibold">Current tier</p>:allowCheckout&&price&&plan.tier!=='FREE'&&<Link href={`/checkout?plan=${encodeURIComponent(plan.id)}`} className="inline-block rounded-xl bg-primary text-primary-foreground px-4 py-2">Choose plan</Link>}
      </article>;
    })}</div>
  </section>;
}
