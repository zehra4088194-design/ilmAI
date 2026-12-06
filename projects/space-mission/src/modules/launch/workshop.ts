// "Build your own rocket" workshop: parts catalogue, design -> VehicleSpec, and analysis with hints.
import * as P from "./physics.ts";
import type { VehicleSpec, StageSpec } from "./vehicles.ts";
import { autoTune, runHeadless, type RunSummary, type Program } from "./sim.ts";

export type EngineDef = { id: string; name: string; thrustVac: number; ispVac: number; ispSL: number; mass: number; prop: string; solid?: boolean; note: string };
export const ENGINES: EngineDef[] = [
  { id: "merlin", name: "Kerolox booster engine (Merlin-class)", thrustVac: 914e3, ispVac: 311, ispSL: 282, mass: 470, prop: "kerolox", note: "Dense, cheap, good first-stage thrust." },
  { id: "merlin-vac", name: "Kerolox vacuum engine (MVac-class)", thrustVac: 934e3, ispVac: 348, ispSL: 200, mass: 500, prop: "kerolox", note: "Big nozzle: efficient in vacuum, cannot run at sea level." },
  { id: "rutherford", name: "Small kerolox engine (Rutherford-class)", thrustVac: 25e3, ispVac: 343, ispSL: 311, mass: 35, prop: "kerolox", note: "Tiny rockets and upper stages." },
  { id: "rs25", name: "Hydrolox engine (RS-25-class)", thrustVac: 2279e3, ispVac: 452, ispSL: 366, mass: 3500, prop: "hydrolox", note: "Highest Isp, heavy, bulky tanks." },
  { id: "rl10", name: "Hydrolox upper-stage engine (RL10-class)", thrustVac: 110e3, ispVac: 462, ispSL: 150, mass: 190, prop: "hydrolox", note: "Efficient but low thrust." },
  { id: "raptor", name: "Methalox engine (Raptor-class)", thrustVac: 2420e3, ispVac: 350, ispSL: 327, mass: 1600, prop: "methalox", note: "Good Isp and density; reusable-friendly." },
  { id: "hyper", name: "Hypergolic engine (Vikas-class)", thrustVac: 800e3, ispVac: 293, ispSL: 262, mass: 800, prop: "hypergolic", note: "Storable, ignites on contact, toxic." },
  { id: "srm", name: "Solid rocket motor (1 MN)", thrustVac: 1.0e6, ispVac: 268, ispSL: 242, mass: 0, prop: "solid", solid: true, note: "Cheap, simple, cannot be shut down or restarted." },
];
export type PropDef = { id: string; name: string; density: number; tankFrac: number };
export const PROPS: Record<string, PropDef> = {
  kerolox: { id: "kerolox", name: "LOX / RP-1", density: 1030, tankFrac: 0.06 },
  hydrolox: { id: "hydrolox", name: "LOX / LH2", density: 360, tankFrac: 0.14 },
  methalox: { id: "methalox", name: "LOX / methane", density: 830, tankFrac: 0.075 },
  hypergolic: { id: "hypergolic", name: "N2O4 / UDMH", density: 1200, tankFrac: 0.07 },
  solid: { id: "solid", name: "Solid propellant", density: 1750, tankFrac: 0.1 },
};
export const engineById: Record<string, EngineDef> = Object.fromEntries(ENGINES.map((e) => [e.id, e]));

export type StageDesign = { engine: string; count: number; propKg: number };
export type RocketDesign = { name: string; stages: StageDesign[]; payloadKg: number; fairing: boolean; bucket: boolean; siteId: string; latDeg: number; azDeg: number; targetAltKm: number };

export const STARTER: RocketDesign = {
  name: "My rocket",
  stages: [{ engine: "merlin", count: 3, propKg: 100000 }, { engine: "merlin-vac", count: 1, propKg: 26000 }],
  payloadKg: 2500, fairing: true, bucket: true, siteId: "launch:site-cape", latDeg: 28.5, azDeg: 90, targetAltKm: 300,
};

