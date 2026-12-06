import { useEffect, useMemo, useRef, useState } from "react";
import { VEHICLES, vehicleById, payloadSliderRange, type VehicleSpec } from "@/modules/launch/vehicles";
import { SITES, siteById, siteBonusMps, siteAzimuth } from "@/modules/launch/sites";
import * as P from "@/modules/launch/physics";
import { defaultProgram, runHeadless, autoTune, type Landing, type Program } from "@/modules/launch/sim";
import { MISSIONS, missionById } from "@/modules/launch/missions";
import { Btn, Card, Select, Slider, Stat, Tag, Approx } from "./ui";

export type Setup = {
  vehicleId: string; custom: VehicleSpec | null; payload: number; siteId: string; latDeg: number; azDeg: number; targetAltKm: number;
  landing: Landing; program: Program; bucket: boolean; planeOffsetMin: number; missionId: string | null;
  failure?: { t: number; thrustFrac: number } | null;
};

export function defaultSetup(vehicleId: string, missionId: string | null = null): Setup {
  const v = vehicleById[vehicleId] ?? VEHICLES[0];
  const m = missionId ? missionById[missionId] : null;
  const prog = { ...defaultProgram(v), ...(m?.lock?.program ?? {}) };
  return {
    vehicleId: v.id, custom: null, payload: m?.lock?.payload ?? v.payload, siteId: v.site, latDeg: v.latDeg, azDeg: m?.lock?.azDeg ?? v.azDeg, targetAltKm: v.targetAltKm,
    landing: m?.lock?.landing ?? (v.recovery ? (v.recovery.mode === "ship" ? "ship" : "pad") : "expendable"), program: prog, bucket: true,
    planeOffsetMin: missionId === "launch:mission-iss-plane" ? 37 : 0, missionId, failure: m?.lock?.failure ?? undefined,
  };
}
export const specOf = (s: Setup) => s.custom ?? vehicleById[s.vehicleId];

export function estimateDv(spec: VehicleSpec, payload: number) {
  let up = payload + spec.fairingMass;
  let total = 0;
  for (let i = spec.stages.length - 1; i >= 0; i--) {
    const st = spec.stages[i];
    const b = i === 0 ? st.boosters : undefined;
    const m0 = up + st.dry + st.prop + (b ? b.dry + b.prop : 0);
    const mf = m0 - st.prop + (st.reserve ?? 0) - (b ? b.prop - (b.landingReserve ?? 0) : 0);
    const thr = st.thrustVac + (b?.thrustVac ?? 0);
    const isp = ((st.ispVac * st.thrustVac) + (b ? b.ispVac * b.thrustVac : 0)) / thr;
    total += P.tsiolkovsky(i === 0 ? isp * 0.93 : isp, m0, Math.max(1, mf));
    up = m0 - (b ? 0 : 0);
  }
  return total;
}

const prettyH = (h: number) => {
  const minutes = Math.round(h * 60);
  return Number.isFinite(h) ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : "no window";
};

