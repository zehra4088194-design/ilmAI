import { useEffect, useMemo, useRef, useState } from "react";
import { DEG, OMEGA_EARTH, R_EARTH, TAU } from "@/modules/orbit/constants";
import { gmst, julianDate, sunDirection } from "@/modules/orbit/astro";
import { CAPSULE, createReentryFromDeorbit, createReentryFromState, deployChute, reentryDt, stepReentry, simulateReentry, type ReentryState } from "@/modules/orbit/reentry";
import { drawEarth, makeView } from "./earth-draw";
import { prefersReducedMotion, useCanvasLoop } from "./use-canvas-loop";
import { Btn, Panel, Stat } from "./ui";

const TOPVIEW = makeView(-Math.PI / 2, Math.PI / 2);
type Trail = number[];

export default function ReentryView({ init }: { init: { x: number; y: number; vx: number; vy: number } | null }) {
  const reduced = useRef(prefersReducedMotion()).current;
  const [dv, setDv] = useState(130);
  const [lift, setLift] = useState<-1 | 0 | 1>(0);
  const [started, setStarted] = useState(!!init);
  const [msg, setMsg] = useState("");
  const [hud, setHud] = useState({ alt: 0, v: 0, g: 0, flux: 0, shield: 1, phase: "orbit", blackout: false, chute: "none", maxG: 0, message: "", t: 0 });
  const S = useRef<ReentryState>(init ? createReentryFromState(init.x, init.y, init.vx, init.vy) : createReentryFromDeorbit(400, 130));
  const trail = useRef<Trail>([]);
  const plasma = useRef(Array.from({ length: 90 }, () => ({ x: 0, y: 0, life: 0 })));
  const pIdx = useRef(0);
  const liftRef = useRef(lift);
  liftRef.current = lift;
  const startedRef = useRef(started);
  startedRef.current = started;
  const hudT = useRef(0);
  const splashT = useRef(0);
  const jd0 = useRef(julianDate(Date.now())).current;
  const sun = useRef(new Float64Array(3));
  sunDirection(jd0, sun.current);
  const g0 = gmst(jd0);

  const preview = useMemo(() => simulateReentry(400, dv, lift), [dv, lift]);

  const reset = () => {
    S.current = init ? createReentryFromState(init.x, init.y, init.vx, init.vy) : createReentryFromDeorbit(400, dv);
    S.current.lift = lift;
    trail.current = [];
    setStarted(false);
    setMsg("");
    splashT.current = 0;
    hudT.current = 0;
    for (const p of plasma.current) p.life = 0;
  };
  useEffect(() => {
    if (!started && !init) {
      S.current = createReentryFromDeorbit(400, dv);
      S.current.lift = lift;
    }
  }, [dv, lift, started, init]);

  const canvasRef = useCanvasLoop(({ ctx, w, h, dt, t: wall }) => {
    const s = S.current;
    s.lift = liftRef.current;
    const done = s.phase === "splashdown" || s.phase === "burnup" || s.phase === "crash" || s.phase === "skipped";
    if (startedRef.current && !done) {
      // run faster while high up
      const rate = s.alt > 250 ? 150 : s.alt > 135 ? 25 : s.chute === "main" ? 5 : s.alt > 25 ? 6 : 3;
      let rem = dt * rate;
      let n = 0;
      while (rem > 0 && n++ < 400) {
        const d = Math.min(reentryDt(s), rem);
        if (!stepReentry(s, d, true)) break;
        rem -= d;
      }
      {
        const tr = trail.current;
        const L = tr.length;
        if (L === 0 || Math.hypot(tr[L - 2] - s.x, tr[L - 1] - s.y) > 40) tr.push(s.x, s.y);
        if (tr.length > 2400) tr.splice(0, 2);
      }
    }
    if (done) splashT.current += dt;

    if (s.alt > 220 && s.phase !== "crash") {
      // ---------- orbital overview ----------
      ctx.fillStyle = "#04060a";
      ctx.fillRect(0, 0, w, h);
      const ppk = Math.min(w, h) / 2 / 11000;
      const cx = w / 2,
        cy = h * 0.46;
      drawEarth(ctx, cx, cy, R_EARTH * ppk, TOPVIEW, g0 + OMEGA_EARTH * s.t, sun.current, { land: true, atmosphere: true });
      ctx.strokeStyle = "rgba(255,140,60,0.8)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, (R_EARTH + 120) * ppk, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,160,90,0.9)";
      ctx.font = "10px system-ui";
      ctx.fillText("entry interface 120 km", cx + 8, cy - (R_EARTH + 120) * ppk - 6);
      ctx.strokeStyle = "rgba(107,220,255,0.7)";
      ctx.beginPath();
      const tr = trail.current;
      for (let i = 0; i < tr.length; i += 2) {
        const x = cx + tr[i] * ppk,
          y = cy - tr[i + 1] * ppk;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const sx = cx + s.x * ppk,
        sy = cy - s.y * ppk;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, TAU);
      ctx.fill();
      // predicted orbit preview before launch of the burn
      if (!startedRef.current) {
        ctx.fillStyle = "#e7e2d6";
        ctx.fillText("Choose the deorbit burn, then press Begin.", 12, h - 90);
      }
    } else {
      // ---------- side view of the entry ----------
      const alt = Math.max(0, s.alt);
      const viewKm = Math.max(0.35, 0.3 + alt * 1.15);
      const ppk = Math.min(w, h) / 2 / viewKm;
      const rr = Math.hypot(s.x, s.y);
      const ux = s.x / rr,
        uy = s.y / rr,
        tx = -uy,
        ty = ux;
      const cxs = w * 0.5,
        cys = h * 0.5;
      const toS = (x: number, y: number) => [cxs + ((x - s.x) * tx + (y - s.y) * ty) * ppk, cys - ((x - s.x) * ux + (y - s.y) * uy) * ppk] as const;
      const k = Math.min(1, alt / 100);
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, `rgb(${8 + (1 - k) * 60},${14 + (1 - k) * 110},${40 + (1 - k) * 170})`);
      gr.addColorStop(1, `rgb(${10 + (1 - k) * 130},${20 + (1 - k) * 160},${50 + (1 - k) * 190})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      const [ecx, ecy] = toS(0, 0);
      const Rpx = R_EARTH * ppk;
      ctx.fillStyle = "#14507a";
      ctx.beginPath();
      ctx.arc(ecx, ecy, Rpx, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.arc(ecx, ecy, Rpx + 120 * ppk, 0, TAU);
      ctx.stroke();
      // clouds band when low
      if (alt < 14 && alt > 0.1) {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        for (let i = 0; i < 6; i++) ctx.fillRect(((i * 197 + wall * 6) % (w + 200)) - 100, h * (0.15 + i * 0.07), 160, 14);
      }
      // trail (ground track hint is the streak behind)
      // capsule orientation: heat shield toward velocity
      const vxs = s.vx * tx + s.vy * ty,
        vys = s.vx * ux + s.vy * uy;
      const ang = Math.atan2(-vys, vxs); // screen angle of the velocity vector
      const fluxN = Math.min(1, s.heatFlux / 1.2e6);
      // plasma particles
      const pl = plasma.current;
      if (startedRef.current && s.heatFlux > 2e4 && !done && !reduced) {
        for (let i = 0; i < 2; i++) {
          const q = pl[pIdx.current++ % pl.length];
          q.x = (Math.random() - 0.5) * 8;
          q.y = (Math.random() - 0.5) * 8;
          q.life = 0.6 + Math.random() * 0.5;
        }
      }
      ctx.save();
      ctx.translate(cxs, cys);
      for (const q of pl) {
        if (q.life <= 0) continue;
        q.life -= dt;
        const a = q.life;
        const back = (1 - a) * 160 * (0.4 + fluxN);
        ctx.fillStyle = `rgba(255,${120 + 100 * a | 0},70,${a * 0.5 * (0.3 + fluxN)})`;
        ctx.beginPath();
        ctx.arc(q.x - Math.cos(ang) * back, q.y - Math.sin(ang) * back, 3 + (1 - a) * 8, 0, TAU);
        ctx.fill();
      }
      if (s.phase !== "burnup" && s.phase !== "crash" || splashT.current < 0.2) {
        ctx.rotate(ang);
        // glow ahead of heat shield
        if (fluxN > 0.01) {
          const R = 26 + fluxN * 60;
          const g = ctx.createRadialGradient(10, 0, 4, 10, 0, R);
          g.addColorStop(0, `rgba(255,250,220,${0.5 + 0.4 * fluxN})`);
          g.addColorStop(0.4, `rgba(255,150,60,${0.5 * fluxN + 0.1})`);
          g.addColorStop(1, "rgba(255,60,20,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(10, 0, R, 0, TAU);
          ctx.fill();
        }
        // capsule body: shield forward (+x)
        ctx.fillStyle = "#cfc8b8";
        ctx.beginPath();
        ctx.moveTo(-14, -10);
        ctx.lineTo(8, -16);
        ctx.lineTo(8, 16);
        ctx.lineTo(-14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgb(${60 + 190 * fluxN | 0},${40 + 60 * fluxN | 0},30)`;
        ctx.beginPath();
        ctx.ellipse(8, 0, 6, 16, 0, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
      }
      ctx.restore();
      // parachutes (drawn upward on screen, since they trail the capsule near vertical descent)
      if (s.chute === "drogue" || s.chute === "main") {
        const main = s.chute === "main";
        const f = Math.min(1, (s.t - s.chuteT) / (main ? 9 : 2.5));
        const wob = Math.sin(wall * 2) * 3;
        const cw = (main ? 60 : 16) * f;
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.beginPath();
        ctx.moveTo(cxs, cys - 8);
        ctx.lineTo(cxs - cw * 0.9 + wob, cys - 100 * (0.4 + f));
        ctx.moveTo(cxs, cys - 8);
        ctx.lineTo(cxs + cw * 0.9 + wob, cys - 100 * (0.4 + f));
        ctx.stroke();
        ctx.fillStyle = main ? "#ff7a3d" : "#ffffff";
        ctx.beginPath();
        ctx.ellipse(cxs + wob, cys - 100 * (0.4 + f), cw, 22 * f + 4, 0, Math.PI, 0);
        ctx.fill();
      }
      if (s.chute === "failed") {
        ctx.fillStyle = "#e36a4a";
        ctx.font = "bold 12px system-ui";
        ctx.fillText("chute failure", cxs + 20, cys - 20);
      }
      // splash
      if (s.phase === "splashdown" || (s.phase === "crash" && s.alt <= 0.01)) {
        const [gx, gy] = [cxs, cys + 14];
        for (let i = 0; i < 3; i++) {
          const k2 = (splashT.current * 0.6 + i * 0.33) % 1;
          ctx.strokeStyle = `rgba(200,230,255,${1 - k2})`;
          ctx.beginPath();
          ctx.ellipse(gx, gy, 20 + k2 * 120, 5 + k2 * 18, 0, 0, TAU);
          ctx.stroke();
        }
      }
      if (s.phase === "burnup") {
        ctx.fillStyle = `rgba(255,200,120,${Math.max(0, 1 - splashT.current)})`;
        ctx.beginPath();
        ctx.arc(cxs, cys, 40 + splashT.current * 160, 0, TAU);
        ctx.fill();
      }
      if (s.blackout) {
        ctx.fillStyle = "rgba(255,120,80,0.9)";
        ctx.font = "bold 13px system-ui";
        ctx.fillText("COMMS BLACKOUT: plasma sheath", 12, h - 100);
      }
    }

    hudT.current += dt;
    if (hudT.current > 0.1) {
      hudT.current = 0;
      setHud({ alt: s.alt, v: s.speed, g: s.g, flux: s.heatFlux, shield: s.shield, phase: s.phase, blackout: s.blackout, chute: s.chute, maxG: s.maxG, message: s.message, t: s.t });
    }
  }, []);

  const begin = () => {
    S.current = init && S.current.t === 0 && !startedRef.current ? S.current : createReentryFromDeorbit(400, dv);
    S.current.lift = lift;
    trail.current = [];
    setStarted(true);
  };
  const pressChute = () => setMsg(deployChute(S.current));
  const over = ["splashdown", "burnup", "crash", "skipped"].includes(hud.phase);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Capsule re-entry" />
      <Panel className="absolute left-3 top-14 w-60 max-w-[62vw] text-xs">
        <b className="text-primary">Re-entry capsule</b>
        <div className="mb-1 text-[10px] text-muted">Generic 4.5 t blunt capsule, ablative shield. Approximate physics.</div>
        <Stat label="Altitude" value={`${hud.alt.toFixed(1)} km`} />
        <Stat label="Speed" value={`${hud.v.toFixed(0)} m/s`} />
        <Stat label="Load" value={`${hud.g.toFixed(1)} g (peak ${hud.maxG.toFixed(1)})`} warn={hud.g > CAPSULE.maxG * 0.8} />
        <Stat label="Heat flux" value={`${(hud.flux / 1e4).toFixed(0)} W/cm²`} warn={hud.flux > CAPSULE.maxFlux * 0.7} />
        <div className="mt-1 h-1.5 overflow-hidden rounded bg-surface-2"><div className={hud.shield < 0.3 ? "h-full bg-danger" : "h-full bg-primary"} style={{ width: `${hud.shield * 100}%` }} /></div>
        <div className="text-[10px] text-muted">Heat shield {Math.round(hud.shield * 100)}%</div>
        <Stat label="Parachute" value={hud.chute} />
        {(hud.message || msg) && <div className={`mt-2 font-semibold ${hud.phase === "splashdown" ? "text-primary" : hud.phase === "orbit" || hud.phase === "entry" || hud.phase === "chute" ? "text-fg" : "text-danger"}`}>{hud.message || msg}</div>}
      </Panel>
      <div className="absolute inset-x-0 bottom-0 p-2">
        <Panel className="mx-auto max-w-xl">
          {!started && !init && (
            <>
              <label className="flex items-center gap-2 text-xs text-muted">
                Deorbit burn (retrograde)
                <input type="range" min={40} max={420} step={5} value={dv} onChange={(e) => setDv(+e.target.value)} className="min-h-11 flex-1" />
                <span className="w-16 text-right font-mono text-fg">{dv} m/s</span>
              </label>
              <div className={`mt-1 text-[11px] ${preview.phase === "splashdown" ? "text-primary" : "text-danger"}`}>
                Prediction: {preview.phase === "splashdown" ? `safe splashdown, peak ${preview.maxG.toFixed(1)} g` : preview.phase === "orbit" ? "burn too small: you stay in orbit" : preview.message || preview.phase}
              </div>
            </>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!started && <Btn active onClick={begin}>Begin entry</Btn>}
            {started && !over && (
              <>
                <span className="text-[10px] text-muted">Lift:</span>
                <Btn active={lift === 1} onClick={() => setLift(lift === 1 ? 0 : 1)} title="Lift up: stretches the entry, less g, longer range">Up</Btn>
                <Btn active={lift === -1} onClick={() => setLift(lift === -1 ? 0 : -1)} title="Lift down: steeper, more g">Down</Btn>
                <Btn onClick={pressChute}>Deploy chute</Btn>
              </>
            )}
            {(started || over) && <Btn onClick={reset}>Reset</Btn>}
          </div>
          <p className="mt-1 text-[10px] text-muted">
            Too shallow: skip back out. Too steep: overheat and overload. Chutes auto-deploy (drogue &lt;11 km, main &lt;3.8 km) or press the button at a safe time.
            Heating uses the Sutton–Graves stagnation law, ∝ √ρ·v³.
          </p>
        </Panel>
      </div>
    </div>
  );
}
void DEG;
