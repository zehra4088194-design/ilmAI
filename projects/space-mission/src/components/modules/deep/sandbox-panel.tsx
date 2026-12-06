import { useState } from "react";
import { SYSTEMS } from "@/modules/deep/data/systems";
import { spawnEvolvedStar, spawnExoSystem } from "@/modules/deep/spawn";
import { Chip, Note } from "./ui";

/** Spawns real systems into the main sandbox through the debug hook window.__apsis. */
function worldCentre(): { x: number; y: number } {
  const a = window.__apsis;
  if (!a) return { x: 0, y: 0 };
  const s0 = a.toScreen(0, 0);
  const s1 = a.toScreen(1, 0);
  const k = s1.x - s0.x || 1;
  return { x: (window.innerWidth / 2 - s0.x) / k, y: (window.innerHeight / 2 - s0.y) / k };
}

export default function SandboxPanel({ onClose }: { onClose: () => void }) {
  const [clear, setClear] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const live = typeof window !== "undefined" && !!window.__apsis;

  const go = (fn: (c: { x: number; y: number }) => { ok: boolean; message: string }) => {
    const hook = window.__apsis;
    if (!hook) {
      setMsg("The sandbox is not running right now.");
      return;
    }
    if (clear) hook.engine.clear();
    const c = worldCentre();
    const result = fn(c);
    setMsg(result.message);
    if (result.ok) {
      onClose();
      queueMicrotask(() => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: "sandbox" } })));
    }
  };

  return (
    <div className="space-y-3 text-sm text-[#e7e2d6]">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Real systems in the sandbox</h2>
        <button type="button" onClick={onClose} className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3" aria-label="Close panel">Close</button>
      </div>
      <Note>Drops a famous exoplanet system into the main sandbox, ready to orbit. Orbit sizes are compressed and periods are not to scale. Planet masses are mapped to sandbox units.</Note>
      <label className="flex min-h-11 items-center gap-2 text-xs">
        <input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} className="h-5 w-5" />
        Clear the sandbox first
      </label>
      {!live ? <Note tone="warn">Open this from the main sandbox to spawn systems.</Note> : null}
      <div className="flex flex-wrap gap-1.5">
        {SYSTEMS.map((s) => (
          <Chip key={s.id} onClick={() => go((c) => spawnExoSystem(window.__apsis!.engine, s.id, c.x, c.y))} title={s.tagline}>
            {s.name} <span className="text-muted">· {s.planets.length}</span>
          </Chip>
        ))}
      </div>
      <p className="text-xs font-medium">Evolved stars</p>
      <div className="flex flex-wrap gap-1.5">
        <Chip onClick={() => go((c) => spawnEvolvedStar(window.__apsis!.engine, "giant", c.x, c.y))}>Red giant (our Sun, later)</Chip>
        <Chip onClick={() => go((c) => spawnEvolvedStar(window.__apsis!.engine, "supergiant", c.x, c.y))}>Red supergiant (Betelgeuse-like)</Chip>
      </div>
      {msg ? <Note>{msg}</Note> : null}
    </div>
  );
}