export function stageDry(d: StageDesign) {
  const e = engineById[d.engine];
  const p = PROPS[e.prop];
  return e.mass * d.count + p.tankFrac * d.propKg + 0.02 * d.propKg + 150; // engines + tanks + interstage/avionics
}

export function designToSpec(d: RocketDesign): VehicleSpec {
  const stages: StageSpec[] = d.stages.map((s, i) => {
    const e = engineById[s.engine];
    const p = PROPS[e.prop];
    return {
      name: `Stage ${i + 1}`, dry: stageDry(s), prop: s.propKg, thrustVac: e.thrustVac * s.count, ispVac: e.ispVac, ispSL: e.ispSL,
      engines: `${s.count}x ${e.name}`, propellant: p.name, restart: !e.solid && i === d.stages.length - 1,
      bucket: i === 0 && d.bucket && !e.solid ? 0.75 : undefined, maxG: i > 0 && !e.solid ? 5 : undefined,
    };
  });
  const s1 = d.stages[0];
  const vol = s1.propKg / PROPS[engineById[s1.engine].prop].density;
  const diameter = Math.max(0.8, Math.cbrt(vol / (2 * Math.PI)) * 2 * 0.95);
  return {
    id: "launch:custom", name: d.name, operator: "You", era: "now", height: diameter * 9, diameter, stages, payload: d.payloadKg, payloadLabel: "Your payload", payloadMax: 200000,
    fairingMass: d.fairing ? 0.05 * d.payloadKg + 60 : 0, fairingLabel: d.fairing ? "Fairing" : "none", frontalArea: Math.PI * (diameter / 2) ** 2 * 1.1,
    qLimit: d.fairing ? 38000 : 22000, site: d.siteId, latDeg: d.latDeg, azDeg: d.azDeg, targetAltKm: d.targetAltKm, incDeg: P.inclinationFromAzimuth(d.latDeg, d.azDeg),
    leoPayloadNote: "n/a", blurb: "Custom design", facts: [], status: "development",
  };
}

export type Analysis = {
  liftoffMass: number; liftoffThrust: number; twr: number;
  stageDv: number[]; idealDv: number; budgetDv: number; marginDv: number; stageTwr: number[];
  valid: boolean; problems: string[];
};

export function analyseStatic(d: RocketDesign): Analysis {
  const spec = designToSpec(d);
  const problems: string[] = [];
  let up = d.payloadKg + spec.fairingMass;
  const stageDv: number[] = [];
  const stageTwr: number[] = [];
  const masses: number[] = [];
  for (let i = spec.stages.length - 1; i >= 0; i--) {
    const s = spec.stages[i];
    const m0 = up + s.dry + s.prop;
    masses[i] = m0;
    const mf = m0 - s.prop;
    stageDv[i] = P.tsiolkovsky(0.5 * (s.ispVac + s.ispSL) * (i === 0 ? 1 : 0) + (i === 0 ? 0 : s.ispVac), m0, mf);
    stageTwr[i] = s.thrustVac / (m0 * P.G0);
    up = m0;
  }
  const liftoffMass = masses[0];
  const s0 = spec.stages[0];
  const liftoffThrust = s0.thrustVac * (s0.ispSL / s0.ispVac);
  const twr = liftoffThrust / (liftoffMass * P.G0);
  const idealDv = stageDv.reduce((a, b) => a + b, 0);
  const budget = P.leoBudget(d.targetAltKm, d.latDeg, d.azDeg).total;
  for (const [i, s] of d.stages.entries()) if (s.count < 1 || s.propKg < 100) problems.push(`Stage ${i + 1} needs at least one engine and some propellant.`);
  return { liftoffMass, liftoffThrust, twr, stageDv, idealDv, budgetDv: budget, marginDv: idealDv - budget, stageTwr, valid: problems.length === 0, problems };
}

export type Verdict = { reaches: boolean; headline: string; reasons: string[]; hints: string[]; summary: RunSummary | null; program: Program | null; analysis: Analysis };

