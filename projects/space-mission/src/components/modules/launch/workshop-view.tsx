import { useEffect, useMemo, useRef, useState } from "react";
import { ENGINES, STARTER, analyseStatic, designToSpec, engineById, evaluateDesign, type RocketDesign, type Verdict } from "@/modules/launch/workshop";
import { SITES, siteById, siteAzimuth } from "@/modules/launch/sites";
import { Btn, Card, Select, Slider, Stat, Tag, Approx } from "./ui";

function staticHints(d: RocketDesign, a: ReturnType<typeof analyseStatic>): string[] {
  const h: string[] = [];
  if (a.twr < 1.2) h.push(`Liftoff thrust-to-weight is ${a.twr.toFixed(2)}. A rocket needs more than 1.0 to leave the pad and about 1.2-1.5 to climb efficiently: add engines to stage 1 or reduce mass.`);
  if (a.marginDv < 0) h.push(`You are about ${(-a.marginDv / 1000).toFixed(1)} km/s short of the roughly ${(a.budgetDv / 1000).toFixed(1)} km/s needed. Add propellant, add a second stage, use a higher-Isp engine on top, or cut the payload.`);
  if (d.stages.length === 1 && a.marginDv < 1500) h.push("A single stage rarely reaches orbit with chemical propellants: dropping empty tanks (staging) is what makes the rocket equation work.");
  const top = d.stages[d.stages.length - 1];
  if (top && ["merlin", "srm", "hyper"].includes(top.engine) && d.stages.length > 1) h.push("The top stage works in vacuum: a vacuum-optimised engine (bigger nozzle, higher Isp) gives more delta-v for the same propellant.");
  a.stageTwr.forEach((t, i) => { if (i > 0 && t < 0.4) h.push(`Stage ${i + 1} has a thrust-to-weight of only ${t.toFixed(2)}: it will burn for a long time and waste delta-v fighting gravity. Add thrust.`); });
  if (d.stages[0] && engineById[d.stages[0].engine]?.ispSL < 100) h.push("Stage 1 engine cannot work at sea level (vacuum nozzle): use a sea-level engine on the first stage.");
  if (!h.length) h.push("Looks balanced on paper. Press Test fly to run the full ascent simulation and see whether it survives max-Q and circularises.");
  return h;
}

