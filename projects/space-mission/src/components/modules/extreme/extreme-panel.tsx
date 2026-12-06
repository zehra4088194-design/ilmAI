import { useState } from "react";
import { ENTRIES, type ExtremeEntry, type Group } from "@/modules/extreme/entries";
import { BH_TYPES, ERAS } from "@/modules/extreme/data";
import { SPECULATIVE_BADGE, STATUS_HELP, STATUS_LABEL, type Status } from "@/modules/extreme/status";
import { bigRipSeconds, extractableFraction, fmtDuration, kerrErgosphere, kerrHorizon, PENROSE_SINGLE_SPLIT_MAX } from "@/modules/extreme/physics";
import { StatusBadge } from "./status-badge";
import { DarkCompare } from "./dark-compare";
import { DmQuiz, SpotQuiz } from "./quizzes";

type Tab = "established" | "dark" | "speculative" | "missions";
const TABS: { id: Tab; label: string }[] = [
  { id: "established", label: "Established" },
  { id: "dark", label: "Dark sector" },
  { id: "speculative", label: "Speculative" },
  { id: "missions", label: "Missions" },
];
const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";
const btnOn = "min-h-11 min-w-11 rounded-lg border border-primary bg-primary/15 px-2.5 text-sm text-primary";

function EntryCard({ e }: { e: ExtremeEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`rounded-lg border p-2 ${e.status === "speculative" ? "border-danger/50" : "border-border"}`}>
      <button type="button" className="min-h-11 min-w-11 flex w-full items-start justify-between gap-2 text-left" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="text-sm font-medium">{e.title}</span>
        <StatusBadge status={e.status} />
      </button>
      {open ? (
        <div className="mt-1 space-y-1 text-xs">
          <p>{e.body}</p>
          <ul className="list-disc space-y-0.5 pl-4 text-muted">
            {e.facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
const list = (g: Group) => ENTRIES.filter((e) => e.group === g);

function Legend() {
  const items: Status[] = ["established", "strong", "hypothesis", "speculative"];
  return (
    <details className="rounded-lg border border-border p-2 text-xs">
      <summary className="min-h-11 min-w-11 cursor-pointer text-muted">What do the badges mean?</summary>
      <ul className="mt-1 space-y-1">
        {items.map((s) => (
          <li key={s} className="flex items-start gap-2">
            <StatusBadge status={s} />
            <span className="text-muted">{STATUS_HELP[s]}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Penrose() {
  const [a, setA] = useState(0.9);
  return (
    <div className="rounded-lg border border-border p-2 text-xs">
      <strong className="text-sm">Spin → ergosphere → extractable energy</strong>
      <label className="mt-1 block">
        <div className="flex justify-between text-muted"><span>Dimensionless spin a</span><span className="text-fg">{a.toFixed(2)}</span></div>
        <input type="range" className="min-h-11 w-full" min={0} max={1} step={0.01} value={a} onChange={(e) => setA(Number(e.target.value))} aria-label="Black-hole spin" />
      </label>
      <p>Horizon: {kerrHorizon(a).toFixed(2)} GM/c² · Ergosphere (equator): {kerrErgosphere(a, Math.PI / 2).toFixed(2)} GM/c² · Rotational energy: {(extractableFraction(a) * 100).toFixed(1)}% of M (single-split Penrose limit {(PENROSE_SINGLE_SPLIT_MAX * 100).toFixed(1)}%).</p>
    </div>
  );
}

function BhTypes() {
  const lo = -18;
  const hi = 11;
  return (
    <div className="space-y-1.5 rounded-lg border border-border p-2">
      <strong className="text-sm">Black-hole types (mass, log scale)</strong>
      {BH_TYPES.map((t) => {
        const l = (Math.log10(t.lo) - lo) / (hi - lo);
        const r = (Math.log10(t.hi) - lo) / (hi - lo);
        return (
          <div key={t.id} className="text-xs">
            <div className="flex items-center justify-between gap-2"><span className="font-medium">{t.name}</span><StatusBadge status={t.status} /></div>
            <div className="relative my-1 h-2 rounded bg-surface-2"><div className="absolute h-2 rounded bg-primary/70" style={{ left: `${l * 100}%`, width: `${Math.max(1.5, (r - l) * 100)}%` }} /></div>
            <p className="text-muted">{t.formation}. e.g. {t.example}</p>
          </div>
        );
      })}
      <p className="text-[11px] text-muted">Axis: 10⁻¹⁸ to 10¹¹ M☉. Ranges overlap and are approximate.</p>
    </div>
  );
}

function Eras() {
  return (
    <div className="space-y-1.5 rounded-lg border border-border p-2">
      <strong className="text-sm">Early-universe timeline</strong>
      {ERAS.map((e) => (
        <div key={e.id} className="text-xs">
          <div className="flex items-center justify-between gap-2"><span className="font-medium">{e.title} · {e.when}</span><StatusBadge status={e.status} /></div>
          <p className="text-muted">{e.temp}. {e.text}</p>
        </div>
      ))}
      <p className="text-[11px] text-muted">Times and temperatures are standard estimates, approximate.</p>
    </div>
  );
}

function BigRip() {
  const [w, setW] = useState(-1.5);
  const s = bigRipSeconds(w);
  return (
    <div className="rounded-lg border border-danger/50 p-2 text-xs">
      <div className="flex items-center justify-between gap-2"><strong className="text-sm">Big Rip clock</strong><StatusBadge status="speculative" /></div>
      <label className="mt-1 block">
        <div className="flex justify-between text-muted"><span>Dark-energy equation of state w</span><span className="text-fg">{w.toFixed(2)}</span></div>
        <input type="range" className="min-h-11 w-full" min={-2.5} max={-1} step={0.01} value={w} onChange={(e) => setW(Number(e.target.value))} aria-label="Dark energy equation of state w" />
      </label>
      <p>{Number.isFinite(s) ? `Rip in ≈ ${fmtDuration(s)} (H₀ = 70, Ωm = 0.3).` : "w = −1 (cosmological constant): no rip."} Observations are consistent with w ≈ −1; the rip needs w &lt; −1, which is not established.</p>
    </div>
  );
}

export default function ExtremePanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("established");
  return (
    <div className="space-y-3 text-fg">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Extreme physics</h2>
        <button type="button" className={btn} onClick={onClose} aria-label="Close extreme physics atlas">Close</button>
      </div>
      <div className="flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Atlas sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? btnOn : btn} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <Legend />
      {tab === "established" ? (
        <div className="space-y-2">
          <p className="text-xs text-muted">Exotic but grounded: tested theory and observation. Some items are still open questions; the badge says which.</p>
          <Penrose />
          <BhTypes />
          <Eras />
          {list("established").map((e) => <EntryCard key={e.id} e={e} />)}
        </div>
      ) : null}
      {tab === "dark" ? (
        <div className="space-y-2">
          <p className="text-xs text-muted">The evidence for unseen mass is strong. What it is remains unknown. Compare the leading ideas below.</p>
          <DarkCompare />
          {list("dark").map((e) => <EntryCard key={e.id} e={e} />)}
        </div>
      ) : null}
      {tab === "speculative" ? (
        <div className="space-y-2">
          <div className="rounded-lg border border-danger/60 bg-danger/10 p-2 text-xs">
            <StatusBadge status="speculative" className="mr-1" />
            Everything on this tab is separate from established physics: none of it has observational support. Ideas are shown with the best case and the objections. Hover or open an entry for its exact status.
          </div>
          <BigRip />
          {list("speculative").map((e) => <EntryCard key={e.id} e={e} />)}
        </div>
      ) : null}
      {tab === "missions" ? (
        <div className="space-y-3">
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">Pick the right dark-matter candidate</h3>
            <DmQuiz />
          </section>
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">Spot the speculation</h3>
            <SpotQuiz />
          </section>
          <p className="text-xs text-muted">Mission 3, "Evaporate a black hole", lives in the Extreme physics lab (Hawking clock tab). Badge text for unproven ideas: "{SPECULATIVE_BADGE}"; other levels: {Object.values(STATUS_LABEL).slice(0, 3).join(", ")}.</p>
        </div>
      ) : null}
    </div>
  );
}
