import { useEffect, useMemo, useRef, useState } from "react";
import { createLab, type Lab, type ViewId } from "@/modules/relativity/lab";
import { MISSIONS, updateBest, readMissionProgress } from "@/modules/relativity/missions";
import { BlackHoleView } from "./blackhole-view";
import { FabricView } from "./fabric-view";
import { LensView } from "./lens-view";
import { SpecialView } from "./special-view";
import { report } from "@/modules/campaign/events";
import type { ProjectTarget } from "@/modules/project-entry";
import { Modal, btn, btnOn } from "./ui";

const VIEWS: { id: ViewId; label: string }[] = [
  { id: "fabric", label: "Fabric" },
  { id: "lens", label: "Lensing" },
  { id: "hole", label: "Black hole" },
  { id: "special", label: "Special rel." },
];
const KEY = "relativity:done";
const loadDone = (): Record<string, boolean> => { try { return readMissionProgress(localStorage.getItem(KEY)); } catch { return {}; } };
const saveDone = (d: Record<string, boolean>) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage unavailable */ } };
const SEEN = "relativity:learn-seen";

const LEARN: Record<ViewId, { title: string; body: string[] }> = {
  fabric: {
    title: "The fabric is an analogy",
    body: [
      "The grid is a classic ‘embedding diagram’: it draws the curved geometry of a flat slice of space around a mass as if it were a surface (Flamm’s paraboloid, height ∝ √(r_s(r − r_s))). It is a picture, not literal curvature.",
      "In real general relativity there is no ‘down’ for planets to roll toward, space is three-dimensional, and for slow objects like planets most of gravity comes from the curvature of TIME, which a rubber sheet cannot show. Depth here is exaggerated and has no physical axis.",
      "What is real: the orbits. Bodies move under the Schwarzschild effective potential (post-Newtonian force law, sim time ≈ the orbiter’s time): elliptical orbits precess by 6πGM/(c²a(1−e²)) per orbit, circular orbits become unstable inside 3 r_s (the ISCO), and nothing stays outside 1.5 r_s on a circle. Relativity strength is exaggerated roughly 10⁴–10⁵ times so you can watch it.",
      "Gestures: Drop mode — tap = place on a circular orbit, drag = flick with a launch velocity. Orbit view — drag to look from any side. Pinch or scroll to zoom. Shift-drag or right-drag orbits in Drop mode.",
    ],
  },
  lens: {
    title: "Gravitational lensing",
    body: ["Mass bends light by 4GM/(c²b) — twice the Newtonian value. For a point lens a background source has two images on opposite sides of the lens, at θ± = (β ± √(β²+4θ_E²))/2. When the source sits exactly behind the lens the images merge into an Einstein ring of angle θ_E. The brightness of each image is its magnification |μ| = |x⁴/(x⁴−1)|.", "The display is in units of θ_E, the table converts to real angles. Galaxy lenses make rings of about an arcsecond; stars make milliarcsecond rings you only see as brightening (microlensing)."],
  },
  hole: {
    title: "Seeing a black hole",
    body: ["Each pixel traces a light ray backwards through Schwarzschild geometry (u″ + u = 3u², with u = GM/rc²). Rays with impact parameter below 3√3 GM/c² are captured, forming the dark shadow 2.6× larger than the horizon. The disc’s far side is bent over and under the hole, and Doppler beaming brightens the side moving toward us.", "This is the geometry of Interstellar’s Gargantua, minus spin. Horizon, ISCO, tidal and clock numbers are exact for non-spinning holes; spin numbers use Kerr formulas but the image stays Schwarzschild."],
  },
  special: {
    title: "Special relativity",
    body: ["Same laws and the same speed of light for everyone moving at constant velocity. Moving clocks tick slower (÷γ), moving rulers shrink (÷γ), velocities add as (u+v)/(1+uv), and ‘simultaneous’ depends on who you ask.", "In the twin trip the diagram shows why the stay-at-home twin is older: the traveller’s path is shorter in spacetime, and her definition of ‘now’ at home jumps when she turns around."],
  },
};

