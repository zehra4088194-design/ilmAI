// Missions for the launch module. Evaluation is pure: the UI passes what happened and gets stars + feedback.
import type { Program } from "./sim.ts";

export type MissionId = string;
export type Mission = {
  id: MissionId; title: string; brief: string; vehicle?: string; workshop?: boolean; lock?: { payload?: number; landing?: "ship" | "pad"; program?: Partial<Program>; azDeg?: number; failure?: { t: number; thrustFrac: number } };
  hint: string; stars: string[]; // 3 star criteria text
};

export const MISSIONS: Mission[] = [
  { id: "launch:mission-f9-orbit", title: "Reach orbit with a Falcon 9", brief: "Fly the full ascent: liftoff, max-Q, MECO, stage separation, fairing jettison, second-stage burn, coast and circularisation.", vehicle: "launch:falcon-9",
    hint: "The default program works. Open Explain at each step and watch dynamic pressure peak near T+1:10.", stars: ["Reach orbit", "Perigee within 10 km of the target", "Peak dynamic pressure under 35 kPa"] },
  { id: "launch:mission-design-leo", title: "Design a rocket that reaches LEO", brief: "Use the workshop: choose stages, engines, propellant, payload and fairing so that the sim says 'orbit reached'.", workshop: true,
    hint: "You need roughly 9.3-9.4 km/s of delta-v including losses and liftoff TWR above 1.2. Two stages and a vacuum engine on top help.", stars: ["Reach orbit", "Payload of at least 2 t", "Payload at least 1.5% of liftoff mass"] },
  { id: "launch:mission-fix-turn", title: "Fix the gravity turn", brief: "This Falcon 9 flies a bad pitch program (kick far too large, too early). Adjust 'vertical rise' and 'pitch kick' so it reaches orbit without exceeding the max-Q limit.", vehicle: "launch:falcon-9", lock: { program: { tVert: 3, kickDeg: 9, kUpper: 0.0011 } },
    hint: "Real vehicles rise vertically for a few seconds, then tilt by well under 1-2 degrees and let gravity bend the path. Try a kick near 0.5 degree.", stars: ["Reach orbit", "Gravity loss under 1.3 km/s", "Max-Q under 35 kPa"] },
  { id: "launch:mission-iss-plane", title: "Launch into the ISS plane", brief: "From Cape Canaveral, choose the launch azimuth that gives the ISS inclination (51.6 deg), then wait for the planar launch window.", vehicle: "launch:falcon-9", lock: { payload: 12000 },
    hint: "cos(i) = cos(latitude) * sin(azimuth). At 28.5 deg N, the azimuth for 51.6 deg is about 45 deg. The plane passes over the site twice a day.", stars: ["Inclination within 1 deg of 51.6", "Launch inside the window (plane error under 1 deg)", "Reach orbit"] },
  { id: "launch:mission-abort", title: "Survive an abort", brief: "A crewed launch suffers an anomaly in flight. Press ABORT in time: the escape system must pull the capsule clear and land it under parachutes.", vehicle: "launch:soyuz", lock: { failure: { t: 55, thrustFrac: 0.3 } },
    hint: "Abort as soon as the caution light appears. The launch-escape motor burns only a few seconds, so the sooner the better.", stars: ["Capsule lands safely", "Abort within 5 s of the alert", "Peak escape load under 12 g"] },
  { id: "launch:mission-land-booster", title: "Land the booster", brief: "After stage separation, fly the Falcon 9 booster home: flip, boost-back (pad) or entry burn, grid fins and a suicide landing burn.", vehicle: "launch:falcon-9", lock: { landing: "pad" },
    hint: "The return is automatic in this sim; your job is to make the ascent leave enough landing propellant. Switch between pad and drone ship and compare payload.", stars: ["Booster lands", "Touchdown under 4 m/s", "Within 10 m of the target"] },
];
export const missionById: Record<string, Mission> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export type MissionCtx = {
  orbitOk?: boolean; perigeeKm?: number; targetKm?: number; qMaxPa?: number; gravityLossMps?: number; incDeg?: number; planeErrDeg?: number;
  payloadKg?: number; liftoffMassKg?: number; capsuleOk?: boolean; abortDelayS?: number | null; peakG?: number;
  boosterOk?: boolean; touchdownMps?: number; missM?: number;
};
export type MissionResult = { done: boolean; stars: number; checks: boolean[]; note: string };

export function evaluateMission(id: MissionId, c: MissionCtx): MissionResult {
  let checks: boolean[] = [];
  let note = "";
  switch (id) {
    case "launch:mission-f9-orbit":
      checks = [!!c.orbitOk, !!c.orbitOk && Math.abs((c.perigeeKm ?? 0) - (c.targetKm ?? 0)) <= 10, !!c.orbitOk && (c.qMaxPa ?? 1e9) < 35000];
      break;
    case "launch:mission-design-leo":
      checks = [!!c.orbitOk, !!c.orbitOk && (c.payloadKg ?? 0) >= 2000, !!c.orbitOk && (c.payloadKg ?? 0) >= 0.015 * (c.liftoffMassKg ?? 1e12)];
      break;
    case "launch:mission-fix-turn":
      checks = [!!c.orbitOk, !!c.orbitOk && (c.gravityLossMps ?? 1e9) < 1300, !!c.orbitOk && (c.qMaxPa ?? 1e9) < 35000];
      break;
    case "launch:mission-iss-plane":
      checks = [Math.abs((c.incDeg ?? 0) - 51.6) <= 1, (c.planeErrDeg ?? 99) < 1, !!c.orbitOk];
      break;
    case "launch:mission-abort":
      checks = [!!c.capsuleOk, c.abortDelayS != null && c.abortDelayS <= 5, !!c.capsuleOk && (c.peakG ?? 99) < 12];
      break;
    case "launch:mission-land-booster":
      checks = [!!c.boosterOk, !!c.boosterOk && (c.touchdownMps ?? 99) < 4, !!c.boosterOk && (c.missM ?? 999) <= 10];
      break;
    default:
      note = "unknown mission";
  }
  const stars = checks.filter(Boolean).length;
  return { done: !!checks[0], stars, checks, note };
}
