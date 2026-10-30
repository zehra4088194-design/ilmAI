import type { ReactNode } from 'react';

export function AdminPageHeader({
  title,
  description,
  action,
  meta,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="border-border/70 flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 border-l-2 border-[var(--admin-accent,hsl(var(--primary)))] pl-4">
        <h1 className="text-[1.65rem] leading-tight font-bold tracking-[-0.025em] sm:text-[1.85rem]">{title}</h1>
        {description && <p className="text-muted-foreground mt-1.5 max-w-3xl text-sm leading-relaxed">{description}</p>}
        {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}
