import { useMemo, useRef, useState } from "react";
import { illumination, moonToSunTide, orbitalElements, phaseName, solsticeInsolation, SYNODIC_MONTH } from "@/modules/planetsci/physics";
import { Stage, ViewShell, Chips, Slider, Stat, Note, Approx, Btn, label, circle, arrow, hash, stars, type DrawFn } from "./ui";

type Mode = "ridge" | "subduct" | "collide" | "hotspot" | "atmos" | "tides" | "milank";
const MODES: { id: Mode; label: string }[] = [
  { id: "ridge", label: "Spreading ridge" }, { id: "subduct", label: "Subduction" }, { id: "collide", label: "Collision" }, { id: "hotspot", label: "Hotspot" },
  { id: "atmos", label: "Atmosphere" }, { id: "tides", label: "Tides" }, { id: "milank", label: "Milankovitch" },
];
export function EarthView() {
  const [mode, setMode] = useState<Mode>("ridge");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 p-2"><Chips value={mode} onChange={setMode} items={MODES} /></div>
      <div className="min-h-0 flex-1">
        {mode === "atmos" ? <Atmosphere /> : mode === "tides" ? <Tides /> : mode === "milank" ? <Milankovitch /> : <Tectonics mode={mode} />}
      </div>
    </div>
  );
}

const TEXT: Record<string, { title: string; body: string; facts: string }> = {
  ridge: { title: "Divergent boundary: mid-ocean ridge", body: "Plates pull apart, mantle rock rises and melts by decompression, and new basalt crust forms. As it cools it records Earth's magnetic field, producing the symmetric magnetic stripes that confirmed seafloor spreading in the 1960s.", facts: "Atlantic spreads ~2.5 cm/yr; the East Pacific Rise up to ~15 cm/yr." },
  subduct: { title: "Convergent boundary: subduction", body: "Dense oceanic plate dives under another plate. Water released from the slab lowers the melting point of the mantle above it, feeding a volcanic arc (Andes, Cascades, Japan) and causing the largest earthquakes.", facts: "Slabs sink to ~100 km below the arc; the Pacific Ring of Fire holds ~75% of active volcanoes." },
  collide: { title: "Convergent boundary: continental collision", body: "Continental crust is too buoyant to subduct, so it crumples and thickens. India has been colliding with Eurasia for ~50 million years and is still lifting the Himalaya.", facts: "India moves ~4-5 cm/yr; Everest rises ~ 4 mm/yr. Shown in extreme time-lapse." },
  hotspot: { title: "Hotspot: Hawaiian-Emperor chain", body: "A plume of hot rock rises from deep in the mantle and stays roughly fixed while the Pacific plate drifts over it, leaving a trail of islands that age, erode and sink as they move away.", facts: "Pacific Plate moves ~7-10 cm/yr; the chain's 60° bend near 47 Myr is debated." },
};

