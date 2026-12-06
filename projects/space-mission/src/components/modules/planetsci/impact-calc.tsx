import { useMemo, useState } from "react";
import { FAMOUS } from "@/modules/planetsci/data";
import { damageRadii, fmtSci, impact, impactIntervalYears, torino, type ImpactInput } from "@/modules/planetsci/physics";
import { Chips, Slider, Stat, Note, Approx } from "./ui";

export const DEFAULT_IMPACT: ImpactInput = { diameterM: 100, speedKms: 20, density: 3000, angleDeg: 45 };
const DENS = [{ id: "1000", label: "Comet ice 1000" }, { id: "2000", label: "Carbonaceous 2000" }, { id: "3000", label: "Stony 3000" }, { id: "7800", label: "Iron 7800" }];
const logSlider = (v: number) => Math.log10(v);

/** Impact-energy calculator: size, speed, density, angle -> megatons, crater, airburst or ground. Used in the scene and the panel. */
export function ImpactCalc({ value, onChange, onFamous }: { value?: ImpactInput; onChange?: (v: ImpactInput) => void; onFamous?: (id: string) => void }) {
  const [own, setOwn] = useState<ImpactInput>(DEFAULT_IMPACT);
  const v = value ?? own;
  const set = (p: Partial<ImpactInput>) => { const n = { ...v, ...p }; if (onChange) onChange(n); else setOwn(n); };
  const r = useMemo(() => impact(v), [v]);
  const rad = damageRadii(r.outcome === "airburst" ? r.megatons : r.megatons);
  const moon = v.atmosphere === false;
  const selected = FAMOUS.find((f) => f.diameterM === v.diameterM && f.speedKms === v.speedKms && f.density === v.density && f.angleDeg === v.angleDeg && f.atmosphere === v.atmosphere && f.gravity === v.gravity);
  return (
    <div className="space-y-2">
      <Chips value={selected?.id ?? ""} onChange={(id) => { const f = FAMOUS.find((x) => x.id === id); if (f) { set({ diameterM: f.diameterM, speedKms: f.speedKms, density: f.density, angleDeg: f.angleDeg, targetDensity: f.targetDensity, atmosphere: f.atmosphere, gravity: f.gravity }); onFamous?.(id); } }} items={FAMOUS.map((f) => ({ id: f.id as string, label: f.name })) as { id: string; label: string }[]} />
      <Slider label="Diameter" value={logSlider(v.diameterM)} min={0} max={4.3} step={0.01} onChange={(x) => set({ diameterM: Math.round(Math.pow(10, x)) })} show={v.diameterM >= 1000 ? `${(v.diameterM / 1000).toFixed(1)} km` : `${v.diameterM} m`} />
      <Slider label="Speed" value={v.speedKms} min={11} max={72} step={0.5} onChange={(x) => set({ speedKms: x })} show={`${v.speedKms} km/s`} />
      <Slider label="Angle from horizontal" value={v.angleDeg ?? 45} min={10} max={90} step={1} onChange={(x) => set({ angleDeg: x })} show={`${v.angleDeg ?? 45}°`} />
      <Chips value={String(v.density)} onChange={(x) => set({ density: Number(x) })} items={DENS} />
      <label className="min-h-11 cursor-pointer flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={moon} onChange={(e) => set(e.target.checked ? { atmosphere: false, gravity: 1.62 } : { atmosphere: true, gravity: 9.81 })} /> Airless Moon instead of Earth</label>
      <div className="grid grid-cols-2 gap-1.5">
        <Stat k="Energy" v={`${fmtSci(r.megatons)} Mt TNT`} />
        <Stat k="Mass" v={`${fmtSci(r.mass)} kg`} />
        <Stat k="Outcome" v={r.outcome === "airburst" ? `Airburst at ${r.burstAltitudeKm!.toFixed(0)} km` : r.outcome === "no atmosphere" ? "Direct impact" : "Reaches the ground"} />
        <Stat k="Crater" v={r.craterDiameterKm === null ? "none" : `${fmtSci(r.craterDiameterKm)} km × ${fmtSci(r.craterDepthKm ?? 0)} km deep${r.complex ? " (complex)" : ""}`} />
        <Stat k="Severe damage to" v={`~${fmtSci(rad.severeKm)} km`} />
        <Stat k={moon ? "Rate on Earth (ref.)" : "Typical interval, Earth"} v={`${fmtSci(impactIntervalYears(r.megatons))} yr`} />
      </div>
      <Note>Torino-style reading if this were a certain collision: <b className="text-fg">{torino(r.megatons, 1)}</b> ({r.megatons < 1 ? "below 1 Mt: no Torino rating" : r.megatons < 100 ? "local destruction" : r.megatons < 1e5 ? "regional devastation" : "global catastrophe"}).</Note>
      <Approx>Order-of-magnitude. Simplified after the Collins, Melosh &amp; Marcus (2005) Earth Impact Effects scaling (pancake airburst model, pi-group crater scaling; transition to complex craters at ~3.2 km on Earth). Under-predicts very large craters (e.g. Chicxulub gives ~90 km vs ~180 km real). Damage radii and recurrence intervals are rough (Brown et al. 2002 flavour).</Approx>
    </div>
  );
}
