import { useState } from "react";
import { LookPanel } from "@/components/modules/polish/look-panel";
import { store } from "@/modules/classroom/store";
import { useSettings } from "@/components/modules/classroom/use-store";
import type { Lang } from "@/modules/classroom/types";

type Tab = "look" | "lang" | "about";

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("look");
  const tabs: Array<[Tab, string]> = [["look", "Look, sound, access"], ["lang", "Language, lite mode"], ["about", "About"]];
  return (
    <div className="flex flex-col gap-3" data-settings-panel>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Settings</h2>
        <button type="button" onClick={onClose} aria-label="Close settings" className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2 text-sm">✕</button>
      </div>
      <div className="flex gap-1 overflow-x-auto" role="tablist">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium ${tab === id ? "bg-surface-2 text-primary" : "text-muted hover:text-fg"}`}>{label}</button>
        ))}
      </div>
      {tab === "look" ? <LookPanel onClose={onClose} /> : null}
      {tab === "lang" ? <LangTab /> : null}
      {tab === "about" ? <About /> : null}
    </div>
  );
}

function LangTab() {
  const s = useSettings();
  const set = (p: Partial<typeof s>) => store().setSettings(p);
  const row = "flex min-h-11 items-center gap-2 text-sm";
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">Language
        <select className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-surface-2 px-2" value={s.lang} onChange={(e) => store().setLang(e.target.value as Lang)}>
          <option value="en">English</option>
          <option value="ur">اردو (Urdu, needs review by a teacher)</option>
        </select>
      </label>
      <label className={row}><input type="checkbox" checked={s.largeText} onChange={(e) => set({ largeText: e.target.checked })} /> Large text (all screens)</label>
      <label className={row}><input type="checkbox" checked={s.highContrast} onChange={(e) => set({ highContrast: e.target.checked })} /> High contrast (all screens)</label>
      <label className={row}><input type="checkbox" checked={s.lite} onChange={(e) => set({ lite: e.target.checked })} /> Lite mode: 30 fps cap, fewer particles (Classroom)</label>
      <p className="text-xs text-muted">Language and lite mode apply to Classroom screens. Large text and high contrast apply across the app. Sky quality, sound and other accessibility controls are under “Look, sound, access”.</p>
    </div>
  );
}

function About() {
  return (
    <div className="space-y-2 text-sm text-muted">
      <p>Apsis is a space sandbox from planets to the whole universe. Everything is a model: sizes, masses and distances are compressed or exaggerated in many scenes, and each scene says so.</p>
      <p>Keys: <kbd>Esc</kbd> closes the open panel, then the scene. <kbd>?</kbd> shows shortcuts, <kbd>F</kbd> toggles the FPS counter, <kbd>M</kbd> mutes the ambient soundtrack and chimes.</p>
      <p>Scale ladder (right edge inside a scene): Earth, Solar System, Local / Voyager, Milky Way, Universe. − zooms out, + zooms in.</p>
      <p>Facts are rounded and marked “as of late 2026, approximate”. Speculative physics is labelled speculative.</p>
    </div>
  );
}