function Tectonics({ mode }: { mode: Mode }) {
  const [speed, setSpeed] = useState(1);
  const [play, setPlay] = useState(true);
  const info = TEXT[mode];
  const draw: DrawFn = (ctx, W, H, t) => {
    const y0 = H * 0.36; // sea level
    const sky = ctx.createLinearGradient(0, 0, 0, y0); sky.addColorStop(0, "#0b1a2e"); sky.addColorStop(1, "#16324f"); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, y0);
    const man = ctx.createLinearGradient(0, y0, 0, H); man.addColorStop(0, "#7b3a22"); man.addColorStop(0.5, "#c4562a"); man.addColorStop(1, "#e08a3a"); ctx.fillStyle = man; ctx.fillRect(0, y0, W, H - y0);
    // convection cells
    ctx.fillStyle = "rgba(255,230,160,0.55)";
    const cells = mode === "ridge" ? [[W * 0.25, 1], [W * 0.75, -1]] : mode === "hotspot" ? [[W * 0.25, 1], [W * 0.75, -1]] : [[W * 0.3, -1], [W * 0.75, 1]];
    for (const [cx, dir] of cells) for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + t * 0.35 * dirSign(dir);
      ctx.fillRect(cx + Math.cos(a) * W * 0.18, y0 + (H - y0) * 0.5 + Math.sin(a) * (H - y0) * 0.3, 3, 3);
    }
    label(ctx, "convecting mantle", 8, H - 12, "#ffe7b0", 11);
    const sea = (yTop: number) => { ctx.fillStyle = "rgba(47,111,179,0.75)"; ctx.fillRect(0, y0 - 4, W, yTop); };
    if (mode === "ridge") {
      sea(40);
      const cx = W / 2, sw = 26, off = (t * 14) % (2 * sw);
      for (const s of [-1, 1]) for (let j = -1; j < W / 2 / sw + 2; j++) {
        const d0 = off + j * sw, d1 = d0 + sw; if (d1 <= 0) continue;
        const a = Math.max(d0, 0); const x = s > 0 ? cx + a : cx - d1; const wd = d1 - a;
        const bump = (d: number) => 14 * Math.exp(-d / 70);
        const th = (d: number) => 10 + 1.3 * Math.sqrt(d);
        ctx.fillStyle = j & 1 ? "#2a2e36" : "#6a727e";
        ctx.beginPath(); ctx.moveTo(s > 0 ? cx + a : cx - a, y0 + 4 - bump(a)); ctx.lineTo(s > 0 ? cx + d1 : cx - d1, y0 + 4 - bump(d1)); ctx.lineTo(s > 0 ? cx + d1 : cx - d1, y0 + 4 + th(d1) ); ctx.lineTo(s > 0 ? cx + a : cx - a, y0 + 4 + th(a)); ctx.closePath(); ctx.fill();
        void x; void wd;
      }
      const g = ctx.createRadialGradient(cx, y0 + 14, 2, cx, y0 + 14, 46); g.addColorStop(0, "rgba(255,230,120,0.95)"); g.addColorStop(1, "rgba(255,120,40,0)"); ctx.fillStyle = g; ctx.fillRect(cx - 50, y0 - 20, 100, 90);
      arrow(ctx, cx - 12, y0 + 70, cx - 60, y0 + 70, "#fff", 2); arrow(ctx, cx + 12, y0 + 70, cx + 60, y0 + 70, "#fff", 2);
      label(ctx, "new crust + magnetic stripes (dark/light = normal/reversed)", W / 2, y0 - 22, "#e7e2d6", 11, "center");
    } else if (mode === "subduct") {
      sea(30);
      const xt = W * 0.42, ang = 0.62, L = Math.min(W, H) * 0.7;
      // continent
      ctx.fillStyle = "#7b6a58"; ctx.beginPath(); ctx.moveTo(xt, y0 - 4); ctx.lineTo(W, y0 - 26); ctx.lineTo(W, y0 + 30); ctx.lineTo(xt + 20, y0 + 30 ); ctx.closePath(); ctx.fill();
      // slab with moving stripes
      ctx.lineCap = "butt";
      ctx.lineWidth = 16; ctx.strokeStyle = "#2a2e36"; ctx.beginPath(); ctx.moveTo(0, y0 + 14); ctx.lineTo(xt, y0 + 14); ctx.lineTo(xt + Math.cos(ang) * L, y0 + 14 + Math.sin(ang) * L); ctx.stroke();
      ctx.strokeStyle = "#6a727e"; ctx.setLineDash([22, 22]); ctx.lineDashOffset = -t * 14; ctx.stroke(); ctx.setLineDash([]);
      const vx = xt + (W - xt) * 0.55; const vTop = y0 - 26 - 46;
      const depthX = xt + Math.cos(ang) * (W * 0.3), depthY = y0 + 14 + Math.sin(ang) * (W * 0.3);
      // rising magma
      for (let k = 0; k < 10; k++) { const b = ((t * 0.6 + k / 10) % 1); circle(ctx, depthX + (vx - depthX) * b + Math.sin(k * 5 + t) * 3, depthY + (y0 - 20 - depthY) * b, 2.5, `rgba(255,${150 + 80 * b},60,${0.9 - 0.4 * b})`); }
      ctx.fillStyle = "#6e5f50"; ctx.beginPath(); ctx.moveTo(vx - 46, y0 - 22); ctx.lineTo(vx, vTop); ctx.lineTo(vx + 46, y0 - 26); ctx.closePath(); ctx.fill();
      const ph = (t * 0.5) % 1; circle(ctx, vx, vTop - ph * 28, 6 + ph * 14, `rgba(160,150,140,${0.7 * (1 - ph)})`); circle(ctx, vx, vTop - 2, 4, "#ff8a3a");
      label(ctx, "trench", xt - 28, y0 - 14, "#e7e2d6", 11); label(ctx, "volcanic arc", vx, vTop - 40, "#e7e2d6", 11, "center"); label(ctx, "oceanic plate sinks", W * 0.08, y0 + 44, "#e7e2d6", 11);
    } else if (mode === "collide") {
      sea(0);
      const cyc = (t * 0.06) % 1;
      const mid = W / 2, push = cyc * 40;
      const peak = 20 + cyc * 120;
      ctx.fillStyle = "#7b6a58";
      ctx.beginPath(); ctx.moveTo(0, y0 - 8); ctx.lineTo(mid - 120 + push, y0 - 8); ctx.lineTo(mid, y0 - peak); ctx.lineTo(mid + 120 - push, y0 - 8); ctx.lineTo(W, y0 - 8); ctx.lineTo(W, y0 + 36 + peak * 0.7); ctx.lineTo(mid, y0 + 36 + peak * 1.0); ctx.lineTo(0, y0 + 36 + peak * 0.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(231,226,214,0.35)"; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(0, y0 + k * 9); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y0 + k * 9 - Math.exp(-Math.pow((x - mid) / 90, 2)) * peak * 0.6 * (1 - k * 0.15) + Math.sin(x * 0.07 + k) * 3 * cyc); ctx.stroke(); }
      arrow(ctx, 20, y0 + 20, 80 + push, y0 + 20, "#fff", 2); arrow(ctx, W - 20, y0 + 20, W - 80 - push, y0 + 20, "#fff", 2);
      label(ctx, "crust thickens, mountains rise (time-lapse)", W / 2, 20, "#e7e2d6", 11, "center");
    } else {
      sea(26);
      const px0 = W * 0.4, v = 18, per = 5.5;
      // plume
      const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, "rgba(255,230,120,0.9)"); g.addColorStop(1, "rgba(255,150,60,0.2)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(px0 - 6, y0 + 14); ctx.lineTo(px0 + 6, y0 + 14); ctx.lineTo(px0 + 18, H); ctx.lineTo(px0 - 18, H); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2a2e36"; ctx.fillRect(0, y0 + 10, W, 18);
      const n = Math.floor(t / per);
      for (let k = 0; k < 8; k++) {
        const age = t - (n - k) * per; const x = px0 + age * v; if (x > W + 30) continue;
        const hgt = 52 * Math.exp(-age / 24) + 4; const sink = age * 0.6;
        ctx.fillStyle = k === 0 ? "#6e5f50" : "#5b5046"; ctx.beginPath(); ctx.moveTo(x - 26, y0 + 10 + sink * 0.4); ctx.lineTo(x, y0 + 10 - hgt + sink * 0.4); ctx.lineTo(x + 26, y0 + 10 + sink * 0.4); ctx.closePath(); ctx.fill();
        if (k === 0) { const ph = (t * 0.8) % 1; circle(ctx, x, y0 + 8 - hgt, 3 + ph * 6, `rgba(255,${140 + 80 * ph},60,${1 - ph})`); }
      }
      arrow(ctx, 14, y0 + 40, 80, y0 + 40, "#fff", 2);
      label(ctx, "plate drifts →", 14, y0 + 54, "#e7e2d6", 11); label(ctx, "fixed plume", px0, H - 14, "#111", 11, "center"); label(ctx, "youngest, active", px0, y0 - 76, "#e7e2d6", 11, "center"); label(ctx, "older islands erode and sink", W * 0.78, y0 - 30, "#e7e2d6", 11, "center");
    }
  };
  return (
    <ViewShell stage={<Stage draw={draw} playing={play} speed={speed} />}>
      <div className="font-medium">{info.title}</div>
      <Note>{info.body}</Note>
      <Note>{info.facts}</Note>
      <div className="flex items-center gap-3"><Btn onClick={() => setPlay((v) => !v)}>{play ? "Pause" : "Play"}</Btn><div className="flex-1"><Slider label="Speed" value={speed} min={0.25} max={4} step={0.25} onChange={setSpeed} show={`${speed}x`} /></div></div>
      <Approx>Schematic cross-sections: depths, angles and speeds are not to scale and the animation is a huge time-lapse (real plates move at fingernail speed).</Approx>
    </ViewShell>
  );
}
const dirSign = (d: number | string) => (Number(d) >= 0 ? 1 : -1);

