import { useState } from "react";
import { X } from "lucide-react";
import { progressByCategory } from "@/modules/codex/catalog";
import { EntriesTab } from "./entries-tab";
import { QuizTab } from "./quiz-tab";
import { SettingsTab } from "./settings-tab";
import { TimelineTab } from "./timeline-tab";
import { useCatalog, useCodexState } from "./use-codex";

type Tab = "entries" | "timeline" | "quiz" | "settings";
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "entries", label: "Entries" },
  { id: "timeline", label: "Timeline" },
  { id: "quiz", label: "Quiz" },
  { id: "settings", label: "Settings" },
];

export function CodexPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("entries");
  const [openId, setOpenId] = useState<string | null>(null);
  const state = useCodexState();
  const { catalog, index } = useCatalog();
  const { all } = progressByCategory(catalog, state);
  const pct = all.total ? Math.round((all.unlocked / all.total) * 100) : 0;

  const openEntry = (id: string) => {
    setOpenId(id);
    setTab("entries");
  };

  return (
    <div className="flex min-h-full flex-col text-fg">
      <header className="sticky top-0 z-10 -mx-3 -mt-3 border-b border-border bg-surface px-3 pb-2 pt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-lg leading-tight">Codex</h2>
            <p className="text-xs text-muted">
              {all.unlocked} / {all.total} discovered{state.revealAll ? " · all revealed" : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Codex" className="grid size-11 place-items-center rounded-lg border border-border bg-surface-2 hover:border-primary/40">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Codex progress">
          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <div role="tablist" className="mt-2 grid grid-cols-4 gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-11 rounded-lg border px-1 text-sm ${tab === t.id ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 text-muted hover:text-fg"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>
      <div className="flex-1 pt-3">
        {tab === "entries" ? <EntriesTab catalog={catalog} index={index} state={state} openId={openId} setOpenId={setOpenId} /> : null}
        {tab === "timeline" ? <TimelineTab catalog={catalog} state={state} onOpen={openEntry} /> : null}
        {tab === "quiz" ? <QuizTab catalog={catalog} state={state} /> : null}
        {tab === "settings" ? <SettingsTab catalog={catalog} state={state} /> : null}
      </div>
    </div>
  );
}
