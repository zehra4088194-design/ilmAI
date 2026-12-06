import { useMemo, useState } from "react";
import { CONCEPTS } from "@/modules/launch/concepts";
import { STEPS } from "@/modules/launch/timeline";
import * as P from "@/modules/launch/physics";
import { Btn, Card, Slider, Stat, Approx } from "./ui";

export function LaunchPanel({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [isp, setIsp] = useState(320), [m0, setM0] = useState(500), [mf, setMf] = useState(60);
  const [lat, setLat] = useState(28.5), [inc, setInc] = useState(51.6);
  const items = useMemo(() => {
    const all = [...CONCEPTS.map((c) => ({ id: c.id, title: c.title, cat: c.category, body: c.body, facts: c.facts })), ...STEPS.map((s) => ({ id: s.id, title: s.title, cat: "Procedure · " + s.clock, body: s.explain, facts: s.facts }))];
    const t = q.trim().toLowerCase();
    return t ? all.filter((x) => x.title.toLowerCase().includes(t) || x.body.toLowerCase().includes(t)) : all;
  }, [q]);
  const az = P.inertialAzimuth(inc, lat);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Launch reference</h2><Btn small onClick={onClose}>Close</Btn></div>
      <Card title="Rocket equation">
        <Slider label="Isp" value={isp} min={200} max={460} step={1} onChange={setIsp} fmt={(v) => `${v} s`} />
        <Slider label="Initial mass" value={m0} min={10} max={3000} step={5} onChange={(value) => { setM0(value); setMf((mass) => Math.min(mass, value - 1)); }} fmt={(v) => `${v} t`} />
        <Slider label="Final mass" value={mf} min={1} max={Math.max(2, m0 - 1)} step={1} onChange={setMf} fmt={(v) => `${v} t`} />
        <div className="mt-1 grid grid-cols-2 gap-1.5"><Stat label="Exhaust velocity" value={P.exhaustVelocity(isp).toFixed(0)} unit="m/s" /><Stat label="Δv = ve ln(m0/mf)" value={(P.tsiolkovsky(isp, m0, mf) / 1000).toFixed(2)} unit="km/s" /></div>
      </Card>
      <Card title="Azimuth for an inclination">
        <Slider label="Latitude" value={lat} min={0} max={60} step={0.1} onChange={setLat} fmt={(v) => `${v}°`} />
        <Slider label="Inclination" value={inc} min={0} max={100} step={0.1} onChange={setInc} fmt={(v) => `${v}°`} />
        <div className="mt-1 grid grid-cols-2 gap-1.5"><Stat label="Inertial azimuth" value={Number.isNaN(az) ? "unreachable" : az.toFixed(1)} unit="°" /><Stat label="Earth-spin speed" value={P.rotationSpeed(lat).toFixed(0)} unit="m/s" /></div>
        <p className="text-xs text-muted">sin(az) = cos(i) / cos(φ)</p>
      </Card>
      <input className="min-h-11 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm" placeholder="Search terms and procedure steps" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search launch reference" />
      <ul className="space-y-1.5">
        {items.map((x) => {
          const on = open === x.id;
          return (
            <li key={x.id} className="rounded-lg border border-border bg-surface-2 p-2">
              <button type="button" className="min-h-11 w-full text-left" aria-expanded={on} onClick={() => setOpen(on ? null : x.id)}><div className="text-sm font-semibold">{x.title}</div><div className="text-[10px] uppercase text-muted">{x.cat}</div></button>
              {on ? <div className="mt-1 space-y-1 text-xs">{x.body.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}{x.facts?.length ? <ul className="list-disc pl-4 text-muted">{x.facts.map((f) => <li key={f}>{f}</li>)}</ul> : null}</div> : null}
            </li>
          );
        })}
      </ul>
      <Approx />
    </div>
  );
}