/* ---- atmosphere (US Standard Atmosphere 1976 break points) ---- */
const USSA: [number, number, number][] = [[0, 288.15, 101325], [11, 216.65, 22632], [20, 216.65, 5474.9], [32, 228.65, 868.02], [47, 270.65, 110.91], [51, 270.65, 66.939], [71, 214.65, 3.9564], [86, 186.95, 0.3734], [90, 186.87, 0.1836], [100, 195.08, 0.0320], [110, 240, 0.00712], [120, 360, 0.00254]];
function atmAt(km: number) {
  for (let i = 1; i < USSA.length; i++) if (km <= USSA[i][0]) {
    const a = USSA[i - 1], b = USSA[i], f = (km - a[0]) / (b[0] - a[0]);
    return { T: a[1] + (b[1] - a[1]) * f, p: Math.exp(Math.log(a[2]) + (Math.log(b[2]) - Math.log(a[2])) * f) };
  }
  const l = USSA[USSA.length - 1]; return { T: l[1], p: l[2] };
}
const LAYERS: [string, number, number, string][] = [["Troposphere", 0, 12, "#3d6fa8"], ["Stratosphere", 12, 50, "#4a5f8a"], ["Mesosphere", 50, 85, "#3c4668"], ["Thermosphere", 85, 120, "#2a2f4a"]];
const layerName = (km: number) => (km < 12 ? "Troposphere" : km < 50 ? "Stratosphere" : km < 85 ? "Mesosphere" : km < 600 ? "Thermosphere" : "Exosphere");
function Atmosphere() {
  const [km, setKm] = useState(30);
  const a = atmAt(km);
  const draw: DrawFn = (ctx, W, H) => {
    const top = 14, bot = H - 22, ax = 56, plotW = W - ax - 12;
    const Y = (z: number) => bot - (z / 120) * (bot - top);
    for (const [n, a0, a1, c] of LAYERS) { ctx.fillStyle = c; ctx.fillRect(ax, Y(a1), plotW, Y(a0) - Y(a1)); label(ctx, n, ax + 6, Y((a0 + a1) / 2), "#e7e2d6", 11); }
    ctx.fillStyle = "rgba(126,208,160,0.28)"; ctx.fillRect(ax, Y(35), plotW, Y(15) - Y(35)); label(ctx, "ozone layer", ax + plotW - 6, Y(25), "#bfe8cf", 10, "right");
    for (const z of [0, 20, 40, 60, 80, 100, 120]) { label(ctx, `${z} km`, 4, Y(z), "#8d948c", 10); ctx.fillStyle = "rgba(141,148,140,0.25)"; ctx.fillRect(ax, Y(z), plotW, 1); }
    // temperature curve
    ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let z = 0; z <= 120; z += 1) { const T = atmAt(z).T; const x = ax + ((T - 150) / (400 - 150)) * plotW; if (z === 0) ctx.moveTo(x, Y(z)); else ctx.lineTo(x, Y(z)); }
    ctx.stroke();
    label(ctx, "temperature 150 K → 400 K", ax + plotW, bot + 12, "#e3a445", 10, "right");
    for (const [z, n] of [[8.8, "Everest"], [11, "airliners"], [100, "Kármán line / aurora ~100"], [86, "meteors burn ~70-100"]] as [number, string][]) label(ctx, `- ${n}`, ax + plotW - 6, Y(z) + (z === 86 ? 10 : 0), "#e7e2d6", 9, "right");
    label(ctx, "ISS orbits at ~400 km (off scale)", W - 12, top + 6, "#8d948c", 9, "right");
    const x = ax + ((a.T - 150) / 250) * plotW; circle(ctx, x, Y(km), 5, "#fff"); ctx.fillStyle = "rgba(255,255,255,0.4)"; ctx.fillRect(ax, Y(km), plotW, 1);
  };
  return (
    <ViewShell stage={<Stage draw={draw} playing={false} />}>
      <Slider label="Altitude" value={km} min={0} max={120} onChange={setKm} show={`${km} km`} />
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Layer" v={layerName(km)} /><Stat k="Temperature" v={`${a.T.toFixed(0)} K (${(a.T - 273.15).toFixed(0)} °C)`} /><Stat k="Pressure" v={a.p > 1000 ? `${(a.p / 1000).toFixed(1)} kPa` : `${a.p.toPrecision(2)} Pa`} /></div>
      <Note>Temperature falls with height in the troposphere, rises in the stratosphere (ozone absorbs UV), falls again in the mesosphere (coldest, ~187 K near 86-90 km), then climbs in the thermosphere where the air is extremely thin: high "temperature", almost no heat. The exosphere beyond ~600 km fades into space.</Note>
      <Approx>US Standard Atmosphere 1976 values (average mid-latitude conditions); real profiles vary with season, latitude and solar activity. Layer heights are rounded.</Approx>
    </ViewShell>
  );
}

