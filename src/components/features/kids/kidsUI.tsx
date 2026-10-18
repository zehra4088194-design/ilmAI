'use client';

import type { ReactNode } from 'react';

/** Title block every /kids/* page opens with. */
export function KidsPageHeader({ title, emoji, subtitle }: { title: string; emoji?: string; subtitle: string }) {
  return (
    <div className="mb-1">
      <h1 className="kids-title text-2xl">
        {title} {emoji}
      </h1>
      <p className="kids-sub">{subtitle}</p>
    </div>
  );
}

/** Game/theme switcher shared by the kids tab pages so they don't each re-implement the pills. */
export function KidsPillBar({
  items,
  activeKey,
  onSelect,
  label,
}: {
  items: readonly { key: string; label: string; emoji?: string }[];
  activeKey: string | undefined;
  onSelect: (key: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onSelect(item.key)}
          data-active={item.key === activeKey || undefined}
          aria-pressed={item.key === activeKey}
          className="kids-pill"
        >
          {item.emoji && <span aria-hidden="true">{item.emoji}</span>} {item.label}
        </button>
      ))}
    </div>
  );
}

/** White rounded card the games and lists sit inside. `p-4` is the default, so a caller that
 * needs its own padding replaces it instead of fighting two conflicting utilities. */
export function KidsPanel({ children, className = 'p-4' }: { children: ReactNode; className?: string }) {
  return <div className={`kids-panel ${className}`}>{children}</div>;
}
