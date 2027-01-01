'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { gaugeDetails,gaugeFraction,type UsageGauge } from '@/lib/wallet/usage-display-model';
import { cn } from '@/lib/utils/cn';
import {Popover,PopoverTrigger,PopoverContent} from '@/components/ui/popover';

type CreditStatus = {
  remaining: number;
  limit: number;
  reset: number;
  tier: string;
  period: 'day' | 'week' | 'month';
  daily: { remaining: number; limit: number; reset: number } | null;
  usageGauge?: UsageGauge;
  /** Present when the shared credits wallet is active (ilmai.study + ilmai.online). Not gamification coins. */
  wallet?: { planBalance: number; walletBalance: number; available: number } | null;
};

export function CreditBalancePill({ className, showRemaining = false }: { className?: string; showRemaining?: boolean }) {
  const [status, setStatus] = useState<CreditStatus | null>(null);
  const [stale,setStale]=useState(false);

  useEffect(() => {
    let active = true,requestVersion=0;
    const load = async () => {
      const version=++requestVersion;
      try {
        const response = await fetch('/api/credits', { cache: 'no-store' });
        if (!response.ok) {if(active&&version===requestVersion)setStale(true);return;}
        const json = await response.json();
        if (active&&version===requestVersion){setStatus(json.data || null);setStale(false);}
      } catch {
        // Keep last known exact balance, but do not present a precise current usage ratio.
        if(active&&version===requestVersion)setStale(true);
      }
    };
    void load();
    const timer = window.setInterval(load, 30000);
    const refresh = () => void load();
    window.addEventListener('ilm-ai-credits-changed', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('ilm-ai-credits-changed', refresh);
    };
  }, []);

  const gauge:UsageGauge=status?.usageGauge||{basis:'unknown',total:status?.remaining??null,remaining:null,capacity:null,walletAvailable:null,frozen:false,periodEnd:null};
  const fraction=stale?null:gaugeFraction(gauge);
  const title=(stale&&gauge.total!==null?"Last verified balance; refresh unavailable. ":"")+gaugeDetails(gauge);
  const extra=gauge.basis==='plan'&&(gauge.walletAvailable||0)>0;
  const over=gauge.capacity!==null&&gauge.remaining!==null&&gauge.remaining>gauge.capacity;
  return (
    <Popover>
      <PopoverTrigger asChild>
      <button
      type="button"
      title={title}
      aria-label={title}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-2.5',
        className
      )}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="2.5"/>
        {fraction!==null&&(
          <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" pathLength="100" strokeDasharray="100 100" strokeDashoffset={100-fraction*100} transform="rotate(-90 12 12)" className="text-primary transition-[stroke-dashoffset]" data-testid="usage-gauge-progress"/>
        )}
        {fraction===null?<path d="M9 12h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>:extra||over?<path d="M9 12h6m-3-3v6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>:null}
      </svg>
      <span className={cn("hidden lg:inline", showRemaining&&"!inline")}>{showRemaining?"AI usage remaining":"AI usage"}</span>
      </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-72 space-y-2 p-3 text-sm" aria-label="AI usage details">
        <p className="font-semibold">AI usage details</p>
        <p className="text-muted-foreground">{title}</p>
        <Link href="/subscription#credits" className="inline-block font-medium text-primary underline-offset-2 hover:underline">Manage plan</Link>
      </PopoverContent>
    </Popover>
  );
}
