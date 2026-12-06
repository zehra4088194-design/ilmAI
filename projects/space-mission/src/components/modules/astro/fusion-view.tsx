import { useEffect, useRef, useState } from "react";
import { BURN_STAGES, maxBurnStage, bindingPerNucleon, HHE_MEV, HHE_MASS_FRACTION, buildTrack } from "@/modules/astro/physics";
import { ELEMENTS, ORIGINS, ELEMENT_NOTES, originCounts, type Origin } from "@/modules/astro/elements";
import { useCanvasLoop } from "./use-canvas";
import { glow, label, hash01, PALETTE } from "./viz";

type Sub = "burn" | "onion" | "elements" | "peak";
const SUBS: Array<[Sub, string]> = [["burn", "Burning ladder"], ["onion", "Onion star"], ["elements", "Where elements come from"], ["peak", "Iron peak"]];
const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";

export function FusionView({ onIron }: { onIron: (mass: number, stages: number) => void }) {
  const [sub, setSub] = useState<Sub>("burn");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="chip-row shrink-0 gap-1.5 border-b border-border bg-surface px-3 py-1.5">
        {SUBS.map(([id, name]) => <button key={id} type="button" className={`${btn} shrink-0 ${sub === id ? "border-primary text-primary" : ""}`} onClick={() => setSub(id)}>{name}</button>)}
      </div>
      <div className="min-h-0 flex-1">
        {sub === "burn" ? <BurnLadder onIron={onIron} /> : sub === "onion" ? <Onion /> : sub === "elements" ? <ElementsTable /> : <IronPeak />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- burning ladder

const ANIM: Record<string, { fuel: string; n: number; ash: string; fr: number; ar: number; color: string; ashColor: string }> = {
  h: { fuel: "p", n: 4, ash: "He-4", fr: 6, ar: 11, color: "#8aa4ff", ashColor: "#ffd98a" },
  he: { fuel: "He", n: 3, ash: "C-12", fr: 9, ar: 14, color: "#ffd98a", ashColor: "#6fcf97" },
  c: { fuel: "C", n: 2, ash: "Ne-20", fr: 12, ar: 15, color: "#6fcf97", ashColor: "#f2994a" },
  ne: { fuel: "Ne", n: 2, ash: "Mg-24", fr: 12, ar: 14, color: "#f2994a", ashColor: "#eb5757" },
  o: { fuel: "O", n: 2, ash: "Si-28", fr: 12, ar: 16, color: "#eb5757", ashColor: "#9aa5b1" },
  si: { fuel: "Si+α", n: 3, ash: "Ni-56", fr: 12, ar: 18, color: "#9aa5b1", ashColor: "#cfd8dc" },
};

function BurnLadder({ onIron }: { onIron: (mass: number, stages: number) => void }) {
  const [mass, setMass] = useState(25);
  const [ignited, setIgnited] = useState(0);
  const max = maxBurnStage(mass);
  const stage = Math.max(0, Math.min(ignited - 1, BURN_STAGES.length - 1));
  const cur = ignited > 0 ? BURN_STAGES[stage] : null;
  const live = useRef({ cur });
  useEffect(() => { live.current = { cur }; });
  useEffect(() => { onIron(mass, ignited); }, [mass, ignited, onIron]);
  const canIgnite = ignited < BURN_STAGES.length && ignited <= max;
  const fate = buildTrack(mass);
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const c = live.current.cur;
    // temperature thermometer + stage ladder across the top
    const n = BURN_STAGES.length;
    for (let i = 0; i < n; i++) {
      const x = 14 + (i * (w - 28)) / n, bw = (w - 28) / n - 4;
      const on = i < ignited, can = i <= max;
      ctx.fillStyle = on ? "rgba(227,164,69,0.35)" : can ? "#1c242c" : "#101418";
      ctx.fillRect(x, 10, bw, 38); ctx.strokeStyle = on ? PALETTE.primary : PALETTE.border; ctx.strokeRect(x, 10, bw, 38);
      label(ctx, BURN_STAGES[i].fuel, x + bw / 2, 24, on ? PALETTE.fg : PALETTE.muted, 13, "center");
      label(ctx, BURN_STAGES[i].tempMK >= 1000 ? `${BURN_STAGES[i].tempMK / 1000} GK` : `${BURN_STAGES[i].tempMK} MK`, x + bw / 2, 40, PALETTE.muted, 9, "center");
    }
    if (!c) { label(ctx, "Press “Ignite” to start fusing hydrogen", w / 2, h / 2, PALETTE.muted, 13, "center"); return; }
    const a = ANIM[c.id];
    const cx = w / 2, cy = h / 2 + 22, R = Math.min(w * 0.38, h * 0.32);
    const cycle = (t % 3.2) / 3.2; // 0..1
    const merge = Math.min(1, Math.max(0, (cycle - 0.45) / 0.25));
    glow(ctx, cx, cy, R * 1.5, a.color, 0.18 + 0.1 * Math.sin(t * 2));
    for (let i = 0; i < a.n; i++) {
      const ang = (i / a.n) * Math.PI * 2 + 0.6, r0 = R * (1 - Math.min(1, cycle / 0.45) * 0.88) * (1 - merge) + 0;
      const jx = (hash01(i + Math.floor(t / 3.2) * 7) - 0.5) * 6 * (1 - merge);
      const x = cx + Math.cos(ang) * r0 + jx, y = cy + Math.sin(ang) * r0;
      ctx.fillStyle = a.color; ctx.globalAlpha = 1 - merge; ctx.beginPath(); ctx.arc(x, y, a.fr, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      if (merge < 0.4) label(ctx, a.fuel, x, y, "#07090c", 9, "center");
    }
    if (merge > 0) {
      ctx.fillStyle = a.ashColor; ctx.beginPath(); ctx.arc(cx, cy, a.ar * merge, 0, Math.PI * 2); ctx.fill();
      if (merge > 0.6) label(ctx, a.ash, cx, cy, "#07090c", 10, "center");
      if (cycle > 0.65) { const rr = (cycle - 0.65) / 0.35; ctx.strokeStyle = `rgba(255,240,200,${1 - rr})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 20 + rr * R, 0, Math.PI * 2); ctx.stroke(); }
    }
    label(ctx, c.name, cx, h - 40, PALETTE.fg, 14, "center");
    label(ctx, `${c.reaction}`, cx, h - 22, PALETTE.muted, 10, "center");
  });
  const nextStage = BURN_STAGES[ignited];
  const stuckMsg = ignited <= max ? "" : ignited >= BURN_STAGES.length ? "" : max < 0 ? "Below ~0.075 M☉ the core never ignites hydrogen." : `Core cannot get hot enough for ${nextStage.name.toLowerCase()} (needs ~${nextStage.minMass} M☉).`;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Nuclear burning ladder animation" />
      <div className="max-h-[48%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <label className="flex items-center gap-2"><span className="w-24 shrink-0 text-muted">Mass {mass.toPrecision(2)} M☉</span>
          <input className="min-h-11 min-w-0 flex-1" type="range" min={Math.log10(0.05)} max={Math.log10(60)} step={0.01} value={Math.log10(mass)} onChange={(e) => { setMass(Number(Math.pow(10, Number(e.target.value)).toPrecision(2))); setIgnited(0); }} aria-label="Initial mass" /></label>
        <div className="flex gap-2">
          <button type="button" className={`${btn} flex-1 ${canIgnite ? "border-primary text-primary" : "opacity-60"}`} disabled={!canIgnite} onClick={() => setIgnited((v) => v + 1)}>{ignited >= BURN_STAGES.length ? "Iron core complete" : `Ignite ${nextStage.name.toLowerCase()}`}</button>
          <button type="button" className={btn} onClick={() => setIgnited(0)}>Reset</button>
        </div>
        {cur ? <p className="text-xs leading-snug"><b>{cur.name}</b>: {cur.fuel} → {cur.ash} at ~{cur.tempMK >= 1000 ? `${cur.tempMK / 1000} billion` : `${cur.tempMK} million`} K. For a 25 M☉ star it lasts {cur.duration25}. {cur.id === "h" ? `4 H → He-4 releases ${HHE_MEV} MeV (${(HHE_MASS_FRACTION * 100).toFixed(1)}% of the mass). Sun-like stars use the pp chain; above ~1.3 M☉ the CNO cycle takes over.` : ""}</p> : null}
        {ignited >= BURN_STAGES.length ? <p className="rounded-lg border border-primary/40 bg-primary/10 p-2 text-xs">Silicon is gone: the core is iron-group nuclei (Ni-56 → Fe-56). Fusing iron absorbs energy, so pressure support fails and the core collapses in under a second.</p> : null}
        {stuckMsg ? <p className="rounded-lg border border-danger/40 bg-danger/10 p-2 text-xs">{stuckMsg} Fate: {fate.fate}. Iron cores need roughly 8–10 M☉ or more (model dependent).</p> : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- onion

const LAYERS = [
  { name: "Iron core", color: "#cfd8dc", r: 0.1, text: "Fe-group nuclei, ~1.4–2 M☉ but only ~Earth-sized and ~10^10 K at collapse. No fuel left; it collapses in under a second." },
  { name: "Silicon shell", color: "#9aa5b1", r: 0.22, text: "Silicon burns at ~3 billion K, lasting about a day for a 25 M☉ star, feeding the iron core." },
  { name: "Oxygen / neon / magnesium", color: "#eb5757", r: 0.38, text: "Oxygen burns for ~6 months at ~1.5–2 billion K; neon burns for ~1 year at ~1.2 billion K." },
  { name: "Carbon shell", color: "#f2994a", r: 0.54, text: "Carbon burns at ~600 million K for roughly 200 years." },
  { name: "Helium shell", color: "#ffd98a", r: 0.7, text: "Helium burns (triple-alpha) at ~200 million K; made C and O for ~0.7 Myr." },
  { name: "Hydrogen envelope", color: "#8aa4ff", r: 1, text: "Unburnt hydrogen-rich outer layers, hundreds of solar radii across in a red supergiant. Not to scale here." },
];

function Onion() {
  const [sel, setSel] = useState(0);
  const live = useRef({ sel });
  useEffect(() => { live.current = { sel }; });
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.45;
    for (let i = LAYERS.length - 1; i >= 0; i--) {
      const L = LAYERS[i], r = R * L.r * (1 + Math.sin(t * 2 + i) * 0.004);
      ctx.fillStyle = L.color; ctx.globalAlpha = live.current.sel === i ? 0.95 : 0.55; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = "#07090c"; ctx.lineWidth = 2; ctx.stroke();
    }
    glow(ctx, cx, cy, R * 0.12, "#ffffff", 0.9);
    label(ctx, "Layers not to scale (a real envelope is ~10^4× wider than the core)", cx, 12, PALETTE.muted, 10, "center");
  });
  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const cx = r.width / 2, cy = r.height / 2, R = Math.min(r.width, r.height) * 0.45;
    const d = Math.hypot(e.clientX - r.left - cx, e.clientY - r.top - cy) / R;
    const i = LAYERS.findIndex((L) => d <= L.r); if (i >= 0) setSel(i);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" onPointerDown={onTap} aria-label="Onion-layer cutaway of a massive star before collapse" />
      <div className="max-h-[40%] shrink-0 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <div className="chip-row mb-2 gap-1.5">{LAYERS.map((L, i) => <button key={L.name} type="button" className={`${btn} shrink-0 ${sel === i ? "border-primary text-primary" : ""}`} onClick={() => setSel(i)}>{L.name}</button>)}</div>
        <p className="text-xs leading-snug"><b style={{ color: LAYERS[sel].color }}>{LAYERS[sel].name}.</b> {LAYERS[sel].text}</p>
        <p className="mt-1 text-xs text-muted">Pre-supernova structure of a ~25 M☉ star (durations model-dependent). Tap a layer.</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- elements

function ElementsTable() {
  const [pick, setPick] = useState<string | null>("Au");
  const [filter, setFilter] = useState<Origin | null>(null);
  const counts = originCounts();
  const el = ELEMENTS.find((e) => e.sym === pick);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-2">
        <div className="relative mx-auto" style={{ width: 18 * 44 + 17 * 2, height: 10 * 44 + 9 * 2 + 12 }}>
          {ELEMENTS.map((e) => {
            const o = ORIGINS[e.origin];
            const dim = filter && filter !== e.origin;
            return (
              <button key={e.z} type="button" onClick={() => setPick(e.sym)} aria-label={`${e.name}, ${o.label}`}
                className={`min-h-11 min-w-11 absolute flex flex-col items-center justify-center rounded text-[#07090c] ${pick === e.sym ? "ring-2 ring-white" : ""}`}
                style={{ left: (e.group - 1) * 46, top: (e.period - 1) * 46 + (e.period >= 9 ? 12 : 0), width: 44, height: 44, background: o.color, opacity: dim ? 0.18 : 1 }}>
                <span className="text-[8px] leading-none opacity-70">{e.z}</span><span className="text-[12px] font-semibold leading-none">{e.sym}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="max-h-[46%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-xs">
        <div className="chip-row gap-1.5">
          {(Object.keys(ORIGINS) as Origin[]).map((k) => <button key={k} type="button" className={`${btn} shrink-0 ${filter === k ? "border-primary" : ""}`} onClick={() => setFilter(filter === k ? null : k)}><span className="mr-1 inline-block size-2.5 rounded-sm align-middle" style={{ background: ORIGINS[k].color }} />{ORIGINS[k].label} ({counts[k]})</button>)}
        </div>
        {el ? <p className="leading-snug"><b>{el.name} ({el.sym}, Z={el.z})</b>: <span style={{ color: ORIGINS[el.origin].color }}>{ORIGINS[el.origin].label}</span>. {ELEMENT_NOTES[el.sym] ?? ORIGINS[el.origin].note}</p> : null}
        {filter ? <p className="leading-snug text-muted">{ORIGINS[filter].note}</p> : null}
        <p className="text-muted">Primary origin only. Most elements have several sources and r-process sites are still debated (after Johnson 2019; Kobayashi et al. 2020; as of Dec 2026, approximate).</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- iron peak

const MARKS: Array<[string, number, number]> = [["H-2", 2, 1.11], ["He-4", 4, 7.07], ["C-12", 12, 7.68], ["O-16", 16, 7.98], ["Fe-56", 56, 8.79], ["Ni-62", 62, 8.795], ["U-238", 238, 7.57]];
function IronPeak() {
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const pad = { l: 40, r: 14, t: 20, b: 30 };
    const X = (a: number) => pad.l + (Math.log10(a) / Math.log10(260)) * (w - pad.l - pad.r);
    const Y = (b: number) => pad.t + ((9.2 - b) / 9.2) * (h - pad.t - pad.b);
    ctx.fillStyle = "rgba(111,207,151,0.07)"; ctx.fillRect(pad.l, pad.t, X(56) - pad.l, h - pad.t - pad.b);
    ctx.fillStyle = "rgba(235,87,87,0.07)"; ctx.fillRect(X(56), pad.t, w - pad.r - X(56), h - pad.t - pad.b);
    label(ctx, "fusion releases energy", pad.l + 6, pad.t + 10, "#6fcf97", 10);
    label(ctx, "fission releases energy", w - pad.r - 4, pad.t + 10, "#eb5757", 10, "right");
    ctx.strokeStyle = "#1c242c"; ctx.lineWidth = 1;
    for (let b = 0; b <= 8; b += 2) { const y = Y(b); ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); label(ctx, `${b}`, pad.l - 5, y, PALETTE.muted, 10, "right"); }
    for (const a of [1, 10, 56, 100, 238]) label(ctx, `${a}`, X(Math.max(a, 1.2)), h - pad.b + 11, PALETTE.muted, 10, "center");
    label(ctx, "Mass number A (log)", w / 2, h - 7, PALETTE.muted, 10, "center");
    ctx.save(); ctx.translate(11, h / 2); ctx.rotate(-Math.PI / 2); label(ctx, "Binding energy per nucleon (MeV)", 0, 0, PALETTE.muted, 10, "center"); ctx.restore();
    ctx.strokeStyle = PALETTE.primary; ctx.lineWidth = 2; ctx.beginPath();
    let first = true;
    for (let a = 6; a <= 250; a++) { const b = Math.max(0, bindingPerNucleon(a)); const x = X(a), y = Y(b); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.globalAlpha = 0.5; ctx.setLineDash([2, 3]); ctx.strokeStyle = PALETTE.muted; ctx.beginPath(); ctx.moveTo(pad.l, Y(8.79)); ctx.lineTo(w - pad.r, Y(8.79)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    MARKS.forEach(([name, a, b], i) => {
      const x = X(a), y = Y(b);
      const pulse = name === "Fe-56" ? 3 + Math.sin(t * 3) * 1.2 : 0;
      glow(ctx, x, y, 8 + pulse * 2, name.startsWith("Fe") || name.startsWith("Ni") ? "#ffffff" : PALETTE.primary, 0.6);
      label(ctx, `${name} ${b}`, x + (a > 150 ? -6 : 6), y + (i % 2 ? 14 : -12), PALETTE.fg, 10, a > 150 ? "right" : "left");
    });
    label(ctx, "Curve: semi-empirical (Weizsäcker) mass formula; labelled points are measured values.", w / 2, h - 20 + 0, PALETTE.muted, 9, "center");
  });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Binding energy per nucleon curve peaking at iron" />
      <p className="shrink-0 border-t border-border bg-surface p-3 text-xs leading-snug text-muted">Nuclei tighter than the peak at iron-56 (8.79 MeV) and nickel-62 (8.795 MeV, the highest) cannot release energy by fusing, so massive-star cores stall at iron. Heavier elements (gold, uranium) must be built by adding neutrons: the s- and r-processes.</p>
    </div>
  );
}
