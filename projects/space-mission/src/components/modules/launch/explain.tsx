import { STEP_BY_ID } from "@/modules/launch/timeline";
import type { Session } from "@/modules/launch/session";
import { fmtClock } from "@/modules/launch/session";
import { Btn, Card, useTick } from "./ui";

export function liveValue(key: string, s: Session): string {
  const f = s.flight;
  switch (key) {
    case "alt": return `${(f.alt / 1000).toFixed(1)} km`;
    case "speed": return `${f.speed.toFixed(0)} m/s`;
    case "vspeed": return `${f.vr.toFixed(0)} m/s`;
    case "accel": return `${f.accel.toFixed(1)} m/s²`;
    case "g": return `${f.gForce.toFixed(2)} g`;
    case "q": return `${(f.q / 1000).toFixed(1)} kPa`;
    case "mach": return `M ${f.mach.toFixed(2)}`;
    case "fuel": return `${(f.propFrac * 100).toFixed(0)} %`;
    case "stage": return `stage ${f.stage + 1}`;
    case "twr": return (f.thrust / (f.mass * 9.80665)).toFixed(2);
    case "apogee": return Number.isFinite(f.orbit.apogeeKm) ? `${f.orbit.apogeeKm.toFixed(0)} km` : "escape";
    case "perigee": return `${f.orbit.perigeeKm.toFixed(0)} km`;
    case "thrust": return `${(f.thrust / 1e6).toFixed(2)} MN`;
    case "mass": return `${(f.mass / 1000).toFixed(0)} t`;
    default: return "-";
  }
}
const LABEL: Record<string, string> = { alt: "Altitude", speed: "Speed", vspeed: "Vertical speed", accel: "Acceleration", g: "G-load", q: "Dyn. pressure", mach: "Mach", fuel: "Propellant", stage: "Stage", twr: "TWR", apogee: "Apogee", perigee: "Perigee", thrust: "Thrust", mass: "Mass" };

/** The Explain card for a timeline step: physics, formulas, facts, checklist and live numbers. */
export function ExplainCard({ stepId, s, onClose }: { stepId: string; s: Session; onClose: () => void }) {
  useTick(5);
  const st = STEP_BY_ID[stepId];
  if (!st) return null;
  return (
    <Card className="border-primary/40" title={<span>{st.title} <span className="font-normal text-muted">· {st.clock}</span></span>} right={<Btn small onClick={onClose}>Close</Btn>}>
      {st.watch?.length ? (
        <div className="mb-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4" aria-label="Live numbers">
          {st.watch.map((k) => (
            <div key={k} className="rounded-lg border border-border bg-surface-2 px-2 py-1">
              <div className="text-[10px] uppercase text-muted">{LABEL[k] ?? k}</div>
              <div className="font-mono text-sm text-primary">{s.mode === "prelaunch" && k !== "mass" ? "-" : liveValue(k, s)}</div>
            </div>
          ))}
        </div>
      ) : null}
      {st.explain.split("\n\n").map((p, i) => <p key={i} className="mb-2 text-sm leading-relaxed">{p}</p>)}
      {st.formulas?.map((f) => (
        <div key={f.label} className="mb-2 rounded-lg border border-border bg-surface-2 p-2">
          <div className="text-xs text-muted">{f.label}</div>
          <div className="font-mono text-sm text-primary">{f.expr}</div>
          {f.note ? <div className="text-xs text-muted">{f.note}</div> : null}
        </div>
      ))}
      {st.checklist ? (
        <ol className="mb-2 space-y-1 text-xs">
          {st.checklist.map((c) => {
            const m = /T-(\d+)\s*(h|min|s)/.exec(c.t);
            const sec = m ? parseInt(m[1], 10) * (m[2] === "h" ? 3600 : m[2] === "min" ? 60 : 1) : 0;
            const done = s.mode !== "prelaunch" || (m ? s.clock >= -sec : false);
            return <li key={c.t} className={done ? "text-emerald-300" : "text-muted"}><span className="font-mono">{done ? "✓" : "○"} {c.t}</span> {c.item}</li>;
          })}
        </ol>
      ) : null}
      {st.facts?.length ? <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted">{st.facts.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      <p className="mt-2 text-[11px] italic text-muted">Clock now: {fmtClock(s.mode === "prelaunch" ? s.clock : s.flight.t)}. Numbers are approximate and vary by vehicle.</p>
    </Card>
  );
}