/* ---- tides ---- */
function Tides() {
  const [age, setAge] = useState(0);
  const [auto, setAuto] = useState(true);
  const currentAge = useRef(age);
  const ratio = moonToSunTide();
  const draw: DrawFn = (ctx, W, H, t, dt) => {
    stars(ctx, W, H, 30);
    const cx = W * 0.58, cy = H / 2, R = Math.min(W, H) * 0.14;
    currentAge.current = auto ? (currentAge.current + dt * 0.35) % SYNODIC_MONTH : age;
    const a = currentAge.current; // moon age in days (accelerated)
    const moonAng = Math.PI + (a / SYNODIC_MONTH) * Math.PI * 2; // new moon = same direction as Sun (left)
    const orbR = Math.min(W, H) * 0.36;
    ctx.strokeStyle = "rgba(141,148,140,0.35)"; ctx.beginPath(); ctx.arc(cx, cy, orbR, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, 16, cy, 14, "#ffd27a"); arrow(ctx, 40, cy, 80, cy, "#ffd27a", 2); label(ctx, "to Sun", 20, cy + 26, "#ffd27a", 10);
    const mx = cx + Math.cos(moonAng) * orbR, my = cy + Math.sin(moonAng) * orbR;
    circle(ctx, mx, my, 8, "#bdb8ae");
    // ocean surface: Moon + Sun bulges (two each side)
    const Am = 14, As = Am / ratio;
    ctx.beginPath();
    for (let k = 0; k <= 90; k++) {
      const th = (k / 90) * Math.PI * 2;
      const dm = Math.cos(th - moonAng), ds = Math.cos(th - Math.PI);
      const r = R + Am * 0.5 * (dm * dm) * 1.6 + As * 0.5 * (ds * ds) * 1.6;
      const x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = "#2f6fb3"; ctx.fill();
    circle(ctx, cx, cy, R * 0.97, "#6b8f5a");
    const spin = (t * 0.9) % (Math.PI * 2); circle(ctx, cx + Math.cos(spin) * R, cy + Math.sin(spin) * R, 3.5, "#fff");
    const e = (Math.abs(Math.cos(moonAng - Math.PI)) );
    const spring = Math.abs(Math.sin(moonAng - Math.PI)) < 0.35 ? "SPRING tides (Sun and Moon aligned)" : Math.abs(Math.sin(moonAng - Math.PI)) > 0.8 ? "NEAP tides (Sun and Moon at right angles)" : "intermediate tides";
    void e;
    label(ctx, spring, W / 2, 16, "#e3a445", 12, "center");
    label(ctx, "(not to scale; bulge exaggerated)", W / 2, H - 10, "#8d948c", 10, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <Btn onClick={() => { if (auto) setAge(currentAge.current); else currentAge.current = age; setAuto(!auto); }}>{auto ? "Pause" : "Animate"} lunar cycle</Btn>
      {!auto ? <Slider label="Moon age" value={age} min={0} max={SYNODIC_MONTH} step={0.5} onChange={setAge} show={`${age.toFixed(1)} d · ${phaseName(age)}`} /> : null}
      <div className="grid grid-cols-2 gap-1.5"><Stat k="Moon vs Sun tide force" v={`${ratio.toFixed(2)} : 1`} /><Stat k="High tides per place" v="~2 per 24 h 50 min" /></div>
      <Note>Tides come from <em>differences</em> in gravity across Earth, which scale as M/d³. The Sun is far more massive but ~390x farther, so the Moon wins by ~2.2x. Tidal friction slows Earth's rotation and pushes the Moon outward (see Moon tab).</Note>
      <Approx>Equilibrium-tide picture. Real tides depend on ocean basin shape, resonance and coastlines (Bay of Fundy ~16 m, Mediterranean tiny).</Approx>
    </ViewShell>
  );
}

/* ---- Milankovitch ---- */
const T0 = -800, T1 = 100, NP = 181;
function Milankovitch() {
  const [t, setT] = useState(0);
  const [play, setPlay] = useState(false);
  const currentTime = useRef(t);
  const series = useMemo(() => {
    const e: number[] = [], o: number[] = [], q: number[] = [];
    for (let i = 0; i < NP; i++) { const tk = T0 + (i / (NP - 1)) * (T1 - T0); const el = orbitalElements(tk); e.push(el.ecc); o.push(el.obliq); q.push(solsticeInsolation(tk)); }
    return { e, o, q };
  }, []);
  const draw: DrawFn = (ctx, W, H, _tt, dt) => {
    currentTime.current = play ? T0 + ((currentTime.current - T0 + dt * 25) % (T1 - T0)) : t;
    const cur = currentTime.current;
    const x0 = 70, x1 = W - 10, rows = [{ n: "Eccentricity", d: series.e, lo: 0, hi: 0.06, c: "#e36a4a" }, { n: "Tilt (°)", d: series.o, lo: 22, hi: 24.6, c: "#73967a" }, { n: "65°N June sunshine (W/m²)", d: series.q, lo: 380, hi: 560, c: "#e3a445" }];
    const rh = (H * 0.62 - 20) / 3;
    rows.forEach((r, k) => {
      const y0 = 14 + k * rh, y1 = y0 + rh - 14;
      ctx.strokeStyle = "rgba(141,148,140,0.35)"; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      const lo = Math.min(r.lo, ...r.d), hi = Math.max(r.hi, ...r.d);
      ctx.strokeStyle = r.c; ctx.lineWidth = 1.8; ctx.beginPath();
      r.d.forEach((v, i) => { const x = x0 + (i / (NP - 1)) * (x1 - x0), y = y1 - ((v - lo) / (hi - lo)) * (y1 - y0); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
      label(ctx, r.n, 4, (y0 + y1) / 2 - 8, r.c, 9); label(ctx, `${lo.toFixed(r.hi < 1 ? 3 : 0)}-${hi.toFixed(r.hi < 1 ? 3 : 0)}`, 4, (y0 + y1) / 2 + 6, "#8d948c", 9);
    });
    const cx = x0 + ((cur - T0) / (T1 - T0)) * (x1 - x0); ctx.fillStyle = "#fff"; ctx.fillRect(cx, 10, 1.5, H * 0.62 - 12);
    label(ctx, `${cur.toFixed(0)} kyr`, cx, 6, "#fff", 10, "center");
    // orbit inset
    const el = orbitalElements(cur), oy = H * 0.62 + (H * 0.38) / 2, ox = W * 0.3, rx = Math.min(W * 0.22, 90);
    const ee = el.ecc * 8; // exaggerated x8
    const ry = rx * Math.sqrt(1 - ee * ee);
    ctx.strokeStyle = "rgba(141,148,140,0.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(ox + ee * rx, oy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, ox, oy, 8, "#ffd27a");
    const pa = el.varpi; const px2 = ox + Math.cos(pa) * rx * (1 - ee), py2 = oy + Math.sin(pa) * ry * 0.6;
    circle(ctx, px2, py2, 4, "#3f7fcf"); label(ctx, "perihelion direction", px2, py2 + 12, "#8d948c", 9, "center");
    label(ctx, `e = ${el.ecc.toFixed(3)} (shown ×8)`, ox, oy + ry + 14, "#8d948c", 10, "center");
    // tilt inset
    const tx = W * 0.72; circle(ctx, tx, oy, 22, "#3f7fcf");
    ctx.save(); ctx.translate(tx, oy); ctx.rotate((el.obliq * Math.PI) / 180); ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(0, 36); ctx.stroke(); ctx.restore();
    label(ctx, `tilt ${el.obliq.toFixed(1)}°`, tx, oy + 46, "#8d948c", 10, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} playing={play} />}>
      <div className="flex items-center gap-2"><Btn onClick={() => { if (play) setT(currentTime.current); else currentTime.current = t; setPlay(!play); }}>{play ? "Stop" : "Play through time"}</Btn></div>
      {!play ? <Slider label="Time (thousand years from now)" value={t} min={T0} max={T1} onChange={setT} show={`${t.toFixed(0)} kyr`} /> : null}
      <Note>Three slow orbital rhythms pace the ice ages: eccentricity (~100 and 400 kyr), axial tilt (41 kyr) and precession of the seasons (~19-23 kyr). They barely change annual sunlight but change when and where it falls; low northern summer sunshine lets ice sheets survive.</Note>
      <Approx>SYNTHETIC curves: the true periods but made-up phases and amplitudes, so peaks do not match real dates. Real values come from the Laskar et al. (2004) solution. Real obliquity range 22.1-24.5°.</Approx>
    </ViewShell>
  );
}
