import { useMemo, useState } from "react";
import * as P from "@/modules/orbmech/physics";
import { Bar, COL, CanvasStage, Card, Note, Slider, Stat, Stats, clear, fmtN, label, ring, push, plotRings, type Ring } from "./ui";

export function TidesTab({ playing }: { playing: boolean }) {
  return (
    <div className="grid gap-2 md:grid-cols-2">
      <TidalHeating />
      <Precession />
      <div className="md:col-span-2">
        <KozaiCard playing={playing} />
      </div>
    </div>
  );
}

function TidalHeating() {
  const [e, setE] = useState(0.0041);
  const [k, setK] = useState(0.015);
  const Mj = 1.898e27;
  const Rio = 1.8216e6;
  const aio = 4.218e8;
  const pw = P.tidalHeating(Mj, Rio, aio, e, k);
  const area = 4 * Math.PI * Rio * Rio;
  return (
    <Card title="Io: tidal heating (Peale et al. 1979)">
      <Slider label="orbital eccentricity e (forced by the Laplace resonance)" value={e} min={0} max={0.02} step={0.0001} onChange={setE} fmt={(v) => v.toFixed(4)} />
      <Slider label="k₂ / Q (tidal response)" value={k} min={0.002} max={0.05} step={0.001} onChange={setK} fmt={(v) => v.toFixed(3)} />
      <Stats>
        <Stat k="heating power" v={`${fmtN(pw / 1e12, 0)} TW`} hot />
        <Stat k="per area" v={`${fmtN(pw / area, 2)} W/m²`} />
      </Stats>
      <Bar label="vs. Earth's internal heat (~47 TW)" value={pw / 1e12} max={Math.max(300, pw / 1e12)} text={`${fmtN(pw / 47e12, 1)}×`} />
      <Note>P = (21/2)(k₂/Q) G M² R⁵ n e² / a⁶. At e = 0 there is no heating: the resonance with Europa and Ganymede keeps e from damping to zero. Observed Io heat flow is about 2 W/m² (roughly 10¹⁴ W); the k₂/Q value here is a tuned input, not a measurement.</Note>
    </Card>
  );
}

function Precession() {
  const [alt, setAlt] = useState(800);
  const [inc, setInc] = useState(98.6);
  const R = 6.378137e6;
  const a = R + alt * 1e3;
  const rate = P.j2NodalRate(P.BODIES.earth.mu, R, P.EARTH_J2, a, 0, (inc * Math.PI) / 180);
  const perDay = (rate * 86400 * 180) / Math.PI;
  const ss = (P.sunSyncInclination(P.BODIES.earth.mu, R, P.EARTH_J2, a) * 180) / Math.PI;
  const merc = P.gr1Precession(P.BODIES.sun.mu, 5.7909e10, 0.2056);
  const orbits = (100 * 365.25 * 86400) / P.period(P.BODIES.sun.mu, 5.7909e10);
  return (
    <Card title="Precession: J2 and general relativity">
      <Slider label="altitude" value={alt} min={300} max={36000} step={50} onChange={setAlt} fmt={(v) => `${v} km`} />
      <Slider label="inclination" value={inc} min={0} max={180} step={0.1} onChange={setInc} fmt={(v) => `${v.toFixed(1)}°`} />
      <Stats>
        <Stat k="node drift" v={`${fmtN(perDay, 3)}°/day`} hot />
        <Stat k="sun-synchronous i" v={Number.isFinite(ss) ? `${fmtN(ss, 2)}°` : "not possible"} />
      </Stats>
      <Note>Earth's equatorial bulge (J2 = 1.083×10⁻³) rotates the orbit plane. At the sun-synchronous inclination the node drifts +0.9856°/day, matching Earth's motion round the Sun.</Note>
      <Stats>
        <Stat k="Mercury GR advance" v={`${fmtN(((merc * orbits * 180) / Math.PI) * 3600, 1)}″/century`} hot />
      </Stats>
      <Note>6πGM/(c²a(1−e²)) per orbit, the part Newtonian planetary perturbations do not explain.</Note>
    </Card>
  );
}

function KozaiCard({ playing }: { playing: boolean }) {
  const [inc, setInc] = useState(65);
  const [e0, setE0] = useState(0.05);
  const run = useMemo(() => P.kozaiRun(e0, (inc * Math.PI) / 180, Math.PI / 4, 6, 0.002), [inc, e0]);
  const pred = P.kozaiMaxEcc((inc * Math.PI) / 180);
  const rings = useMemo<{ e: Ring; i: Ring }>(() => {
    const e = ring(run.e.length);
    const i = ring(run.e.length);
    for (let k = 0; k < run.e.length; k++) {
      push(e, run.e[k]);
      push(i, (run.i[k] * 180) / Math.PI / 90);
    }
    return { e, i };
  }, [run]);
  const draw = (c: CanvasRenderingContext2D, w: number, h: number) => {
    clear(c, w, h);
    plotRings(c, 4, 4, w - 8, h - 8, [{ r: rings.e, color: COL.primary }, { r: rings.i, color: COL.blue }], "Kozai cycle: eccentricity (amber), inclination / 90° (blue)", 0, 1);
    label(c, `max e (numeric) ${run.maxE.toFixed(3)}   predicted √(1 − 5/3 cos² i₀) = ${pred.toFixed(3)}`, 10, h - 12, COL.fg);
  };
  return (
    <Card title="Kozai–Lidov effect (secular quadrupole, test particle)">
      <div className="flex flex-col gap-2 md:flex-row">
        <div className="min-w-0 flex-1">
          <CanvasStage draw={draw} playing={playing} className="h-[28vh] min-h-[180px]" label="Kozai cycle plot" />
        </div>
        <div className="flex w-full flex-col gap-2 md:w-64">
          <Slider label="initial inclination to the perturber" value={inc} min={5} max={90} step={1} onChange={setInc} fmt={(v) => `${v}°`} />
          <Slider label="initial eccentricity" value={e0} min={0.01} max={0.5} step={0.01} onChange={setE0} fmt={(v) => v.toFixed(2)} />
          <Note>Below the critical angle 39.2° (or above 140.8°) the eccentricity just wobbles; between, a near-circular orbit swaps inclination for eccentricity while √(1−e²) cos i stays constant. Time is in units of the Kozai time scale, drawn here for ω₀ = 45°.</Note>
        </div>
      </div>
    </Card>
  );
}
