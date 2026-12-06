import { useCallback, useState } from "react";
import { createSession, startFinalCount, type Session } from "@/modules/launch/session";
import { MISSIONS, missionById } from "@/modules/launch/missions";
import { VEHICLES, vehicleById } from "@/modules/launch/vehicles";
import { Btn, cx, useMissionStars } from "./ui";
import { defaultSetup, specOf } from "./setup";
import { FlyView } from "./fly-view";
import { audioInit } from "./audio";

/**
 * The simple way in: pick a starship, pick a mission, press Launch and watch. The countdown is the last 10 seconds
 * (the real one is days long; the full simulator is still available under "Advanced").
 */
const PLAYABLE = MISSIONS.filter((m) => !m.workshop);
const noop = () => {};

export function SimpleLaunch({ onExit, onAdvanced }: { onExit: () => void; onAdvanced: () => void }) {
  const [vehicleId, setVehicleId] = useState("launch:falcon-9");
  const [missionId, setMissionId] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [stars, setStars] = useMissionStars();

  const pickMission = (id: string | null) => {
    setMissionId(id);
    const v = id ? missionById[id]?.vehicle : undefined;
    if (v) setVehicleId(v);
  };

  const launch = useCallback(() => {
    window.__apsisOrbitHandoff = undefined;
    audioInit();
    const setup = defaultSetup(vehicleId, missionId);
    const spec = specOf(setup);
    const s = createSession(spec, { payload: setup.payload, latDeg: setup.latDeg, azDeg: setup.azDeg, targetAltKm: setup.targetAltKm, landing: spec.recovery ? setup.landing : "expendable", program: setup.program, bucket: setup.bucket, failure: setup.failure }, setup.missionId, setup.planeOffsetMin);
    startFinalCount(s);
    s.clock = -10; // ten-second count instead of two days
    s.auto = true;
    setSession(s);
  }, [vehicleId, missionId]);

  const lockedVehicle = missionId ? missionById[missionId]?.vehicle : undefined;
  const mission = missionId ? missionById[missionId] : null;
  const card = "shrink-0 rounded-xl border px-3 py-2 text-left text-sm min-h-14";

  return (
    <div className="flex h-full flex-col bg-bg text-fg">
      <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <Btn small onClick={onExit} title="Back to the zoom">← Exit</Btn>
        <h1 className="min-w-0 flex-1 truncate font-display text-base font-semibold">Starships</h1>
        <Btn small onClick={() => { window.__apsisOrbitHandoff = undefined; onAdvanced(); }} title="Full simulator: countdown steps, workshop, sites, graphs">Advanced</Btn>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="mx-auto max-w-4xl space-y-4">
          {session ? (
            <FlyView simple key={session.flight.spec.id + session.flight.opt.payload} session={session} onReset={() => { window.__apsisOrbitHandoff = undefined; setSession(null); }} queued={null} clearQueued={noop} onMissionDone={(id, n) => setStars({ ...stars, [id]: Math.max(stars[id] ?? 0, n) })} openFailure={noop} />
          ) : (
            <>
              <section aria-label="Choose a starship">
                <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">1 · Starship</h2>
                <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
                  {VEHICLES.map((v) => (
                    <button key={v.id} type="button" disabled={!!lockedVehicle && lockedVehicle !== v.id} aria-pressed={vehicleId === v.id} onClick={() => setVehicleId(v.id)} className={cx(card, "w-44", vehicleId === v.id ? "border-primary bg-primary/15" : "border-border bg-surface-2", !!lockedVehicle && lockedVehicle !== v.id && "opacity-40")}>
                      <span className="block font-semibold">🚀 {v.name}</span>
                      <span className="block text-xs text-muted">{v.operator} · {v.era.split(" ")[0]}{v.crewed ? " · crewed" : ""}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section aria-label="Choose a mission">
                <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">2 · Mission</h2>
                <div className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={missionId === null} onClick={() => pickMission(null)} className={cx(card, missionId === null ? "border-primary bg-primary/15" : "border-border bg-surface-2")}>Just fly to orbit</button>
                  {PLAYABLE.map((m) => (
                    <button key={m.id} type="button" aria-pressed={missionId === m.id} onClick={() => pickMission(m.id)} className={cx(card, missionId === m.id ? "border-primary bg-primary/15" : "border-border bg-surface-2")}>
                      {m.title}{stars[m.id] ? <span className="ms-2 text-primary">{"★".repeat(stars[m.id]!)}</span> : null}
                    </button>
                  ))}
                </div>
                {mission ? <p className="mt-2 text-sm text-muted">{mission.brief}</p> : <p className="mt-2 text-sm text-muted">{vehicleById[vehicleId]?.name}: press Launch and watch it fly to orbit.</p>}
              </section>
              <Btn tone="primary" onClick={launch} className="min-h-12 w-full text-base sm:w-auto sm:px-10">Launch · T-10 s</Btn>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
