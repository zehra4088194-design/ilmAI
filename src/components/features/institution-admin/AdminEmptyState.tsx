import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function AdminEmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'border-border/70 rounded-lg border border-dashed px-4 py-6 text-center' : 'border-border/70 rounded-xl border border-dashed px-5 py-10 text-center'}>
      <span className="bg-muted text-muted-foreground mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg">
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-muted-foreground mx-auto mt-1.5 max-w-md text-xs">{description}</p>
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
