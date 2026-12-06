import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createSession, type Session } from "@/modules/launch/session";
import { missionById } from "@/modules/launch/missions";
import { designToSpec, evaluateDesign, type RocketDesign, type Verdict } from "@/modules/launch/workshop";
import { defaultProgram } from "@/modules/launch/sim";
import { vehicleById } from "@/modules/launch/vehicles";
import { siteById } from "@/modules/launch/sites";
import { Btn, cx, useMissionStars } from "./ui";
import { SetupPanel, defaultSetup, specOf, type Setup } from "./setup";
import { FlyView } from "./fly-view";
import { WorkshopView } from "./workshop-view";
import { SitesView } from "./sites-view";
import { VehiclesView, FailuresView, MissionsView } from "./library-view";
import { audioInit } from "./audio";
import { SimpleLaunch } from "./simple-launch";

type Tab = "fly" | "vehicles" | "workshop" | "sites" | "missions" | "safety";
const TABS: { id: Tab; label: string }[] = [
  { id: "fly", label: "Launch" }, { id: "vehicles", label: "Vehicles" }, { id: "workshop", label: "Workshop" },
  { id: "sites", label: "Sites" }, { id: "missions", label: "Missions" }, { id: "safety", label: "Safety" },
];

export function LaunchScene({ onExit }: { onExit: () => void }) {
  const [advanced, setAdvanced] = useState(false);
  const [tab, setTab] = useState<Tab>("fly");
  const [setup, setSetup] = useState<Setup>(() => defaultSetup("launch:falcon-9"));
  const [session, setSession] = useState<Session | null>(null);
  const [queued, setQueued] = useState<string | null>(null);
  const [focusFail, setFocusFail] = useState<string | null>(null);
  const [stars, setStars] = useMissionStars();
  const mainRef = useRef<HTMLElement | null>(null);
  // A new section or flight starts at its own title and controls, not the previous panel's scroll position.
  useLayoutEffect(() => { mainRef.current?.scrollTo(0, 0); }, [advanced, tab, session]);

  const start = useCallback(() => {
    window.__apsisOrbitHandoff = undefined;
    audioInit();
    const spec = specOf(setup);
    const failure = setup.failure === undefined ? undefined : setup.failure;
    setSession(createSession(spec, { payload: setup.payload, latDeg: setup.latDeg, azDeg: setup.azDeg, targetAltKm: setup.targetAltKm, landing: spec.recovery ? setup.landing : "expendable", program: setup.program, bucket: setup.bucket, failure }, setup.missionId, setup.planeOffsetMin));
  }, [setup]);

  const reset = () => { window.__apsisOrbitHandoff = undefined; setSession(null); setQueued(null); };
  const goFly = (s: Setup) => { setSetup(s); reset(); setTab("fly"); };
  const clearQueued = useCallback(() => setQueued(null), []);
  const onMissionDone = useCallback((id: string, n: number) => { setStars({ ...stars, [id]: Math.max(stars[id] ?? 0, n) }); }, [stars, setStars]);

  const trigger = (id: string) => {
    if (id === "launch:fail-weather-scrub" || id === "launch:fail-pad-abort" || id === "launch:fail-les" || id === "launch:fail-rtls-tal" || id === "launch:fail-engine-out") {
      let s = session;
      if (!s || s.mode === "ended") {
        // pick a vehicle that suits the abort
        const vid = id === "launch:fail-rtls-tal" ? "launch:shuttle" : id === "launch:fail-les" || id === "launch:fail-pad-abort" ? "launch:soyuz" : setup.vehicleId;
        const st = vid === setup.vehicleId ? setup : defaultSetup(vid);
        setSetup(st);
        const spec = specOf(st);
        s = createSession(spec, { payload: st.payload, latDeg: st.latDeg, azDeg: st.azDeg, targetAltKm: st.targetAltKm, landing: spec.recovery ? st.landing : "expendable", program: st.program, bucket: st.bucket }, null, 0);
        s.auto = true; // run the countdown so the failure can fire
        setSession(s);
      }
      setQueued(id);
      setTab("fly");
    }
  };

  const startMission = (id: string) => {
    const m = missionById[id];
    if (m.workshop) { setSetup({ ...defaultSetup("launch:falcon-9"), missionId: id }); reset(); setTab("workshop"); return; }
    goFly(defaultSetup(m.vehicle ?? "launch:falcon-9", id));
  };

  const flyDesign = (d: RocketDesign, v: Verdict | null) => {
    const spec = designToSpec(d);
    const verdict = v ?? evaluateDesign(d);
    const base = defaultSetup("launch:falcon-9");
    goFly({ ...base, vehicleId: spec.id, custom: spec, payload: d.payloadKg, siteId: d.siteId, latDeg: d.latDeg, azDeg: d.azDeg, targetAltKm: d.targetAltKm, landing: "expendable", program: verdict.program ?? defaultProgram(spec), bucket: d.bucket, missionId: setup.missionId === "launch:mission-design-leo" ? setup.missionId : null });
  };

  if (!advanced) return <SimpleLaunch onExit={onExit} onAdvanced={() => setAdvanced(true)} />;

  return (
    <div className="flex h-full flex-col bg-bg text-fg">
      <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <Btn small onClick={onExit} title="Leave the launch simulator">← Exit</Btn>
        <h1 className="min-w-0 flex-1 truncate font-display text-base font-semibold">Rocket Launch Simulator</h1>
        {setup.missionId ? <span className="hidden text-xs text-primary sm:inline">{missionById[setup.missionId]?.title}</span> : null}
      </header>
      <nav className="flex gap-1.5 overflow-x-auto border-b border-border bg-surface px-2 py-1.5" role="tablist" aria-label="Launch simulator sections">
        {TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { if (t.id !== "fly") window.__apsisOrbitHandoff = undefined; setTab(t.id); }} className={cx("min-h-11 shrink-0 rounded-lg border px-3 text-sm", tab === t.id ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2")}>{t.label}</button>)}
      </nav>
      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto p-3" role="tabpanel">
        <div className="mx-auto max-w-5xl">
          {tab === "fly" ? (
            session ? <FlyView key={session.flight.spec.id + session.flight.opt.payload} session={session} onReset={reset} queued={queued} clearQueued={clearQueued} onMissionDone={onMissionDone} openFailure={(id) => { window.__apsisOrbitHandoff = undefined; setFocusFail(id); setTab("safety"); }} />
              : <SetupPanel setup={setup} setSetup={setSetup} onStart={start} />
          ) : null}
          {tab === "vehicles" ? <VehiclesView onFly={(id) => goFly(defaultSetup(id))} /> : null}
          {tab === "workshop" ? <WorkshopView onFly={flyDesign} /> : null}
          {tab === "sites" ? <SitesView onUseSite={(id) => { const s = siteById[id]; const v = vehicleById[setup.vehicleId]; const r = s.azimuthRangeDeg; goFly({ ...setup, siteId: id, latDeg: s.lat, azDeg: r ? Math.min(r[1], Math.max(r[0], v?.azDeg ?? 90)) : setup.azDeg }); }} /> : null}
          {tab === "missions" ? <MissionsView stars={stars} onStart={startMission} /> : null}
          {tab === "safety" ? <FailuresView onTrigger={trigger} focusId={focusFail} /> : null}
        </div>
      </main>
    </div>
  );
}
