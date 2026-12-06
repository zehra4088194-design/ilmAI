import { useState } from "react";
import * as P from "@/modules/orbmech/physics";
import { Card, Note, Slider, Stat, Stats, fmtN } from "./ui";

const B = P.BODIES;
const SETS = [
  { name: "Earth", mu: B.earth.mu, r: B.earth.r },
  { name: "Mars", mu: B.mars.mu, r: B.mars.r },
  { name: "Moon", mu: B.moon.mu, r: B.moon.r },
  { name: "Jupiter", mu: B.jupiter.mu, r: B.jupiter.r },
  { name: "Sun", mu: B.sun.mu, r: B.sun.r },
] as const;

/** Side drawer: quick orbital calculator. */
export function OrbmechPanel({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const [alt, setAlt] = useState(400);
  const b = SETS[i];
  const r = b.r + alt * 1e3;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-medium">Orbital formulas</h2>
        <button type="button" className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm" onClick={onClose}>Close</button>
      </div>
      <Card>
        <select className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2 text-sm" aria-label="Central body" value={i} onChange={(e) => { const next = Number(e.target.value); setI(next); setAlt((v) => Math.min(v, Math.round(SETS[next].r / 1e3))); }}>
          {SETS.map((s, k) => <option key={s.name} value={k}>{s.name}</option>)}
        </select>
        <Slider label="altitude above the surface" value={alt} min={0} max={Math.round(b.r / 1e3)} step={Math.max(1, Math.round(b.r / 1e5))} onChange={setAlt} fmt={(v) => `${fmtN(v, 0)} km`} />
        <Stats>
          <Stat k="circular speed" v={`${fmtN(P.circularSpeed(b.mu, r) / 1000, 3)} km/s`} />
          <Stat k="escape speed" v={`${fmtN(P.escapeSpeed(b.mu, r) / 1000, 3)} km/s`} />
          <Stat k="period (circular)" v={`${fmtN(P.period(b.mu, r) / 60, 1)} min`} />
          <Stat k="GM" v={`${b.mu.toExponential(4)} m³/s²`} />
        </Stats>
        <Note>v_c = √(GM/r), v_esc = √2 · v_c, T = 2π√(r³/GM). Values for a point-mass body (no atmosphere, no rotation). GM values: standard published constants, rounded.</Note>
      </Card>
    </div>
  );
}