/** Fly the design with an auto-tuned pitch program and explain the outcome. `quick` skips the search (default program only). */
export function evaluateDesign(d: RocketDesign, quick = false): Verdict {
  const an = analyseStatic(d);
  const reasons: string[] = [];
  const hints: string[] = [];
  if (!an.valid) return { reaches: false, headline: "Design incomplete", reasons: an.problems, hints: [], summary: null, program: null, analysis: an };
  if (an.twr < 1) {
    reasons.push(`Thrust-to-weight at liftoff is ${an.twr.toFixed(2)}: the rocket cannot leave the pad (needs > 1, ideally 1.2-1.6).`);
    hints.push("Add engines to stage 1 or remove propellant/payload until liftoff TWR is above 1.2.");
    return { reaches: false, headline: "Stuck on the pad: TWR too low", reasons, hints, summary: null, program: null, analysis: an };
  }
  const spec = designToSpec(d);
  const opts = { payload: d.payloadKg, latDeg: d.latDeg, azDeg: d.azDeg, targetAltKm: d.targetAltKm, landing: "expendable" as const, bucket: d.bucket };
  let program: Program;
  let summary: RunSummary;
  if (quick) { const r = runHeadless(spec, opts, 0.25); summary = r.summary; program = r.flight.program; }
  else { const r = autoTune(spec, opts, 0.25); summary = r.summary; program = r.program; }
  if (summary.ok) return { reaches: true, headline: `Orbit reached: ${summary.perigeeKm.toFixed(0)} x ${summary.apogeeKm.toFixed(0)} km`, reasons: [`Max-Q ${(summary.qMax / 1000).toFixed(1)} kPa, peak ${summary.gMax.toFixed(1)} g, gravity loss ${(summary.dvGravity / 1000).toFixed(2)} km/s, drag loss ${(summary.dvDrag / 1000).toFixed(2)} km/s.`], hints: an.marginDv < 300 ? ["Margin is thin: a bit more propellant or less payload makes the result robust."] : [], summary, program, analysis: an };
  switch (summary.code) {
    case "maxq":
      if (an.marginDv < 0) break;
      reasons.push(`Structural failure at max-Q: dynamic pressure exceeded the design limit (~${(spec.qLimit / 1000).toFixed(0)} kPa).`);
      hints.push("Enable the throttle bucket, lower stage-1 TWR, pitch over earlier, or add a fairing (an exposed payload lowers the limit).");
      break;
    case "crash": case "twr":
      reasons.push("The rocket fell back before reaching orbit.");
      hints.push("Increase thrust or reduce mass so the first stage keeps TWR above ~1.2 through its burn.");
      break;
    default:
      reasons.push(summary.reason);
  }
  if (an.marginDv < 0) {
    reasons.push(`Not enough delta-v: ideal ${(an.idealDv / 1000).toFixed(2)} km/s vs about ${(an.budgetDv / 1000).toFixed(2)} km/s needed (orbital speed + losses - Earth rotation).`);
    hints.push("Add propellant to the upper stage, add a stage, or switch an upper stage to LOX/LH2 for higher Isp.");
    if (d.stages.length === 1) hints.push("A single stage rarely reaches orbit: drop empty tank mass with a second stage (the rocket equation rewards staging).");
    if (d.payloadKg > 5000) hints.push("Try a smaller payload: every kg on top costs delta-v.");
  } else if (summary.code === "dv" || summary.code === "apogee") {
    hints.push("The ideal delta-v looks sufficient, so losses are eating it: check the pitch program (gravity loss) or raise stage-1 TWR.");
  }
  const last = spec.stages[spec.stages.length - 1];
  if (engineById[d.stages[d.stages.length - 1].engine].solid) hints.push("The last stage is solid: it cannot restart to circularise. Use a liquid engine on the top stage.");
  if (an.stageTwr[an.stageTwr.length - 1] < 0.12) hints.push("The upper stage has very low thrust: long burns waste delta-v. Add a second engine or reduce its propellant.");
  void last;
  return { reaches: false, headline: summary.code === "maxq" && an.marginDv >= 0 ? "Broke up at max-Q" : an.marginDv < 0 ? "Not enough delta-v" : "Did not reach orbit", reasons, hints, summary, program, analysis: an };
}