export default function RelativityLab({ onExit, entry }: { onExit: () => void; entry?: ProjectTarget }) {
  const lab = useRef<Lab | null>(null);
  if (!lab.current) lab.current = createLab();
  const L = lab.current;
  const [view, setView] = useState<ViewId>(() => VIEWS.find((v) => v.id === entry?.view)?.id ?? "fabric");
  const [learn, setLearn] = useState(false);
  const [missions, setMissions] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>(loadDone);
  const [prog, setProg] = useState("");
  const [toast, setToast] = useState("");
  const nonce = useRef(0);
  const activeRef = useRef(active);
  activeRef.current = active;
  const doneRef = useRef(done);
  doneRef.current = done;

  useEffect(() => { try { if (!entry && !localStorage.getItem(SEEN)) { setLearn(true); localStorage.setItem(SEEN, "1"); } } catch { /* ignore */ } }, []);
  useEffect(() => {
    const id = setInterval(() => {
      updateBest(L);
      const m = MISSIONS.find((q) => q.id === activeRef.current);
      if (!m) { setProg(""); return; }
      const p = m.progress(L);
      setProg(p.text);
      if (p.done && !doneRef.current[m.id]) {
        const nd = { ...doneRef.current, [m.id]: true };
        doneRef.current = nd; setDone(nd); saveDone(nd); setToast(`Mission complete: ${m.title}`);
        report("relativity", { id: m.id });
      }
    }, 250);
    return () => clearInterval(id);
  }, [L]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(id);
  }, [toast]);

  const start = (id: string) => {
    const m = MISSIONS.find((q) => q.id === id)!;
    L.pending = { view: m.view, setup: m.setup, nonce: ++nonce.current };
    setActive(id); setView(m.view); setMissions(false);
  };
  const am = MISSIONS.find((q) => q.id === active);
  const content = useMemo(() => LEARN[view], [view]);

  return (
    <div className="absolute inset-0 flex flex-col bg-black text-fg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <header className="z-20 flex items-center gap-1.5 border-b border-border bg-surface/90 px-2 py-1.5">
        <button type="button" className={btn} onClick={onExit} aria-label="Exit Relativity Lab">✕</button>
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} className={`shrink-0 ${view === v.id ? btnOn : btn}`} onClick={() => setView(v.id)}>{v.label}</button>)}
        </div>
        <button type="button" className={btn} onClick={() => setMissions(true)}>Missions {Object.keys(done).length}/{MISSIONS.length}</button>
        <button type="button" className={btn} onClick={() => setLearn(true)} aria-label="Learn">ⓘ</button>
      </header>
      {am ? (
        <button type="button" onClick={() => setMissions(true)} className="min-h-11 min-w-11 z-20 border-b border-border bg-surface/90 px-3 py-1 text-center text-[11px]">
          <span className="text-primary">{am.title}</span>{prog ? <span className="text-muted"> · {prog}</span> : null}{done[am.id] ? " ✓" : ""}
        </button>
      ) : null}
      <main className="relative min-h-0 flex-1">
        {view === "fabric" ? <FabricView lab={L} onLearn={() => setLearn(true)} /> : null}
        {view === "lens" ? <LensView lab={L} /> : null}
        {view === "hole" ? <BlackHoleView lab={L} /> : null}
        {view === "special" ? <SpecialView lab={L} /> : null}
        {toast ? <div role="status" className="absolute inset-x-0 top-12 z-40 mx-auto w-fit rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-fg">{toast}</div> : null}
        {learn ? (
          <Modal title={content.title} onClose={() => setLearn(false)}>
            <div className="space-y-2 text-sm leading-snug">{content.body.map((t, i) => <p key={i}>{t}</p>)}</div>
            <p className="mt-3 text-[11px] text-muted">Facts as of 2026; numbers are standard published values. More in the Codex entries of this module.</p>
          </Modal>
        ) : null}
        {missions ? (
          <Modal title="Relativity missions" onClose={() => setMissions(false)}>
            <div className="space-y-2">
              {MISSIONS.map((m) => (
                <div key={m.id} className={`rounded-lg border p-2 ${active === m.id ? "border-primary" : "border-border"}`}>
                  <div className="flex items-center justify-between gap-2"><b className="text-sm">{done[m.id] ? "✓ " : ""}{m.title}</b><button type="button" className={btn} onClick={() => start(m.id)}>{active === m.id ? "Restart" : "Start"}</button></div>
                  <p className="mt-0.5 text-xs">{m.goal}</p>
                  <p className="text-[11px] text-muted">Hint: {m.hint}</p>
                </div>
              ))}
            </div>
          </Modal>
        ) : null}
      </main>
    </div>
  );
}
