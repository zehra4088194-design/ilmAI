import { useMemo, useState } from "react";
import { isEntryUnlocked, type CatalogEntry } from "@/modules/codex/catalog";
import type { CodexState } from "@/modules/codex/types";

const START = 1957;

export function TimelineTab({ catalog, state, onOpen }: { catalog: CatalogEntry[]; state: CodexState; onOpen: (id: string) => void }) {
  const end = useMemo(() => {
    const d = new Date();
    return d.getFullYear() + d.getMonth() / 12;
  }, []);
  const [cursor, setCursor] = useState(end);
  const [showEarlier, setShowEarlier] = useState(false);

  const { modern, earlier } = useMemo(() => {
    const dated = catalog.filter((c) => c.date);
    const byDate = (a: CatalogEntry, b: CatalogEntry) => a.date!.value - b.date!.value || a.item.title.localeCompare(b.item.title);
    return {
      modern: dated.filter((c) => c.date!.year >= START).sort(byDate),
      earlier: dated.filter((c) => c.date!.year < START).sort(byDate),
    };
  }, [catalog]);

  if (modern.length + earlier.length === 0) return <p className="rounded-lg border border-border bg-surface-2 p-4 text-sm text-muted">No dated entries yet. Launches and discoveries with a date appear here.</p>;

  const span = end - START;
  const active = [...modern].reverse().find((c) => c.date!.value <= cursor + 1e-6);
  const year = Math.floor(cursor);
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - START) / span) * 100))}%`;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border bg-surface-2 p-3">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-3xl tabular-nums">{year}</span>
          <span className="text-xs text-muted">{START} → today</span>
        </div>
        <div className="relative mt-2 h-6" aria-hidden>
          {modern.map((c) => {
            const un = isEntryUnlocked(c, state);
            const past = c.date!.value <= cursor + 1e-6;
            return <span key={c.item.id} className={`absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${un ? (past ? "bg-primary" : "bg-primary/40") : past ? "bg-muted" : "bg-muted/40"}`} style={{ left: pos(c.date!.value) }} />;
          })}
        </div>
        <input type="range" min={START} max={end} step={0.1} value={cursor} onChange={(e) => setCursor(Number(e.target.value))} aria-label="Timeline year" aria-valuetext={`${year}`} className="h-11 min-h-11 w-full" />
        <div className="mt-1 flex gap-1.5">
          {[1957, 1969, 1990, 2015].map((y) => (
            <button key={y} type="button" onClick={() => setCursor(y + 0.5)} className="min-h-11 flex-1 rounded-md border border-border bg-surface text-xs text-muted hover:text-fg">
              {y}
            </button>
          ))}
          <button type="button" onClick={() => setCursor(end)} className="min-h-11 flex-1 rounded-md border border-border bg-surface text-xs text-muted hover:text-fg">
            Now
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">{active ? `Latest by ${year}: ${isEntryUnlocked(active, state) ? active.item.title : "an undiscovered entry"}` : "Nothing yet. The Space Age begins in 1957."}</p>
      </div>

      <ol className="space-y-1.5">
        {modern.map((c) => (
          <TimelineRow key={c.item.id} c={c} state={state} dim={c.date!.value > cursor + 1e-6} current={c === active} onOpen={onOpen} />
        ))}
      </ol>

      {earlier.length ? (
        <div>
          <button type="button" className="min-h-11 text-sm text-muted hover:text-fg" onClick={() => setShowEarlier((v) => !v)} aria-expanded={showEarlier}>
            {showEarlier ? "Hide" : "Show"} before {START} ({earlier.length})
          </button>
          {showEarlier ? (
            <ol className="mt-1.5 space-y-1.5">
              {earlier.map((c) => (
                <TimelineRow key={c.item.id} c={c} state={state} dim={false} current={false} onOpen={onOpen} />
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function TimelineRow({ c, state, dim, current, onOpen }: { c: CatalogEntry; state: CodexState; dim: boolean; current: boolean; onOpen: (id: string) => void }) {
  const un = isEntryUnlocked(c, state);
  return (
    <li className={dim ? "opacity-40" : ""}>
      <button type="button" onClick={() => onOpen(c.item.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-1.5 text-left ${current ? "border-primary bg-primary/10" : "border-border bg-surface-2"}`}>
        <span className="w-20 shrink-0 text-xs tabular-nums text-muted">{c.date!.text}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{un ? c.item.title : "Undiscovered"}</span>
          <span className="block truncate text-xs text-muted">{c.item.category}</span>
        </span>
      </button>
    </li>
  );
}
