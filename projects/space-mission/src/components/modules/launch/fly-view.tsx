import { useEffect, useMemo, useRef, useState } from "react";
import * as S from "@/modules/launch/session";
import { STEPS, STEP_BY_ID } from "@/modules/launch/timeline";
import { capsuleById } from "@/modules/launch/returnsim";
import { evaluateMission, missionById } from "@/modules/launch/missions";
import { FAILURES } from "@/modules/launch/failures";
import { Btn, Card, Stat, Tag, useReducedMotion, useTick, cx } from "./ui";
import { VIEWS, drawPad, drawTrack, drawOnboard, drawCutaway, drawBooster, drawControl, drawReturn, type ViewId } from "./views";
import { Graphs } from "./graphs";
import { ExplainCard } from "./explain";
import * as A from "./audio";

const WARPS = [1, 2, 5, 10];

export function FlyView({ session: s, onReset, queued, clearQueued, onMissionDone, openFailure, simple = false }: {
  simple?: boolean;
  session: S.Session; onReset: () => void; queued: string | null; clearQueued: () => void; onMissionDone: (id: string, stars: number) => void; openFailure: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [view, setView] = useState<ViewId>("track");
  const [explain, setExplain] = useState<string | null>(null);
  const [muted, setMuted] = useState(A.audioMuted);
  const [showAll, setShowAll] = useState(false);
  const [msg, setMsg] = useState("");
  const viewRef = useRef<ViewId>(view);
  viewRef.current = view;
  const queuedRef = useRef<string | null>(queued);
  queuedRef.current = queued;
  const doneRef = useRef(false);
  useTick(8);

  useEffect(() => {
    A.audioMute(muted);
  }, [muted]);

  // main loop: advance simulation, draw, audio cues
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    let W = 0, H = 0, dpr = 1;
    const fit = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = c.clientWidth; H = c.clientHeight; c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(c);
    let raf = 0, last = performance.now(), visible = !document.hidden;
    let lastCue = 99, lastBanner = "", rumbling = false;
    const onVis = () => { visible = !document.hidden; last = performance.now(); if (!visible) { rumbling = false; A.audioStop(); } };
    document.addEventListener("visibilitychange", onVis);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!visible) return;
      // queued failure triggers fire when valid
      const q = queuedRef.current;
      if (q && S.fireWhenReady(s, q, (m) => setMsg(m))) clearQueued();
      S.advance(s, dt);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = now / 1000;
      const returning = (s.mode === "capsule" || s.mode === "glide" || (s.mode === "ended" && !!s.capsule)) && viewRef.current !== "control";
      if (returning) drawReturn(ctx, W, H, s, t, reduced);
      else switch (viewRef.current) {
        case "pad": drawPad(ctx, W, H, s, t, reduced); break;
        case "track": drawTrack(ctx, W, H, s, t, reduced); break;
        case "onboard": drawOnboard(ctx, W, H, s, t, reduced); break;
        case "cutaway": drawCutaway(ctx, W, H, s, t); break;
        case "booster": drawBooster(ctx, W, H, s, t, reduced); break;
        case "control": drawControl(ctx, W, H, s, t); break;
      }
      // audio
      const tt = s.mode === "prelaunch" ? s.clock : s.flight.t;
      if (!s.paused && s.mode !== "ended") {
        if (tt < 0 && tt > -11 && s.msIdx === S.MILESTONES.length - 1 && !s.holdAtMilestone) {
          const cc = Math.ceil(-tt);
          if (cc !== lastCue) { lastCue = cc; A.countdownCue(cc); }
        } else if (tt >= 0 && lastCue !== 0 && lastCue < 99) { lastCue = 0; A.countdownCue(0); lastCue = -1; }
        if (s.mode === "ascent" && s.flight.ign > 0.05 && s.flight.thrust > 0) {
          rumbling = true; A.rumbleStart();
          A.rumbleLevel(Math.min(0.9, 0.25 + (s.flight.throttle || 0.5) * 0.6) * Math.max(0.15, 1 - s.flight.alt / 80000));
        } else if (rumbling) { rumbling = false; A.rumbleStop(); }
      } else if (rumbling) { rumbling = false; A.rumbleStop(); }
      if (s.banner !== lastBanner && s.bannerT > 3) {
        lastBanner = s.banner;
        if (/CAUTION|lost|Failure|No escape/i.test(s.banner)) A.alarm(); else A.chime();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); A.audioStop(); };
  }, [s, reduced, clearQueued]);

  // mission completion
  const mission = s.missionId ? missionById[s.missionId] : null;
  const f = s.flight;
  const missionMoment = !!mission && (
    (s.missionId === "launch:mission-land-booster" ? (!!s.booster?.result || (!!f.result && !s.booster)) :
      s.missionId === "launch:mission-abort" ? s.mode === "ended" :
        !!f.result));
  const mres = mission && missionMoment ? evaluateMission(s.missionId!, S.missionContext(s)) : null;
  useEffect(() => {
    if (mres && !doneRef.current) { doneRef.current = true; onMissionDone(s.missionId!, mres.stars); }
  }, [mres, onMissionDone, s.missionId]);

  const step = STEP_BY_ID[s.current];
  const tt = s.mode === "prelaunch" ? s.clock : f.t;
  const crewed = S.canAbort(s);
  const abortable = crewed && (s.mode === "prelaunch" ? s.msIdx === S.MILESTONES.length - 1 : s.mode === "ascent" && !f.result?.ok && f.phase !== "crashed" && f.phase !== "orbit");
  const relevant = useMemo(() => STEPS.filter((x) => showAll || x.group === "prep" || x.group === "countdown" || x.group === "ascent" || x.group === "orbit" || (x.group === "booster" && !!s.spec.recovery) || (x.group === "capsule" && !!s.spec.capsule) || (x.group === "shuttle" && !!s.spec.shuttleGlide)), [showAll, s.spec]);
  const phaseLabel = s.mode === "prelaunch" ? "Countdown" : s.mode === "ascent" ? ({ pad: "On the pad", ascent: "Ascent", coast: "Coast", circ: "Circularisation", orbit: "In orbit", failed: "Failed", crashed: "Crashed" } as Record<string, string>)[f.phase] : s.mode === "capsule" ? `Capsule: ${s.capsule?.phase}` : s.mode === "glide" ? "Glide" : "Ended";
  const inFinal = s.mode === "prelaunch" && s.msIdx === S.MILESTONES.length - 1;
  const atMs = s.mode === "prelaunch" && s.holdAtMilestone;
  const lastMs = s.msIdx === S.MILESTONES.length - 1;

  return (
    <div className="space-y-3">
      <div className="top-0 z-20 -mx-3 -mt-3 space-y-1.5 bg-bg/95 px-3 pb-2 pt-3 backdrop-blur sm:sticky">
      <div className="relative overflow-hidden rounded-xl border border-border bg-black">
        <canvas ref={canvasRef} className={simple ? "block h-[58vh] min-h-[260px] w-full" : "block h-[230px] w-full sm:h-[360px]"} role="img" aria-label={`${VIEWS.find((v) => v.id === view)?.label} view of the launch`} />
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-black/55 px-2 py-1">
          <div className="font-mono text-lg tabular-nums text-primary" aria-live="off">{S.fmtClock(tt)}</div>
          <div className="text-[10px] uppercase tracking-wide text-muted">{phaseLabel}{s.warpNote ? ` · ${s.warpNote}` : ""}</div>
        </div>
        {s.bannerT > 0 && s.banner ? <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-full border border-primary/60 bg-black/70 px-3 py-1 text-xs font-semibold text-primary" role="status">{s.banner}</div> : null}
        {s.alertT != null && s.mode === "ascent" && !f.result ? <div className="pointer-events-none absolute right-2 top-2 rounded-lg bg-red-600/85 px-2 py-1 text-xs font-bold text-white">CAUTION: thrust loss</div> : null}
        {abortable ? <button type="button" onClick={() => { const ok = S.abort(s); if (!ok) setMsg("Abort not available right now."); }} className="absolute bottom-2 right-2 min-h-11 rounded-lg border border-red-300 bg-red-600 px-4 text-sm font-bold text-white shadow-lg">ABORT</button> : null}
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <Btn small tone={s.paused ? "primary" : undefined} onClick={() => { A.audioInit(); s.paused = !s.paused; }}>{s.paused ? "▶ Resume" : "⏸ Pause"}</Btn>
        {simple ? null : <>
        <span className="text-[10px] text-muted">warp</span>
        {WARPS.map((w) => <Btn key={w} small active={s.warp === w && s.slow === 1} onClick={() => { S.setWarp(s, w); S.setSlow(s, 1); }}>{w}x</Btn>)}
        <span className="text-[10px] text-muted">slow-mo</span>
        {[0.5, 0.25].map((w) => <Btn key={w} small active={s.slow === w} onClick={() => { S.setSlow(s, w); S.setWarp(s, 1); }}>{w}x</Btn>)}</>}
        <Btn small active={muted} onClick={() => { A.audioInit(); setMuted(!muted); }}>{muted ? "🔇 Muted" : "🔊 Sound"}</Btn>
        <Btn small onClick={onReset}>New launch</Btn>
      </div>
      {simple ? null : <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Camera view">
        {VIEWS.map((v) => <Btn key={v.id} small active={view === v.id} onClick={() => setView(v.id)} className="shrink-0">{v.label}</Btn>)}
      </div>}
      </div>

      {s.mode === "prelaunch" && !simple ? (
        <Card title="Countdown">
          <div className="flex flex-wrap items-center gap-2">
            {!inFinal || atMs ? <Btn tone="primary" onClick={() => { A.audioInit(); if (atMs && lastMs) S.startFinalCount(s); else S.nextMilestone(s); }}>{atMs && lastMs ? "Start terminal count" : "Next step ▶"}</Btn> : null}
            <Btn small active={s.auto} onClick={() => { A.audioInit(); s.auto = !s.auto; }}>Auto-play steps</Btn>
            <Btn small onClick={() => { S.scrub(s); }}>Scrub (weather)</Btn>
            {inFinal && !atMs ? <span className="text-xs text-muted">Terminal count running: pause any time. Sound cues from T-10 s.</span> : null}
          </div>
          {s.current === "launch:step-go-no-go-poll" ? (
            <ul className="mt-2 grid grid-cols-2 gap-1 text-xs sm:grid-cols-4" aria-label="Go/No-Go poll">
              {S.POLL_STATIONS.map((n, i) => <li key={n} className={cx("rounded-md border px-2 py-1", i < s.pollN ? "border-emerald-500/60 text-emerald-300" : "border-border text-muted")}>{i < s.pollN ? "GO" : "..."} · {n}</li>)}
            </ul>
          ) : null}
        </Card>
      ) : null}

      {step && !simple ? (
        <Card className="border-primary/30">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><div className="text-[10px] uppercase tracking-wide text-muted">{step.clock}</div><div className="font-semibold">{step.title}</div><p className="text-sm text-muted">{step.summary}</p></div>
            <Btn small tone="primary" onClick={() => setExplain(explain === s.current ? null : s.current)} className="shrink-0">Explain</Btn>
          </div>
        </Card>
      ) : null}
      {explain ? <ExplainCard stepId={explain} s={s} onClose={() => setExplain(null)} /> : null}
      {msg ? <p className="rounded-lg border border-border bg-surface-2 p-2 text-xs" role="status">{msg}</p> : null}

      {s.mode === "ascent" && f.result ? (
        <Card className={f.result.ok ? "border-emerald-500/50" : "border-red-500/50"} title={f.result.ok ? "Orbit reached" : "Flight ended"}>
          <p className="text-sm">{f.result.reason}</p>
          {f.result.ok ? <p className="text-xs text-muted">Inclination {(180 / Math.PI * Math.acos(Math.cos(f.opt.latDeg * Math.PI / 180) * Math.sin(f.opt.azDeg * Math.PI / 180))).toFixed(1)}°, eccentricity {f.orbit.e.toFixed(4)}, period {(f.orbit.period / 60).toFixed(1)} min.</p> : <p className="text-xs text-muted">Check the graphs: altitude, speed and q show where it went wrong. Try the pitch programme, payload or a different vehicle.</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {S.canReturn(s) ? <Btn tone="primary" onClick={() => { if (S.startReturn(s)) window.__apsisOrbitHandoff = undefined; }}>{s.spec.shuttleGlide ? "Return: Shuttle deorbit and glide" : `Return: ${capsuleById[s.spec.capsule!]?.name ?? "capsule"} re-entry`}</Btn> : null}
            <Btn onClick={onReset}>New launch</Btn>
          </div>
        </Card>
      ) : null}
      {s.mode === "ended" && s.ended ? (
        <Card className={s.ended.ok ? "border-emerald-500/50" : "border-red-500/50"} title={s.ended.title}>
          <p className="text-sm">{s.ended.detail}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {s.ended.cardId && !simple ? <Btn small onClick={() => openFailure(s.ended!.cardId!)}>Read: {FAILURES.find((x) => x.id === s.ended!.cardId)?.title ?? "details"}</Btn> : null}
            <Btn tone="primary" onClick={onReset}>New launch</Btn>
          </div>
        </Card>
      ) : null}
      {mres ? (
        <Card className="border-primary/50" title={`Mission: ${mission!.title}`}>
          <p className="text-sm font-semibold">{mres.done ? "Mission complete" : "Mission not complete"} · {"★".repeat(mres.stars)}{"☆".repeat(3 - mres.stars)}</p>
          <ul className="mt-1 text-xs">{mission!.stars.map((x, i) => <li key={x} className={mres.checks[i] ? "text-emerald-300" : "text-muted"}>{mres.checks[i] ? "✓" : "○"} {x}</li>)}</ul>
        </Card>
      ) : null}

      {simple ? null : <>
      <Telemetry s={s} />
      <Card title="Telemetry graphs"><Graphs s={s} cols={2} /></Card>

      <Card title="Procedure timeline" right={<Btn small active={showAll} onClick={() => setShowAll(!showAll)}>All steps</Btn>}>
        <ol className="space-y-1">
          {relevant.map((x) => {
            const seen = s.seen.has(x.id), cur = s.current === x.id;
            return (
              <li key={x.id}>
                <button type="button" onClick={() => setExplain(x.id)} className={cx("flex min-h-11 w-full items-center gap-2 rounded-lg border px-2 text-left text-sm", cur ? "border-primary bg-primary/10" : seen ? "border-emerald-500/30" : "border-border")}>
                  <span className={cx("w-4 text-center", seen ? "text-emerald-300" : "text-muted")}>{seen ? "✓" : "○"}</span>
                  <span className="min-w-0 flex-1 truncate">{x.title}</span>
                  <span className="shrink-0 text-[10px] text-muted">{x.clock}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card title="Event log">
        <ul className="max-h-40 space-y-0.5 overflow-y-auto font-mono text-xs text-muted">
          {s.log.slice(-40).reverse().map((l, i) => <li key={i}><span className="text-primary">{S.fmtClock(l.t)}</span> {l.label}</li>)}
        </ul>
      </Card>
      <div className="flex flex-wrap gap-1.5 text-xs">{s.spec.crewed ? <Tag>crewed</Tag> : null}{s.spec.recovery ? <Tag>reusable booster</Tag> : null}<Tag>sim step 0.1 s, RK4</Tag></div>
      </>}
    </div>
  );
}

function Telemetry({ s }: { s: S.Session }) {
  const f = s.flight;
  const c = s.mode === "capsule" || s.mode === "ended" ? s.capsule : null;
  const g = s.glide;
  const pre = s.mode === "prelaunch";
  if (c && (s.mode === "capsule" || s.capsule)) {
    return (
      <Card title="Capsule telemetry">
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <Stat label="Altitude" value={(c.alt / 1000).toFixed(1)} unit="km" /><Stat label="Speed" value={c.speed.toFixed(0)} unit="m/s" /><Stat label="Mach" value={c.mach.toFixed(1)} />
          <Stat label="G-load" value={c.gLoad.toFixed(1)} unit="g" warn={c.gLoad > 8} /><Stat label="Heat flux" value={(c.heatFlux / 1e6).toFixed(2)} unit="MW/m²" /><Stat label="Dyn. pressure" value={(c.q / 1000).toFixed(1)} unit="kPa" />
          <Stat label="Peak g" value={c.peakG.toFixed(1)} unit="g" /><Stat label="Chutes" value={c.mainOn ? "main" : c.drogueOn ? "drogue" : "none"} /><Stat label="Blackout" value={c.blackout ? "YES" : "no"} warn={c.blackout} />
        </div>
      </Card>
    );
  }
  if (g && s.mode !== "ascent") {
    return (
      <Card title="Orbiter glide telemetry">
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <Stat label="Altitude" value={(g.alt / 1000).toFixed(1)} unit="km" /><Stat label="Speed" value={g.speed.toFixed(0)} unit="m/s" /><Stat label="Mach" value={g.mach.toFixed(1)} />
          <Stat label="Angle of attack" value={g.aoa.toFixed(0)} unit="°" /><Stat label="Bank" value={g.bank.toFixed(0)} unit="°" /><Stat label="L/D" value={g.ld.toFixed(1)} /><Stat label="Phase" value={g.phase} /><Stat label="Blackout" value={g.blackout ? "YES" : "no"} warn={g.blackout} />
        </div>
      </Card>
    );
  }
  const b = s.booster;
  return (
    <Card title="Live telemetry">
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
        <Stat label="Altitude" value={pre ? "0.0" : (f.alt / 1000).toFixed(1)} unit="km" />
        <Stat label="Speed (surface)" value={pre ? "0" : f.speed.toFixed(0)} unit="m/s" />
        <Stat label="Inertial speed" value={(f.speedInertial / 1000).toFixed(2)} unit="km/s" />
        <Stat label="Vertical speed" value={f.vr.toFixed(0)} unit="m/s" />
        <Stat label="Acceleration" value={f.gForce.toFixed(2)} unit="g" warn={f.gForce > 5} />
        <Stat label="Dyn. pressure" value={(f.q / 1000).toFixed(1)} unit="kPa" warn={f.q > f.spec.qLimit * 0.9} />
        <Stat label="Mach" value={f.mach.toFixed(2)} />
        <Stat label="Thrust" value={(f.thrust / 1e6).toFixed(2)} unit="MN" />
        <Stat label="Mass" value={(f.mass / 1000).toFixed(0)} unit="t" />
        <Stat label="Stage" value={`${f.stage + 1} / ${f.spec.stages.length}`} />
        <Stat label="Propellant" value={(f.propFrac * 100).toFixed(0)} unit="%" />
        <Stat label="Throttle" value={(f.throttle * 100).toFixed(0)} unit="%" />
        <Stat label="Apogee" value={Number.isFinite(f.orbit.apogeeKm) ? f.orbit.apogeeKm.toFixed(0) : "esc"} unit="km" />
        <Stat label="Perigee" value={f.orbit.perigeeKm.toFixed(0)} unit="km" warn={f.orbit.perigeeKm < 0 && f.t > 300} />
        <Stat label="Max-Q so far" value={(f.qMax / 1000).toFixed(1)} unit="kPa" />
        <Stat label="Gravity loss" value={(f.dvGravity / 1000).toFixed(2)} unit="km/s" />
        <Stat label="Drag loss" value={(f.dvDrag / 1000).toFixed(2)} unit="km/s" />
        <Stat label="Booster" value={b ? b.phase : "n/a"} />
      </div>
    </Card>
  );
}
