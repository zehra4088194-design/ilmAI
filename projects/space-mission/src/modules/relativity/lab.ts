import { RelSim } from "./sim.ts";

export type ViewId = "fabric" | "lens" | "hole" | "special";
export type FabricTool = "orbit" | "drop";
export type DropKind = "planet" | "probe" | "cloud" | "star" | "neutron" | "hole";

/** Mutable state shared by the views and the mission tracker (kept out of React state: views write it every frame). */
export type Lab = {
  sim: RelSim;
  lens: { u: number; ringSeen: boolean; bestU: number };
  special: { twinDiff: number; twinLaunched: boolean; twinDone: boolean; beta: number };
  pending: { view: ViewId; setup: string | null; nonce: number } | null;
  best: { earthRevs: number; mercuryShift: number; holeRevs: number; holeRmin: number };
};
export function createLab(): Lab {
  const sim = new RelSim();
  sim.reset("sun");
  return {
    sim,
    lens: { u: 1.4, ringSeen: false, bestU: 9 },
    special: { twinDiff: 0, twinLaunched: false, twinDone: false, beta: 0.6 },
    pending: null,
    best: { earthRevs: 0, mercuryShift: 0, holeRevs: 0, holeRmin: Infinity },
  };
}
