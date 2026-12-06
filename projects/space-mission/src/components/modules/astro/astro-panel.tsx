import { useMemo, useState } from "react";
import { ASTRO_CODEX } from "@/modules/astro/codex";
import { CHANDRA, TOV_RANGE, DEUTERIUM_LIMIT_MSUN, HYDROGEN_LIMIT_MSUN, SUN } from "@/modules/astro/physics";

const KEY_NUMBERS: Array<[string, string]> = [
  ["Deuterium-burning limit", `~13 M_Jup (${DEUTERIUM_LIMIT_MSUN.toFixed(4)} M☉)`],
  ["Hydrogen-burning limit", `~${HYDROGEN_LIMIT_MSUN} M☉ (75–80 M_Jup)`],
  ["Chandrasekhar mass", `~${CHANDRA} M☉ (1.4558 for μe = 2)`],
  ["TOV limit", `~${TOV_RANGE[0]}–${TOV_RANGE[1]} M☉ (uncertain)`],
  ["Eddington luminosity", "3.3×10⁴ (M/M☉) L☉"],
  ["Sun's core", `${SUN.coreTempMK} MK, ${SUN.coreDensityGcc} g/cm³`],
  ["Sun's mass → energy", `${(SUN.massConvertedTonnesPerS / 1e6).toFixed(1)} million tonnes/s`],
  ["Solar Cycle 25", "min Dec 2019; smoothed peak ~161, Oct 2024"],
];

/** Side panel (module id: astro): searchable codex of stellar astrophysics and a key-numbers table. */
export default function AstroPanel({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return s ? ASTRO_CODEX.filter((e) => (e.title + " " + e.body + " " + e.category).toLowerCase().includes(s)) : ASTRO_CODEX; }, [q]);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold" style={{ fontFamily: "var(--font-display)" }}>Stellar codex &amp; limits</h2>
        <button type="button" className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 hover:border-primary/40" onClick={onClose} aria-label="Close panel">Close</button>
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-xl border border-border bg-surface-2 p-2.5 text-xs">
        {KEY_NUMBERS.map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>))}
      </dl>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search (e.g. iron, flare, Jeans)" className="min-h-11 min-w-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm" aria-label="Search codex" />
      <ul className="space-y-1.5">
        {list.map((e) => (
          <li key={e.id} className="rounded-lg border border-border bg-surface-2">
            <button type="button" className="flex min-h-11 min-w-11 w-full items-center justify-between gap-2 px-2.5 text-left" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
              <span>{e.title}</span><span className="text-xs text-muted">{e.category}</span>
            </button>
            {open === e.id ? (
              <div className="space-y-1.5 border-t border-border p-2.5 text-xs leading-snug">
                <p>{e.body}</p>
                {e.facts && e.facts.length ? <ul className="list-disc space-y-0.5 pl-4 text-muted">{e.facts.map((f) => <li key={f}>{f}</li>)}</ul> : null}
              </div>
            ) : null}
          </li>
        ))}
        {list.length === 0 ? <li className="text-xs text-muted">No matches.</li> : null}
      </ul>
      <p className="text-xs text-muted">Values as of Dec 2026, approximate. See MODULE_astro.md.</p>
    </div>
  );
}
