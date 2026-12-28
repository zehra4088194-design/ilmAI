'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Coins, Zap } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

type CreditStatus = {
  remaining: number;
  limit: number;
  reset: number;
  tier: string;
  period: 'day' | 'week' | 'month';
  daily: { remaining: number; limit: number; reset: number } | null;
  /** Present when the shared credits wallet is active (ilmai.study + ilmai.online). Not gamification coins. */
  wallet?: { planBalance: number; walletBalance: number; available: number } | null;
};

export function CreditBalancePill({ className, showRemaining = false }: { className?: string; showRemaining?: boolean }) {
  const [status, setStatus] = useState<CreditStatus | null>(null);

  useEffect(() => {
    let active = true;
    let pending: AbortController | null = null;
    const load = async () => {
      if (!active || pending || document.visibilityState !== 'visible') return;
      const request = new AbortController();
      pending = request;
      const timeout = window.setTimeout(() => request.abort(), 10000);
      try {
        const response = await fetch('/api/credits', { cache: 'no-store', signal: request.signal });
        if (!response.ok) return;
        const json = await response.json();
        if (active && !request.signal.aborted) setStatus(json.data || null);
      } catch {
        // Keep the last known balance; all spend checks remain server-side.
      } finally {
        window.clearTimeout(timeout);
        if (pending === request) pending = null;
      }
    };
    const refresh = () => void load();
    refresh();
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('ilm-ai-credits-changed', refresh);
    return () => {
      active = false;
      pending?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('ilm-ai-credits-changed', refresh);
    };
  }, []);

  if (!status) return null;
  const periodLabel = status.period === 'week' ? 'weekly' : 'monthly';
  const walletMode = Boolean(status.wallet);
  const title = walletMode
    ? `${status.remaining.toLocaleString()} AI credits available (plan ${status.wallet!.planBalance.toLocaleString()} + wallet ${status.wallet!.walletBalance.toLocaleString()}). Shared with ilmai.online.`
    : status.daily
    ? `${status.remaining.toLocaleString()} ${periodLabel} credits left; ${status.daily.remaining.toLocaleString()} of ${status.daily.limit.toLocaleString()} available today`
    : `${status.remaining.toLocaleString()} of ${status.limit.toLocaleString()} ${periodLabel} credits left`;

  return (
    <Link
      href="/subscription#credits"
      title={title}
      aria-label={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-600 transition hover:bg-amber-500/20 sm:px-2.5',
        className
      )}
    >
      {walletMode ? <Zap className="h-3.5 w-3.5" /> : <Coins className="h-3.5 w-3.5" />}
      <span>{status.remaining.toLocaleString()}</span>
      <span className={cn("hidden lg:inline", showRemaining && "!inline")}>{showRemaining ? "AI credits remaining" : "AI credits"}</span>
      {status.daily && (
        <span className="hidden border-l border-amber-500/30 pl-1.5 xl:inline">
          {status.daily.remaining.toLocaleString()} today
        </span>
      )}
    </Link>
  );
}