export function WorkshopView({ onFly }: { onFly: (d: RocketDesign, v: Verdict | null) => void }) {
  const [d, setD] = useState<RocketDesign>(() => structuredClone(STARTER));
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(false);
  const [hintN, setHintN] = useState(0);
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  const a = useMemo(() => analyseStatic(d), [d]);
  const spec = useMemo(() => designToSpec(d), [d]);
  const hints = useMemo(() => [...staticHints(d, a), ...(verdict?.hints ?? [])], [d, a, verdict]);
  const up = (p: Partial<RocketDesign>) => { setD({ ...d, ...p }); setVerdict(null); };
  const upStage = (i: number, p: Partial<RocketDesign["stages"][number]>) => up({ stages: d.stages.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  const test = () => {
    setBusy(true);
    pending.current = window.setTimeout(() => { try { setVerdict(evaluateDesign(d)); setHintN((n) => Math.max(n, 1)); } finally { setBusy(false); } }, 20);
  };
  const site = siteById[d.siteId];
  const H = 190;
  return (
    <div className="space-y-3">
      <Card title="Build your own rocket">
        <p className="text-sm text-muted">Pick engines and propellant for each stage, choose a payload, then test fly. The mission: reach low Earth orbit. Approximate engine data; one effective Isp per stage.</p>
      </Card>
      <div className="grid gap-3 lg:grid-cols-[220px_1fr]">
        <Card title="Your rocket">
          <svg viewBox={`0 0 200 ${H + 30}`} className="mx-auto h-56 w-full" role="img" aria-label="Side view of the rocket you are building">
            {(() => {
              const total = spec.stages.reduce((x, s) => x + s.dry + s.prop, 0) + 1;
              let y = H + 10;
              const out = [];
              const w = 34;
              for (let i = 0; i < spec.stages.length; i++) {
                const st = spec.stages[i];
                const hh = Math.max(14, ((st.dry + st.prop) / total) * (H - 40));
                y -= hh;
                out.push(<rect key={i} x={100 - w / 2} y={y} width={w} height={hh} fill={i % 2 ? "#cfd6dc" : "#e8edf2"} stroke="#69727b" />);
                out.push(<text key={`t${i}`} x={100 + w / 2 + 6} y={y + hh / 2 + 3} fontSize="9" fill="#8d948c">{`S${i + 1}: ${d.stages[i].count}× ${d.stages[i].engine}`}</text>);
                if (i === 0) out.push(<path key="f" d={`M ${100 - 10} ${H + 10} L 100 ${H + 28} L ${100 + 10} ${H + 10}`} fill="#ffa43c" />);
              }
              out.push(<path key="n" d={`M ${100 - w / 2} ${y} Q ${100 - w / 2} ${y - 30} 100 ${y - 32} Q ${100 + w / 2} ${y - 30} ${100 + w / 2} ${y} Z`} fill={d.fairing ? "#d7dde2" : "#e3a445"} stroke="#69727b" />);
              return out;
            })()}
          </svg>
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            <Stat label="Liftoff mass" value={(a.liftoffMass / 1000).toFixed(0)} unit="t" />
            <Stat label="Liftoff TWR" value={a.twr.toFixed(2)} warn={a.twr < 1.15} />
          </div>
        </Card>
        <div className="space-y-3">
          {d.stages.map((st, i) => (
            <Card key={i} title={`Stage ${i + 1}`} right={d.stages.length > 1 ? <Btn small onClick={() => up({ stages: d.stages.filter((_, j) => j !== i) })}>Remove</Btn> : null}>
              <div className="grid gap-2 sm:grid-cols-3">
                <Select label="Engine" value={st.engine} options={ENGINES.map((e) => ({ v: e.id, t: e.name }))} onChange={(v) => upStage(i, { engine: v })} />
                <Slider label="Engines" value={st.count} min={1} max={i === 0 ? 12 : 6} step={1} onChange={(v) => upStage(i, { count: v })} />
                <Slider label="Propellant" value={st.propKg} min={500} max={i === 0 ? 450000 : 150000} step={500} onChange={(v) => upStage(i, { propKg: v })} fmt={(v) => `${(v / 1000).toFixed(1)} t`} />
              </div>
              <p className="mt-1 text-xs text-muted">{engineById[st.engine]?.note} Stage Δv ≈ {((a.stageDv[i] ?? 0) / 1000).toFixed(2)} km/s, stage TWR {(a.stageTwr[i] ?? 0).toFixed(2)}.</p>
            </Card>
          ))}
          {d.stages.length < 3 ? <Btn small onClick={() => up({ stages: [...d.stages, { engine: "rl10", count: 1, propKg: 5000 }] })}>+ Add a stage on top</Btn> : null}
          <Card title="Payload, site and target">
            <div className="grid gap-2 sm:grid-cols-2">
              <Slider label="Payload" value={d.payloadKg} min={100} max={30000} step={100} onChange={(v) => up({ payloadKg: v })} fmt={(v) => `${(v / 1000).toFixed(1)} t`} />
              <Slider label="Target altitude" value={d.targetAltKm} min={160} max={600} step={10} onChange={(v) => up({ targetAltKm: v })} fmt={(v) => `${v} km`} />
              <Select label="Launch site" value={d.siteId} options={SITES.map((s) => ({ v: s.id, t: s.short }))} onChange={(id) => up({ siteId: id, latDeg: siteById[id].lat, azDeg: siteAzimuth(id, d.azDeg) })} />
              <Slider label="Azimuth" value={d.azDeg} min={site?.azimuthRangeDeg?.[0] ?? 0} max={site?.azimuthRangeDeg?.[1] ?? 360} step={1} onChange={(v) => up({ azDeg: v })} fmt={(v) => `${v}°`} />
            </div>
            <div className="mt-1 flex flex-wrap gap-3 text-xs"><label className="flex min-h-11 items-center gap-1"><input type="checkbox" checked={d.fairing} onChange={(e) => up({ fairing: e.target.checked })} /> Payload fairing</label><label className="flex min-h-11 items-center gap-1"><input type="checkbox" checked={d.bucket} onChange={(e) => up({ bucket: e.target.checked })} /> Throttle bucket at max-Q</label></div>
          </Card>
          <Card title="Delta-v budget">
            <div className="grid grid-cols-3 gap-1.5"><Stat label="Rocket Δv" value={(a.idealDv / 1000).toFixed(2)} unit="km/s" /><Stat label="Needed (LEO)" value={(a.budgetDv / 1000).toFixed(2)} unit="km/s" /><Stat label="Margin" value={(a.marginDv / 1000).toFixed(2)} unit="km/s" warn={a.marginDv < 0} /></div>
            {a.problems.map((p) => <p key={p} className="mt-1 text-xs text-red-300">{p}</p>)}
            <div className="mt-2 flex flex-wrap gap-2">
              <Btn tone="primary" onClick={test} disabled={busy || !a.valid}>{busy ? "Testing..." : "Test fly"}</Btn>
              <Btn onClick={() => setHintN(Math.min(hints.length, hintN + 1))} disabled={hintN >= hints.length}>Hint ({Math.min(hintN, hints.length)}/{hints.length})</Btn>
              <Btn onClick={() => { setD(structuredClone(STARTER)); setVerdict(null); setHintN(0); }}>Reset to starter</Btn>
              <Btn onClick={() => onFly(d, verdict)} disabled={busy || !a.valid}>Fly in simulator</Btn>
            </div>
            <Approx>Δv here is a rough ideal figure; the Test fly run is the real check.</Approx>
          </Card>
          {hintN > 0 ? <Card title="Hints"><ul className="list-disc space-y-1 pl-4 text-sm">{hints.slice(0, hintN).map((h) => <li key={h}>{h}</li>)}</ul></Card> : null}
          {verdict ? (
            <Card className={verdict.reaches ? "border-emerald-500/50" : "border-red-500/50"} title={verdict.headline} right={<Tag tone={verdict.reaches ? "ok" : "warn"}>{verdict.reaches ? "orbit reached" : "not in orbit"}</Tag>}>
              {verdict.summary ? <p className="text-sm">{verdict.summary.reason}</p> : null}
              <ul className="mt-1 list-disc pl-4 text-xs text-muted">{verdict.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              {verdict.summary ? <div className="mt-2 grid grid-cols-3 gap-1.5"><Stat label="Peak q" value={(verdict.summary.qMax / 1000).toFixed(0)} unit="kPa" /><Stat label="Peak g" value={verdict.summary.gMax.toFixed(1)} /><Stat label="Orbit" value={Number.isFinite(verdict.summary.apogeeKm) ? `${verdict.summary.perigeeKm.toFixed(0)}x${verdict.summary.apogeeKm.toFixed(0)}` : "-"} unit="km" /></div> : null}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
