import { useMemo, useRef, useState } from "react";
import { R_EARTH, TAU } from "@/modules/orbit/constants";
import { createLaunch, DEFAULT_LAUNCH, ROCKET, simulateAscent, stepLaunch, type LaunchState } from "@/modules/orbit/launch";
import { prefersReducedMotion, useCanvasLoop } from "./use-canvas-loop";
import { Btn, fmtInt, Panel, Stat } from "./ui";

type Puff = { x: number; y: number; vx: number; vy: number; life: number; max: number };
const NP = 140;

export default function LaunchView({ onOrbit }: { onOrbit: (s: { x: number; y: number; vx: number; vy: number }) => void }) {
  const reduced = useRef(prefersReducedMotion()).current;
  const [kick, setKick] = useState(DEFAULT_LAUNCH.kickDeg);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [hud, setHud] = useState({ t: 0, alt: 0, v: 0, g: 1, stage: 1, phase: "pad", q: 0, peri: 0, apo: 0, events: [] as string[], done: false, ok: false });
  const L = useRef<LaunchState>(createLaunch());
  const puffs = useRef<Puff[]>(Array.from({ length: NP }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1 })));
  const pi = useRef(0);
  const acc = useRef(0);
  const hudT = useRef(0);
  const runRef = useRef(false);
  runRef.current = running;
  const kickRef = useRef(kick);
  kickRef.current = kick;
  const speedRef = useRef(1);
  speedRef.current = speed;
  const preview = useMemo(() => simulateAscent({ ...DEFAULT_LAUNCH, kickDeg: kick }), [kick]);

  const reset = () => {
    L.current = createLaunch();
    acc.current = 0; hudT.current = 0; pi.current = 0; runRef.current = false;
    setRunning(false);
    setHud((h) => ({ ...h, done: false, ok: false, events: [] }));
    for (const p of puffs.current) p.life = 0;
  };

  const canvasRef = useCanvasLoop(({ ctx, w, h, dt, t: wall }) => {
    const s = L.current;
    const p = { ...DEFAULT_LAUNCH, kickDeg: kickRef.current };
    if (runRef.current && !isDone(s)) {
      acc.current += dt * speedRef.current;
      let n = 0;
      while (acc.current >= 0.05 && n++ < 80) {
        stepLaunch(s, p, 0.05);
        acc.current -= 0.05;
        if (isDone(s)) break;
      }
    }
    // camera: scale by altitude (log) so the whole climb stays in view
    const alt = Math.max(0, s.alt);
    const viewKm = Math.max(0.15, 0.18 + alt * 1.1);
    const ppk = Math.min(w, h) / 2 / viewKm;
    // frame: local up at the rocket; Earth centre is below. Use polar coords: rocket angle theta from launch site.
    const th = Math.atan2(s.y, s.x);
    const rr = Math.hypot(s.x, s.y);
    const cxs = w / 2,
      cys = h * 0.58;
    // transform inertial -> screen with local up = radial direction at the rocket, downrange to the right
    const ux = s.x / rr,
      uy = s.y / rr;
    const tx = -uy,
      ty = ux;
    const toS = (x: number, y: number) => {
      const dx = x - s.x,
        dy = y - s.y;
      return [cxs + (dx * tx + dy * ty) * ppk, cys - (dx * ux + dy * uy) * ppk] as const;
    };
    // sky: blend with altitude
    const k = Math.min(1, alt / 90);
    const top = mix([8, 14, 40], [3, 4, 8], k);
    const bot = mix([120, 175, 225], [6, 9, 20], Math.min(1, alt / 60));
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, rgb(top));
    gr.addColorStop(1, rgb(bot));
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    if (k > 0.3) {
      ctx.fillStyle = `rgba(220,230,255,${Math.min(0.8, k)})`;
      for (let i = 0; i < 70; i++) ctx.fillRect(((i * 733) % 1000) / 1000 * w, ((i * 421) % 1000) / 1000 * h * 0.7, 1, 1);
    }
    // Earth as a huge circle (centre at -rr along local up)
    const [ecx, ecy] = toS(0, 0);
    const Rpx = R_EARTH * ppk;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    const eg = ctx.createRadialGradient(ecx, ecy, Rpx * 0.995, ecx, ecy, Rpx * 1.0 + 1 + Math.min(40, 120 * ppk));
    eg.addColorStop(0, "rgba(130,190,255,0.5)");
    eg.addColorStop(1, "rgba(130,190,255,0)");
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ecx, ecy, Rpx + Math.min(40, 120 * ppk), 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#1c5f3a";
    ctx.beginPath();
    ctx.arc(ecx, ecy, Rpx, 0, TAU);
    ctx.fill();
    ctx.restore();
    // pad / ground detail when low
    if (alt < 3) {
      const [gx, gy] = toS(R_EARTH * Math.cos(0), R_EARTH * Math.sin(0));
      ctx.fillStyle = "#555";
      ctx.fillRect(gx - 26, gy, 52, 6);
      ctx.fillStyle = "#777";
      ctx.fillRect(gx + 28, gy - 46, 5, 46);
    }
    // altitude ticks on the left
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.font = "10px system-ui";

    // exhaust particles
    const arr = puffs.current;
    const sc = 1 / Math.max(ppk, 1e-6);
    void sc;
    if (s.throttle > 0 && runRef.current && !isDone(s)) {
      const nHeading = s.heading;
      const per = reduced ? 1 : 3;
      for (let q = 0; q < per; q++) {
        const pp = arr[pi.current++ % NP];
        pp.x = 0;
        pp.y = 0;
        const a = nHeading + Math.PI + (Math.random() - 0.5) * 0.25;
        pp.vx = Math.cos(a) * (60 + Math.random() * 40);
        pp.vy = Math.sin(a) * (60 + Math.random() * 40);
        pp.life = pp.max = 0.5 + Math.random() * 0.5;
      }
    }
    // draw puffs in screen space relative to the rocket (they trail in screen px)
    ctx.save();
    for (const pp of arr) {
      if (pp.life <= 0) continue;
      pp.life -= dt;
      pp.x += pp.vx * dt;
      pp.y += pp.vy * dt;
      const a = pp.life / pp.max;
      // heading vector is inertial; project to screen
      const sxv = pp.vx * tx + pp.vy * ty,
        syv = pp.vx * ux + pp.vy * uy;
      void sxv;
      void syv;
      ctx.fillStyle = `rgba(255,${Math.floor(120 + 100 * a)},60,${a * 0.6})`;
      const px = cxs + (pp.x * tx + pp.y * ty) * 0.9;
      const py = cys - (pp.x * ux + pp.y * uy) * 0.9;
      ctx.beginPath();
      ctx.arc(px, py, 2 + (1 - a) * 5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // spent first stage
    if (s.spent && s.spent.alive) {
      const [sx, sy] = toS(s.spent.x, s.spent.y);
      drawBooster(ctx, sx, sy, -(s.spent.ang - (th + Math.PI / 2 - Math.PI / 2)) , 0.9);
    }
    // rocket (screen angle: nose direction relative to local up)
    const nx = Math.cos(s.heading),
      ny = Math.sin(s.heading);
    const sa = Math.atan2(nx * tx + ny * ty, nx * ux + ny * uy); // angle from up toward downrange
    ctx.save();
    ctx.translate(cxs, cys);
    ctx.rotate(sa);
    const scale = Math.max(0.7, Math.min(1.6, 1.4 - alt / 400));
    if (s.throttle > 0 && runRef.current && !isDone(s)) {
      const fl = (reduced ? 40 : 34 + Math.sin(wall * 50) * 8) * scale * (s.stage === 0 ? 1 : 0.6);
      const g2 = ctx.createLinearGradient(0, 14 * scale, 0, 14 * scale + fl);
      g2.addColorStop(0, "rgba(255,245,200,0.95)");
      g2.addColorStop(0.4, "rgba(255,160,60,0.8)");
      g2.addColorStop(1, "rgba(255,60,0,0)");
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(-5 * scale, 14 * scale);
      ctx.lineTo(0, 14 * scale + fl);
      ctx.lineTo(5 * scale, 14 * scale);
      ctx.fill();
    }
    ctx.scale(scale, scale);
    // second stage + payload (+ fairing)
    ctx.fillStyle = "#e9e6dc";
    ctx.fillRect(-5, s.stage === 0 ? -34 : -12, 10, s.stage === 0 ? 22 : 26);
    if (s.fairingOn) {
      ctx.fillStyle = "#f4f1e6";
      ctx.beginPath();
      ctx.moveTo(-5, s.stage === 0 ? -34 : -12);
      ctx.lineTo(0, s.stage === 0 ? -48 : -26);
      ctx.lineTo(5, s.stage === 0 ? -34 : -12);
      ctx.fill();
    } else {
      ctx.fillStyle = "#b0b6bd";
      ctx.fillRect(-3, -20, 6, 8);
    }
    if (s.stage === 0) {
      ctx.fillStyle = "#f0ede2";
      ctx.fillRect(-5, -12, 10, 26);
      ctx.fillStyle = "#222";
      ctx.fillRect(-5, -12, 10, 2);
      ctx.fillRect(-7, 10, 14, 4);
    } else {
      ctx.fillStyle = "#222";
      ctx.fillRect(-4, 12, 8, 3);
    }
    ctx.restore();

    // altitude scale text
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillText(`view ≈ ${viewKm < 1 ? (viewKm * 1000).toFixed(0) + " m" : viewKm.toFixed(0) + " km"} tall`, 8, h - 8);

    hudT.current += dt;
    if (hudT.current > 0.1) {
      hudT.current = 0;
      setHud({
        t: s.t,
        alt: s.alt,
        v: s.speed,
        g: s.accelG,
        stage: s.stage + 1,
        phase: s.phase,
        q: s.maxQ,
        peri: s.perigee,
        apo: s.apogee,
        events: s.events.slice(-6).map((e) => `T+${e.t.toFixed(0)}s ${e.label}`),
        done: isDone(s),
        ok: s.success,
      });
    }
  }, []);

  const handoff = () => {
    const s = L.current;
    onOrbit({ x: s.x, y: s.y, vx: s.vx, vy: s.vy });
  };
  const qNow = 0;
  void qNow;

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Rocket launch side view" />
      <Panel className="absolute left-3 top-14 w-60 max-w-[62vw] text-xs">
        <b className="text-primary">{ROCKET.name}</b>
        <div className="mb-1 text-[10px] text-muted">Generic two-stage kerolox rocket, Falcon-9 class (illustrative numbers)</div>
        <Stat label="T+" value={`${hud.t.toFixed(0)} s`} />
        <Stat label="Altitude" value={`${hud.alt.toFixed(1)} km`} />
        <Stat label="Speed" value={`${hud.v.toFixed(2)} km/s`} />
        <Stat label="Accel" value={`${hud.g.toFixed(1)} g`} warn={hud.g > 4.5} />
        <Stat label="Stage" value={String(hud.stage)} />
        <Stat label="Max-Q" value={`${(hud.q / 1000).toFixed(0)} kPa`} />
        {hud.stage === 2 && <Stat label="Orbit" value={`${hud.peri.toFixed(0)} × ${Math.min(hud.apo, 99999).toFixed(0)} km`} />}
        <div className="mt-2 space-y-0.5 text-[10px] text-muted">{hud.events.map((e, i) => <div key={i}>{e}</div>)}</div>
        {hud.done && (
          <div className={`mt-2 font-semibold ${hud.ok ? "text-primary" : "text-danger"}`}>
            {hud.ok ? `Orbit reached! ${hud.peri.toFixed(0)} × ${Math.min(hud.apo, 99999).toFixed(0)} km` : "Failed to reach orbit."}
          </div>
        )}
      </Panel>
      <div className="absolute inset-x-0 bottom-0 p-2">
        <Panel className="mx-auto max-w-xl">
          <label className="flex items-center gap-2 text-xs text-muted">
            Pitch kick
            <input type="range" min={0.5} max={8} step={0.25} value={kick} disabled={running || hud.t > 0} onChange={(e) => setKick(+e.target.value)} className="min-h-11 flex-1" />
            <span className="w-12 text-right font-mono text-fg">{kick.toFixed(2)}°</span>
          </label>
          <div className={`mt-1 text-[11px] ${preview.success ? "text-primary" : "text-danger"}`}>
            Prediction: {preview.success ? `orbit ${preview.perigee.toFixed(0)} × ${Math.min(preview.apogee, 99999).toFixed(0)} km` : "will NOT reach orbit (too steep climbs out of thrust; too flat dives into dense air)"}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!running && hud.t === 0 && <Btn active onClick={() => setRunning(true)}>🚀 Launch</Btn>}
            {running && !hud.done && <Btn onClick={() => setRunning(false)}>Pause</Btn>}
            {!running && hud.t > 0 && !hud.done && <Btn active onClick={() => setRunning(true)}>Resume</Btn>}
            {hud.t > 0 && <Btn onClick={reset}>Reset</Btn>}
            {[1, 2, 4].map((x) => <Btn key={x} active={speed === x} onClick={() => setSpeed(x)}>{x}×</Btn>)}
            {hud.done && hud.ok && <Btn active onClick={handoff}>Fly it in the orbit sim →</Btn>}
          </div>
          <p className="mt-1 text-[10px] text-muted">
            Vertical rise, a small pitch kick, then a gravity turn (nose follows the velocity vector). Earth rotation bonus ignored; payload {fmtInt(ROCKET.payloadMass)} kg.
          </p>
        </Panel>
      </div>
    </div>
  );
}

function drawBooster(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, sc: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(sc, sc);
  ctx.fillStyle = "#f0ede2";
  ctx.fillRect(-5, -16, 10, 32);
  ctx.fillStyle = "#222";
  ctx.fillRect(-5, -16, 10, 2);
  ctx.restore();
}

const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
const rgb = (c: number[]) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

const isDone = (s: LaunchState) => (s.phase as string) === "orbit" || (s.phase as string) === "failed";
