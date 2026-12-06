import { useMemo, useRef, useState } from "react";
import { defence, torino, type DefenceInput } from "@/modules/planetsci/physics";
import { stopAsteroidWins } from "@/modules/planetsci/missions";
import { completeMission } from "./mission-store";
import { Stage, ViewShell, Slider, Stat, Note, Approx, Btn, label, circle, arrow, stars, type DrawFn } from "./ui";

const MISSION: Pick<DefenceInput, "diameterM" | "density" | "approachKms" | "warningYears"> = { diameterM: 300, density: 2600, approachKms: 12, warningYears: 10 };
const START: DefenceInput = { ...MISSION, impactors: 1, impactorKg: 580, impactorKms: 6.1, beta: 3.6, tractorKg: 0, tractorYears: 0 };
const mt = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(1)} Gt` : `${x.toFixed(x < 10 ? 2 : 0)} Mt`);
const km = (m: number) => `${(m / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })} km`;

export function DefenceView() {
  const [d, setD] = useState<DefenceInput>(START);
  const [mission, setMission] = useState(true);
  const [seed, setSeed] = useState(1);
  const [launch, setLaunch] = useState<{ t0: number; res: ReturnType<typeof defence>; beta: number } | null>(null);
  const clock = useRef(0);
  const cfg = mission ? { ...d, ...MISSION } : d;
  const pre = useMemo(() => defence(cfg), [cfg.diameterM, cfg.density, cfg.approachKms, cfg.warningYears, cfg.impactors, cfg.impactorKg, cfg.impactorKms, cfg.beta, cfg.tractorKg, cfg.tractorYears]);
  const set = (p: Partial<DefenceInput>) => { setD({ ...d, ...p }); setLaunch(null); };
  const fire = () => {
    // beta is poorly known for a new target: draw it from 2.5-4.5 so a marginal plan can fail (deterministic per attempt)
    const u = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1; const beta = 2.5 + 2 * u;
    const res = defence({ ...cfg, beta });
    setSeed(seed + 1); setLaunch({ t0: clock.current, res, beta });
    if (mission && stopAsteroidWins({ ...cfg, beta })) completeMission("planetsci:stop-asteroid");
  };
  const before = torino(pre.energyMt, 1);
  const draw: DrawFn = (ctx, W, H, t) => {
    clock.current = t;
    stars(ctx, W, H, 50);
    const ex = W * 0.78, ey = H * 0.5, ER = Math.min(W, H) * 0.09;
    circle(ctx, ex, ey, ER * 1.5, "rgba(63,127,207,0.15)"); circle(ctx, ex, ey, ER, "#3f7fcf");
    const need = ER * 1.5; // capture radius, pixels
    const p0x = W * 0.06, p0y = ey;
    // asteroid path: straight line to the capture disc, offset by achieved shift
    const frac = launch ? Math.min(2.2, launch.res.totalShiftM / launch.res.needShiftM) : 0;
    const q = launch ? Math.min(1, (t - launch.t0) / 5) : (t * 0.1) % 1;
    const off = launch ? frac * need * 1.0 : 0;
    ctx.strokeStyle = "rgba(231,226,214,0.25)"; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(p0x, p0y); ctx.lineTo(ex - ER * 1.5, ey); ctx.stroke(); ctx.setLineDash([]);
    if (launch) { ctx.strokeStyle = launch.res.deflected ? "#7ed0a0" : "#e36a4a"; ctx.beginPath(); ctx.moveTo(p0x + (ex - p0x) * 0.45, ey); ctx.lineTo(ex + (W * 0.1), ey - off - (frac >= 1 ? 6 : 0) * 0); ctx.stroke(); }
    const bx = p0x + (ex - p0x) * (launch ? 0.45 + 0.55 * q : q), by = launch && q > 0 ? ey - off * Math.max(0, (bx - (p0x + (ex - p0x) * 0.45)) / (ex - (p0x + (ex - p0x) * 0.45))) : ey;
    const ar = Math.max(3, Math.min(14, cfg.diameterM / 40));
    circle(ctx, bx, by, ar, "#a89a86");
    // spacecraft streaks
    if (launch && q < 0.5) for (let k = 0; k < Math.min(8, d.impactors); k++) { const s = 0.45 * q / 0.5; arrow(ctx, p0x + (ex - p0x) * (s - 0.08) , ey + 22 + k * 4 - 14, p0x + (ex - p0x) * s, ey + 22 + k * 4 - 14, "#7ed0a0", 1.5); }
    if (launch && q > 0.45 && q < 0.6) circle(ctx, bx, by, 8 + (q - 0.45) * 180, `rgba(255,220,150,${0.9 - (q - 0.45) * 6})`);
    label(ctx, "asteroid path →", p0x, ey - 22, "#8d948c", 10);
    label(ctx, "Earth + gravitational focusing radius", ex, ey + ER * 1.5 + 14, "#8d948c", 10, "center");
    if (launch && q >= 1) label(ctx, launch.res.deflected ? "MISS" : "IMPACT", W / 2, 22, launch.res.deflected ? "#7ed0a0" : "#e36a4a", 20, "center");
  };
  const L = launch?.res;
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <div className="flex flex-wrap items-center gap-2"><Btn primary onClick={fire}>Launch deflection</Btn><Btn onClick={() => { setD(START); setLaunch(null); }}>Reset</Btn><label className="min-h-11 cursor-pointer flex items-center gap-1 text-xs text-muted"><input type="checkbox" checked={mission} onChange={(e) => { setMission(e.target.checked); setLaunch(null); }} /> Mission: 300 m, 10-yr warning</label></div>
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Asteroid mass" v={`${(pre.mass / 1e9).toFixed(0)}×10⁹ kg`} /><Stat k="Impact energy" v={mt(pre.energyMt)} /><Stat k="Torino (if certain)" v={String(before)} /></div>
      <Slider label="Asteroid diameter" value={cfg.diameterM} min={30} max={1000} step={10} onChange={(v) => set({ diameterM: v })} show={`${cfg.diameterM} m`} disabled={mission} />
      <Slider label="Early warning (survey lead time)" value={cfg.warningYears} min={2.5} max={30} step={0.5} onChange={(v) => set({ warningYears: v })} show={`${cfg.warningYears} yr`} disabled={mission} />
      <Slider label="Kinetic impactors (DART-class craft)" value={d.impactors} min={0} max={8} onChange={(v) => set({ impactors: v })} show={`${d.impactors}`} />
      <Slider label="Mass of each impactor" value={d.impactorKg} min={580} max={10000} step={10} onChange={(v) => set({ impactorKg: v })} show={`${d.impactorKg} kg`} />
      <Slider label="Impact speed" value={d.impactorKms} min={4} max={12} step={0.1} onChange={(v) => set({ impactorKms: v })} show={`${d.impactorKms} km/s`} />
      <Slider label="Gravity tractor mass (0 = none)" value={d.tractorKg} min={0} max={50000} step={500} onChange={(v) => set({ tractorKg: v })} show={`${d.tractorKg} kg`} />
      <Slider label="Tractor hover time" value={d.tractorYears} min={0} max={20} step={0.5} onChange={(v) => set({ tractorYears: v })} show={`${d.tractorYears} yr`} />
      <div className="grid grid-cols-2 gap-1.5"><Stat k="Shift needed" v={km(pre.needShiftM)} /><Stat k="Planned shift (β = 3.6)" v={`${km(pre.totalShiftM)} (${Math.round((pre.totalShiftM / pre.needShiftM) * 100)}%)`} /></div>
      {L ? (<div className="rounded-lg border border-border bg-surface-2 p-2 text-xs">Launched with momentum factor β = {launch!.beta.toFixed(2)}: achieved {km(L.totalShiftM)} of {km(L.needShiftM)} needed → <b className={L.deflected ? "text-giant" : "text-danger"}>{L.deflected ? `deflected, Torino ${before} → 0` : `still hits (${Math.round((L.totalShiftM / L.needShiftM) * 100)}% of required shift)`}</b></div>) : null}
      <Note>Warning time is everything: a push of only ~1 cm/s applied years ahead moves the arrival point by thousands of km because the shift grows ~3·Δv·t. DART (2022) hit Dimorphos with 580 kg at 6.1 km/s and measured β ≈ 3.6. A gravity tractor pulls with G·m/d² (about 1e-11 m/s² for a 20 t craft) so needs years of hovering. Detection matters more than hardware: Chelyabinsk was never seen coming.</Note>
      <Approx>Along-track secular drift model (shift ≈ 3Δv·t), impactors arrive 2 years before impact (build + cruise), β drawn at random 2.5-4.5 on each launch (it is unknown for a new target), spacecraft mass loss and rotation ignored, nuclear options not modelled. Earth capture radius includes gravitational focusing for 12 km/s approach. Educational, not an engineering study.</Approx>
    </ViewShell>
  );
}
