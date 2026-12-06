import { useState } from "react";
import { progressByCategory, type CatalogEntry } from "@/modules/codex/catalog";
import { resetProgress, setRevealAll } from "@/modules/codex/events";
import type { CodexState } from "@/modules/codex/types";

export function SettingsTab({ catalog, state }: { catalog: CatalogEntry[]; state: CodexState }) {
  const [confirm, setConfirm] = useState(false);
  const { all } = progressByCategory(catalog, state);
  return (
    <div className="space-y-3">
      <label className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3">
        <span>
          <span className="block text-sm font-medium">Reveal all</span>
          <span className="block text-xs text-muted">Show every entry, locked or not. Progress is kept.</span>
        </span>
        <input type="checkbox" role="switch" checked={state.revealAll} onChange={(e) => setRevealAll(e.target.checked)} className="size-5" aria-label="Reveal all entries" />
      </label>
      <div className="rounded-lg border border-border bg-surface-2 p-3 text-sm">
        <p>
          Discovered: {all.unlocked} of {all.total}
        </p>
        <p className="text-muted">
          Favourites: {state.favourites.length} · Quiz best: {state.quizBest}/10
        </p>
      </div>
      {confirm ? (
        <div className="space-y-2 rounded-lg border border-danger/60 p-3">
          <p className="text-sm">Reset all discoveries? Favourites and quiz scores are kept.</p>
          <div className="flex gap-2">
            <button type="button" className="min-h-11 flex-1 rounded-lg bg-danger px-3 text-sm font-medium text-primary-fg" onClick={() => (resetProgress(), setConfirm(false))}>
              Reset
            </button>
            <button type="button" className="min-h-11 flex-1 rounded-lg border border-border bg-surface-2 px-3 text-sm" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="min-h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm text-danger" onClick={() => setConfirm(true)}>
          Reset discoveries
        </button>
      )}
      <p className="text-xs leading-relaxed text-muted">
        Entries unlock when you spawn or meet an object in the sandbox. Detection runs about twice a second; systems (binary, triple, cluster) are guessed from nearby bound stars, so they are approximate. Real-world figures are approximate, as of November 2026. Sizes and masses in Apsis are compressed for visibility.
      </p>
    </div>
  );
}
