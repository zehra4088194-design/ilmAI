import { useState } from "react";
import { VEHICLES, type VehicleSpec } from "@/modules/launch/vehicles";
import { CAPSULES } from "@/modules/launch/returnsim";
import { FAILURES } from "@/modules/launch/failures";
import { MISSIONS } from "@/modules/launch/missions";
import { Btn, Card, Stat, Tag, Approx, cx } from "./ui";

const liftoffMass = (v: VehicleSpec) => v.stages.reduce((a, s) => a + s.dry + s.prop + (s.boosters ? s.boosters.dry + s.boosters.prop : 0), 0) + v.payload;
const liftoffThrust = (v: VehicleSpec) => { const s = v.stages[0]; return s.thrustVac * (s.ispSL / s.ispVac) + (s.boosters ? s.boosters.thrustVac * (s.boosters.ispSL / s.boosters.ispVac) : 0); };

export function VehiclesView({ onFly }: { onFly: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const maxH = Math.max(...VEHICLES.map((v) => v.height));
  return (
    <div className="space-y-3">
      <Card title="18 launch vehicles"><p className="text-sm text-muted">Approximate public figures flattened into a simple stage model. Tap a card for details, or fly it.</p><Approx /></Card>
      <div className="grid gap-3 sm:grid-cols-2">
        {VEHICLES.map((v) => {
          const on = open === v.id;
          return (
            <Card key={v.id} className={cx(on && "border-primary/50")}>
              <button type="button" className="flex w-full items-end gap-3 text-left" onClick={() => setOpen(on ? null : v.id)} aria-expanded={on}>
                <svg viewBox="0 0 24 70" className="h-16 w-6 shrink-0" aria-hidden="true"><rect x="9" y={70 - (v.height / maxH) * 66} width="6" height={(v.height / maxH) * 66} fill="#e8edf2" /><path d={`M9 ${70 - (v.height / maxH) * 66} L12 ${66 - (v.height / maxH) * 66} L15 ${70 - (v.height / maxH) * 66}Z`} fill="#e3a445" /></svg>
                <div className="min-w-0 flex-1"><div className="font-semibold">{v.name}</div><div className="text-xs text-muted">{v.operator} · {v.era}</div><div className="mt-0.5 flex flex-wrap gap-1"><Tag>{v.status}</Tag>{v.crewed ? <Tag>crewed</Tag> : null}{v.recovery ? <Tag tone="ok">reusable</Tag> : null}</div></div>
              </button>
              {on ? (
                <div className="mt-2 space-y-2">
                  <p className="text-sm">{v.blurb}</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <Stat label="Height" value={v.height.toFixed(0)} unit="m" /><Stat label="Liftoff mass" value={(liftoffMass(v) / 1000).toFixed(0)} unit="t" /><Stat label="Liftoff thrust" value={(liftoffThrust(v) / 1e6).toFixed(1)} unit="MN" />
                    <Stat label="Stages" value={String(v.stages.length)} /><Stat label="To LEO" value={v.leoPayloadNote} /><Stat label="Default orbit" value={`${v.targetAltKm}`} unit="km" />
                  </div>
                  <ul className="space-y-0.5 text-xs text-muted">{v.stages.map((s) => <li key={s.name}><span className="text-fg">{s.name}:</span> {s.engines}, {s.propellant}, Isp {s.ispSL}/{s.ispVac} s</li>)}</ul>
                  <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted">{v.facts.map((f) => <li key={f}>{f}</li>)}</ul>
                  <Btn small tone="primary" onClick={() => onFly(v.id)}>Fly this rocket</Btn>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
      <Card title="Return capsules">
        <ul className="space-y-2">{CAPSULES.map((c) => <li key={c.id} className="text-sm"><span className="font-semibold">{c.name}</span> <span className="text-xs text-muted">({c.operator})</span><div className="text-xs text-muted">{c.note}</div><div className="text-[11px] text-muted">Shield: {c.shield}. Escape: {c.les.name}.</div></li>)}</ul>
      </Card>
    </div>
  );
}

export function FailuresView({ onTrigger, focusId }: { onTrigger: (id: string) => void; focusId: string | null }) {
  const [open, setOpen] = useState<string | null>(focusId);
  const groups: { k: string; t: string }[] = [{ k: "abort", t: "Abort modes you can trigger" }, { k: "scrub", t: "Scrubs" }, { k: "history", t: "History: what happened and what changed" }];
  return (
    <div className="space-y-3">
      <Card title="Safety, aborts and history"><p className="text-sm text-muted">Spaceflight rules are written in hard experience. Trigger an abort in the simulator, or read the history cards.</p></Card>
      {groups.map((g) => (
        <Card key={g.k} title={g.t}>
          <ul className="space-y-2">
            {FAILURES.filter((f) => f.kind === g.k).map((f) => {
              const on = open === f.id;
              return (
                <li key={f.id} className={cx("rounded-lg border p-2", on ? "border-primary/50" : "border-border")}>
                  <button type="button" className="min-h-11 w-full text-left" aria-expanded={on} onClick={() => setOpen(on ? null : f.id)}>
                    <div className="flex items-center justify-between gap-2"><span className="font-semibold">{f.title}</span>{f.when ? <span className="text-xs text-muted">{f.when}</span> : null}</div>
                    <p className="text-xs text-muted">{f.summary}</p>
                  </button>
                  {on ? (
                    <div className="mt-2 space-y-2 text-sm">
                      <p>{f.what}</p>
                      <p className="rounded-lg bg-surface-2 p-2 text-xs"><span className="font-semibold text-primary">Lesson: </span>{f.lesson}</p>
                      {f.facts?.length ? <ul className="list-disc space-y-0.5 pl-4 text-xs text-muted">{f.facts.map((x) => <li key={x}>{x}</li>)}</ul> : null}
                      {f.triggerable ? <Btn small tone="danger" onClick={() => onTrigger(f.id)}>Trigger in the simulator</Btn> : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
      <Approx>History cards are summaries of public accident-investigation findings; consult the official reports for detail.</Approx>
    </div>
  );
}

export function MissionsView({ stars, onStart }: { stars: Record<string, number>; onStart: (id: string) => void }) {
  return (
    <div className="space-y-3">
      <Card title="Missions"><p className="text-sm text-muted">Six launch challenges. Stars are saved in this browser.</p></Card>
      {MISSIONS.map((m) => (
        <Card key={m.id} title={m.title} right={<span className="text-primary" aria-label={`${stars[m.id] ?? 0} of 3 stars`}>{"★".repeat(stars[m.id] ?? 0)}{"☆".repeat(3 - (stars[m.id] ?? 0))}</span>}>
          <p className="text-sm">{m.brief}</p>
          <ul className="mt-1 list-disc pl-4 text-xs text-muted">{m.stars.map((x) => <li key={x}>{x}</li>)}</ul>
          <details className="mt-1 text-xs"><summary className="min-h-11 cursor-pointer py-3 text-primary">Hint</summary><p className="mt-1 text-muted">{m.hint}</p></details>
          <Btn small tone="primary" className="mt-2" onClick={() => onStart(m.id)}>{m.workshop ? "Open the workshop" : "Start mission"}</Btn>
        </Card>
      ))}
    </div>
  );
}
