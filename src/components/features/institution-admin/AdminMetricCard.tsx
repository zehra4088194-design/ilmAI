import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

const TONES = {
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  indigo: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  sky: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
} as const;

export function AdminMetricCard({
  label,
  value,
  icon: Icon,
  helper,
  href,
  tone = 'emerald',
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  helper?: string;
  href?: string;
  tone?: keyof typeof TONES;
}) {
  const body = (
    <div className="group border-border from-card via-card to-muted/40 flex h-full min-w-0 items-start gap-3 rounded-xl border bg-gradient-to-br p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-current/10',
          TONES[tone]
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold tracking-tight tabular-nums">{value}</span>
        <span className="text-muted-foreground block truncate text-xs font-medium">{label}</span>
        {helper && <span className="text-muted-foreground/80 mt-1 block truncate text-[11px]">{helper}</span>}
      </span>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="focus-visible:ring-ring rounded-xl focus-visible:ring-2 focus-visible:outline-none">
        {body}
      </Link>
    );
  }

  return body;
}
