import type { ModuleDef, CodexEntry } from "../types";
import { CONCEPTS } from "./concepts.ts";
import { VEHICLES } from "./vehicles.ts";
import { SITES, PAKISTAN } from "./sites.ts";
import { STEPS } from "./timeline.ts";
import { FAILURES } from "./failures.ts";
import { CAPSULES } from "./returnsim.ts";
import { ENGINES } from "./workshop.ts";
import { LaunchScene } from "@/components/modules/launch/launch-scene";
import { LaunchPanel } from "@/components/modules/launch/launch-panel";

const codex: CodexEntry[] = [
  ...CONCEPTS.map((c) => ({ id: c.id, title: c.title, category: c.category, body: c.body, facts: c.facts })),
  ...VEHICLES.map((v) => ({
    id: `${v.id}-codex`, title: v.name, category: "Launch vehicles",
    body: `${v.blurb} Operator: ${v.operator}, ${v.era}. Approximate figures: height ${v.height} m, ${v.stages.length} stage(s), ${v.leoPayloadNote}.`,
    facts: v.facts,
  })),
  ...CAPSULES.map((c) => ({ id: `${c.id}-codex`, title: c.name, category: "Spacecraft", body: `${c.note} Heat shield: ${c.shield}.`, facts: [`Entry mass about ${c.mass} kg (approximate)`, `Escape system: ${c.les.name}`] })),
  ...ENGINES.map((e) => ({ id: `launch:engine-${e.id.replace(/^launch:/, "")}-codex`, title: e.name, category: "Engines", body: e.note, facts: [`Vacuum thrust about ${(e.thrustVac / 1000).toFixed(0)} kN (approximate)`, `Isp ${e.ispSL}-${e.ispVac} s (sea level / vacuum, approximate)`] })),
  ...SITES.map((s) => ({ id: `${s.id}-codex`, title: s.name, category: "Launch sites", body: s.summary, facts: s.facts })),
  ...STEPS.map((s) => ({ id: `${s.id}-codex`, title: s.title, category: "Launch procedure", body: s.explain.split("\n\n")[0], facts: s.facts })),
  ...FAILURES.map((f) => ({ id: `${f.id}-codex`, title: f.title, category: f.kind === "history" ? "Spaceflight history" : "Abort modes", body: `${f.summary} ${f.lesson}`, facts: f.facts })),
  { id: "launch:pakistan-codex", title: "Pakistan's space programme (SUPARCO)", category: "Spaceflight history", body: PAKISTAN.intro, facts: PAKISTAN.timeline.slice(0, 8).map((t) => `${t.date}: ${t.text}`) },
];

const def: ModuleDef = {
  id: "launch",
  title: "Rocket Launch Simulator",
  codex,
  scenes: [{ id: "launch-scene", title: "Rocket Launch Simulator", scaleLabel: "pad to orbit and back", Component: LaunchScene }],
  panels: [{ id: "launch-panel", title: "Launch reference", Component: LaunchPanel }],
};
export default def;