export function SetupPanel({ setup, setSetup, onStart }: { setup: Setup; setSetup: (s: Setup) => void; onStart: () => void }) {
  const spec = specOf(setup);
  const payloadRange = payloadSliderRange(spec);
  const m = setup.missionId ? missionById[setup.missionId] : null;
  const lock = m?.lock;
  const site = siteById[setup.siteId];
  const [preview, setPreview] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  const inc = P.inclinationFromAzimuth(setup.latDeg, setup.azDeg);
  const dvEst = useMemo(() => estimateDv(spec, setup.payload), [spec, setup.payload]);
  const need = P.leoBudget(setup.targetAltKm, setup.latDeg, setup.azDeg).total;
  const issAz = P.inertialAzimuth(51.6, setup.latDeg);
  const win = P.launchWindows(setup.latDeg, 51.6, 120, 100);
  const planeErr = P.planeAngle(inc, P.planeErrorDeg(setup.planeOffsetMin / 60));
  const up = (p: Partial<Setup>) => setSetup({ ...setup, ...p });
  const upProg = (p: Partial<Program>) => setSetup({ ...setup, program: { ...setup.program, ...p } });
  const opts = () => ({ payload: setup.payload, latDeg: setup.latDeg, azDeg: setup.azDeg, targetAltKm: setup.targetAltKm, landing: setup.landing, program: setup.program, bucket: setup.bucket, failure: setup.failure === undefined ? undefined : setup.failure });
  const runPreview = () => {
    setBusy(true); setPreview("");
    pending.current = window.setTimeout(() => {
      try {
        const r = runHeadless(spec, opts(), 0.25).summary;
        setPreview(r.ok ? `Predicted: orbit ${r.perigeeKm.toFixed(0)} x ${r.apogeeKm.toFixed(0)} km. Peak q ${(r.qMax / 1000).toFixed(0)} kPa, gravity loss ${(r.dvGravity / 1000).toFixed(2)} km/s.` : `Predicted failure: ${r.reason}`);
      } finally { setBusy(false); }
    }, 20);
  };
  const tune = () => {
    setBusy(true);
    pending.current = window.setTimeout(() => {
      try { const t = autoTune(spec, opts(), 0.25); upProg(t.program); setPreview(t.summary.ok ? "Auto-tune found a working pitch programme." : `Auto-tune could not find a working programme: ${t.summary.reason}`); } finally { setBusy(false); }
    }, 20);
  };
  return (
    <div className="space-y-3">
      {m ? (
        <Card title={<span>Mission: {m.title}</span>} className="border-primary/40">
          <p className="text-sm">{m.brief}</p>
          <ul className="mt-1 list-disc pl-4 text-xs text-muted">{m.stars.map((x) => <li key={x}>{x}</li>)}</ul>
          <details className="mt-1 text-xs"><summary className="min-h-11 cursor-pointer py-3 text-primary">Hint</summary><p className="mt-1">{m.hint}</p></details>
          <Btn small className="mt-2" onClick={() => setSetup({ ...defaultSetup(setup.vehicleId), missionId: null })}>Leave mission (free play)</Btn>
        </Card>
      ) : null}
      <Card title="Vehicle and payload">
        <div className="grid gap-2 sm:grid-cols-2">
          <Select label="Vehicle" value={setup.vehicleId} disabled={!!m?.vehicle || !!setup.custom}
            options={setup.custom ? [{ v: spec.id, t: spec.name }] : VEHICLES.map((v) => ({ v: v.id, t: `${v.name} (${v.operator}, ${v.era})` }))} onChange={(id) => setSetup({ ...defaultSetup(id, setup.missionId), missionId: setup.missionId })} />
          <Slider label={`Payload: ${spec.payloadLabel}`} value={setup.payload} min={payloadRange.min} max={spec.payloadMax} step={payloadRange.step} disabled={!!lock?.payload}
            onChange={(v) => up({ payload: v })} fmt={(v) => v < 1000 ? `${v < 10 ? v.toFixed(2) : v.toFixed(0)} kg` : `${(v / 1000).toFixed(2)} t`} />
        </div>
        <p className="mt-1 text-xs text-muted">{spec.blurb}</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Stat label="Δv available" value={(dvEst / 1000).toFixed(1)} unit="km/s" />
          <Stat label="Δv needed" value={(need / 1000).toFixed(1)} unit="km/s" />
          <Stat label="Margin" value={((dvEst - need) / 1000).toFixed(1)} unit="km/s" warn={dvEst < need} />
        </div>
        <Approx>Δv available is a rough rocket-equation estimate; the needed figure is orbital speed + typical gravity, drag and steering losses - Earth-rotation bonus.</Approx>
      </Card>
      <Card title="Launch site and azimuth">
        <div className="grid gap-2 sm:grid-cols-2">
          <Select label="Launch site" value={setup.siteId} options={SITES.map((s) => ({ v: s.id, t: `${s.short} (${s.lat.toFixed(1)}°)` }))}
            onChange={(id) => { const s = siteById[id]; up({ siteId: id, latDeg: s.lat, azDeg: siteAzimuth(id, setup.azDeg) }); }} />
          <Slider label="Launch azimuth" value={setup.azDeg} min={site?.azimuthRangeDeg?.[0] ?? 0} max={site?.azimuthRangeDeg?.[1] ?? 360} step={0.5} onChange={(v) => up({ azDeg: v })} fmt={(v) => `${v.toFixed(1)}°`} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Stat label="Inclination" value={inc.toFixed(1)} unit="°" />
          <Stat label="Earth-spin bonus" value={siteBonusMps(setup.latDeg, setup.azDeg).toFixed(0)} unit="m/s" />
          <Stat label="Az for ISS 51.6°" value={Number.isNaN(issAz) ? "n/a" : issAz.toFixed(1)} unit="°" />
        </div>
        <p className="mt-1 text-xs text-muted">cos i = cos φ · sin az: you cannot reach an inclination below the site latitude ({Math.abs(setup.latDeg).toFixed(1)}°) without a plane change.</p>
        <Slider label="Target altitude" value={setup.targetAltKm} min={160} max={Math.max(700, spec.targetAltKm)} step={10} onChange={(v) => up({ targetAltKm: v })} fmt={(v) => `${v} km`} />
      </Card>
      <Card title="Launch window (ISS plane)">
        <p className="text-xs text-muted">The target orbit plane stays fixed in space while the Earth turns under it (15.04°/h), so the site passes through the plane about twice per sidereal day. Demo plane: inclination 51.6°, RAAN 120°, local sidereal time 100°.</p>
        <div className="mt-1 grid grid-cols-3 gap-1.5">
          <Stat label="Next window (north-going)" value={prettyH(win.ascendingH)} />
          <Stat label="Next (south-going)" value={prettyH(win.descendingH)} />
          <Stat label="Plane error" value={planeErr.toFixed(2)} unit="°" warn={planeErr > 1} />
        </div>
        <Slider label="Launch time vs window" value={setup.planeOffsetMin} min={-60} max={60} step={1} onChange={(v) => up({ planeOffsetMin: v })} fmt={(v) => `${v > 0 ? "+" : ""}${v} min`} />
        <Approx>Simplified: planar launch window only, no rendezvous phasing or orbit-precession model.</Approx>
      </Card>
      <Card title="Pitch programme (guidance)">
        <div className="grid gap-2 sm:grid-cols-2">
          <Slider label="Vertical rise" value={setup.program.tVert} min={2} max={20} step={0.5} onChange={(v) => upProg({ tVert: v })} fmt={(v) => `${v} s`} />
          <Slider label="Pitch kick" value={setup.program.kickDeg} min={0.05} max={15} step={0.05} onChange={(v) => upProg({ kickDeg: v })} fmt={(v) => `${v.toFixed(2)}°`} />
          <Slider label="Upper-stage steering rate" value={setup.program.kUpper * 1000} min={0.1} max={20} step={0.05} onChange={(v) => upProg({ kUpper: v / 1000 })} fmt={(v) => v.toFixed(2)} />
          {spec.recovery ? <Select label="Booster recovery" value={setup.landing} disabled={!!lock?.landing} options={[{ v: "expendable", t: "Expendable (more payload)" }, { v: "ship", t: "Drone ship" }, { v: "pad", t: "Return to pad" }]} onChange={(v) => up({ landing: v as Landing })} /> : null}
        </div>
        <label className="mt-2 flex min-h-11 items-center gap-2 text-xs"><input type="checkbox" checked={setup.bucket} onChange={(e) => up({ bucket: e.target.checked })} /> Throttle bucket through max-Q</label>
        <p className="mt-1 text-xs text-muted">Real rockets fly a gravity turn: a short vertical rise, a small kick, then gravity tilts the path while the nose stays on the velocity vector (zero angle of attack).</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn small onClick={runPreview} disabled={busy}>Preview run</Btn>
          <Btn small onClick={tune} disabled={busy}>Auto-tune</Btn>
          <Btn small onClick={() => upProg(defaultProgram(spec))} disabled={busy}>Reset to tuned</Btn>
        </div>
        {preview ? <p className="mt-2 rounded-lg border border-border bg-surface-2 p-2 text-xs" role="status">{preview}</p> : null}
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <Btn tone="primary" onClick={onStart} disabled={busy} className="min-w-44">Start countdown (T-2 days)</Btn>
        {spec.status === "retired" ? <Tag>retired vehicle</Tag> : null}
        {spec.id === "launch:vanguard-tv3" ? <Tag tone="warn">historic failure: flies as it did in 1957</Tag> : null}
      </div>
      <Approx />
      <details className="text-xs text-muted"><summary className="min-h-11 cursor-pointer py-3">Missions</summary><ul className="mt-1 list-disc pl-4">{MISSIONS.map((x) => <li key={x.id}>{x.title}</li>)}</ul></details>
    </div>
  );
}
