import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

/** Native disclosure keeps secondary summaries available without competing with daily actions. */
export function AdminSecondarySection({
  title,
  description,
  children,
  defaultOpen = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen || undefined} className="group border-border bg-card rounded-xl border">
      <summary className="focus-visible:ring-primary flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{title}</span>
          {description && <span className="text-muted-foreground block text-xs">{description}</span>}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="text-muted-foreground h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-4 border-t px-3 py-4 sm:px-4">{children}</div>
    </details>
  );
}
