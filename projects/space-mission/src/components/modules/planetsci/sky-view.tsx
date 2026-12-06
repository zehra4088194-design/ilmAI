import { useMemo, useState } from "react";
import { BIOSIGNATURES, EXTREMOPHILES, SHOWERS, daysToPeak } from "@/modules/planetsci/data";
import { drake, probAlone, fmtSci } from "@/modules/planetsci/physics";
import { Stage, ViewShell, Chips, Slider, Stat, Note, Approx, label, circle, stars, hash, type DrawFn } from "./ui";

type Mode = "comet" | "shower" | "meteorite" | "life";
const MODES: { id: Mode; label: string }[] = [{ id: "comet", label: "Comet tails" }, { id: "shower", label: "Meteor showers" }, { id: "meteorite", label: "Meteorites" }, { id: "life", label: "Astrobiology & Drake" }];
export function SkyView() {
  const [mode, setMode] = useState<Mode>("comet");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 p-2"><Chips value={mode} onChange={setMode} items={MODES} /></div>
      <div className="min-h-0 flex-1">{mode === "comet" ? <Comet /> : mode === "shower" ? <Shower /> : mode === "meteorite" ? <Meteorites /> : <Life />}</div>
    </div>
  );
}

function kepler(M: number, e: number) { let E = M; for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; }

function Comet() {
  const draw: DrawFn = (ctx, W, H, t) => {
    stars(ctx, W, H, 50);
    const cx = W * 0.42, cy = H / 2, e = 0.92, a = Math.min(W, H) * 0.32 / (1 - e) * 0.62; // perihelion q = a(1-e)
    const b = a * Math.sqrt(1 - e * e);
    ctx.strokeStyle = "rgba(141,148,140,0.35)"; ctx.beginPath(); ctx.ellipse(cx - a * e + 0, cy, a, b, 0, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, cx, cy, 8, "#ffd27a");
    const M = (t * 0.28) % (Math.PI * 2), E = kepler(M, e);
    const x = a * (Math.cos(E) - e), y = b * Math.sin(E);
    const px = cx + x, py = cy + y;
    const r = Math.hypot(x, y), q = a * (1 - e);
    const rAU = 3 * r / (a * (1 + e)) * 1.0; // aphelion ~ 3x farther than scale unit; label approx
    const vis = Math.max(0, Math.min(1, (a * 0.55 - r) / (a * 0.5) + 0.12));
    const len = Math.min(Math.max(W, H) * 0.8, (q * 3.2 * q) / Math.max(r * 0.55, q * 0.5)) * vis;
    const ux = x / r, uy = y / r;
    // velocity direction (for dust curvature)
    const vx = -a * Math.sin(E), vy = b * Math.cos(E), vl = Math.hypot(vx, vy);
    if (len > 4) {
      // ion tail: straight, blue
      for (let k = 0; k < 70; k++) { const s = (k / 70) * len, j = (hash(k + Math.floor(t * 8) * 3) - 0.5) * 3; ctx.fillStyle = `rgba(110,170,255,${0.7 * (1 - k / 70)})`; ctx.fillRect(px + ux * s + -uy * j, py + uy * s + ux * j, 2, 2); }
      // dust tail: curved, yellow-white
      for (let k = 0; k < 90; k++) { const u = k / 90, s = u * len * 0.8; const bx = px + ux * s - (vx / vl) * len * 0.45 * u * u, by = py + uy * s - (vy / vl) * len * 0.45 * u * u; const j = (hash(k * 3 + 5) - 0.5) * (2 + 14 * u); ctx.fillStyle = `rgba(250,225,170,${0.55 * (1 - u)})`; ctx.fillRect(bx + -uy * j, by + ux * j, 2.5, 2.5); }
    }
    circle(ctx, px, py, 3, "#fff"); circle(ctx, px, py, 8 * (0.3 + vis), `rgba(200,230,255,${0.25 * vis})`);
    arrow(ctx, cx + 14, cy, cx + 44, cy, "rgba(255,210,122,0.8)", 1.5);
    label(ctx, "solar wind & light push outward", cx + 48, cy - 8, "#ffd27a", 9);
    label(ctx, vis > 0.2 ? "ion tail (blue, straight)  ·  dust tail (yellow, curved)" : "far from the Sun: no tail, ices frozen", W / 2, H - 14, "#e7e2d6", 11, "center");
    void rAU;
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <div className="grid grid-cols-2 gap-1.5"><Stat k="Ion (plasma) tail" v="gas ions, glows blue, dragged straight back by the solar wind" /><Stat k="Dust tail" v="grains, reflect sunlight yellow-white, curve along the orbit" /></div>
      <Note>Both tails point away from the Sun, not behind the comet's motion, so on the way out the comet flies tail-first. Tails switch on within ~3 AU as ices sublimate and are brightest near perihelion. A nucleus a few km across can grow tails over 100 million km long.</Note>
      <Approx>Schematic: eccentric orbit (e = 0.92) with tail length scaled by distance; dust curvature is a simple curve, not a dynamical (β-dependent syndyne) calculation.</Approx>
    </ViewShell>
  );
}
function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, c: string, w: number) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }

const NM = 40;
function Shower() {
  const particles = useMemo(() => ({ mx: new Float32Array(NM), my: new Float32Array(NM), mage: new Float32Array(NM).fill(1), mlen: new Float32Array(NM), key: "" }), []);
  const { mx, my, mage, mlen } = particles;
  const now = useMemo(() => new Date(), []);
  const [id, setId] = useState("gem");
  const s = SHOWERS.find((x) => x.id === id)!;
  const doy0 = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000);
  const [doy, setDoy] = useState(doy0);
  const peakDoy = Math.floor((Date.UTC(2026, s.peak[0] - 1, s.peak[1]) - Date.UTC(2026, 0, 0)) / 86400000);
  let dd = Math.abs(doy - peakDoy); dd = Math.min(dd, 365 - dd);
  const sigma = s.id === "quad" ? 0.6 : 2.2;
  const rate = s.zhr * Math.exp(-(dd * dd) / (2 * sigma * sigma));
  const draw: DrawFn = (ctx, W, H, t, dt) => {
    stars(ctx, W, H, 30);
    const cx = W * 0.5, cy = H * 0.3, R = Math.min(W * 0.28, H * 0.22);
    ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); circle(ctx, cx, cy, 6, "#ffd27a");
    // debris stream: elongated orbit crossing Earth's orbit at the peak position
    const pa = ((peakDoy - 80) / 365) * Math.PI * 2; const ang = pa;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.fillStyle = "rgba(250,225,170,0.5)";
    for (let k = 0; k < 120; k++) { const u = (k / 120) * Math.PI * 2; const sx = R * 1.0 + Math.cos(u) * R * 1.5, sy = Math.sin(u) * R * 0.55; ctx.fillRect(sx + (hash(k) - 0.5) * 5 - R * 0.0, sy + (hash(k + 9) - 0.5) * 5, 1.5, 1.5); }
    ctx.restore();
    const ea = ((doy - 80) / 365) * Math.PI * 2; circle(ctx, cx + Math.cos(ea) * R, cy + Math.sin(ea) * R, 5, "#3f7fcf");
    label(ctx, "Earth's orbit & the comet's dust trail (schematic)", cx, cy - R - 12, "#8d948c", 10, "center");
    // sky dome with radiant
    const sy0 = H * 0.58, sh = H * 0.4; ctx.fillStyle = "rgba(10,18,30,0.9)"; ctx.fillRect(10, sy0, W - 20, sh); ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.strokeRect(10, sy0, W - 20, sh);
    const rx = W * 0.5, ry = sy0 + sh * 0.35; circle(ctx, rx, ry, 3, "#e3a445"); label(ctx, "radiant", rx + 6, ry - 8, "#e3a445", 9);
    for (let i = 0; i < 40; i++) ctx.fillRect(10 + hash(i + 3) * (W - 20), sy0 + hash(i + 77) * sh, 1.2, 1.2);
    const key = `${id}|${doy}|${W}|${H}`;
    if (particles.key !== key) { particles.key = key; mage.fill(1); }
    const spawn = (rate / 60) * dt * 0.6 + (rate > 0 ? 0 : 0); // sim ZHR scaled down: 1 meteor per ~ 60/ZHR minute -> accelerate
    let n = spawn * 20; while (n > 0) { if (hash(t * 91.7 + n) < Math.min(1, n)) { for (let i = 0; i < NM; i++) if (mage[i] >= 1) { const a2 = hash(t * 13 + i) * Math.PI * 2; mx[i] = rx + Math.cos(a2) * 8; my[i] = ry + Math.sin(a2) * 8; mage[i] = 0; mlen[i] = a2; break; } } n -= 1; }
    for (let i = 0; i < NM; i++) if (mage[i] < 1) { mage[i] = Math.min(1, mage[i] + dt * 1.6); const a2 = mlen[i], d = mage[i] * Math.min(W, sh) * 0.5; const x = mx[i] + Math.cos(a2) * d, y = my[i] + Math.sin(a2) * d; ctx.strokeStyle = `rgba(255,255,255,${1 - mage[i]})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a2) * 22 * mage[i], y - Math.sin(a2) * 22 * mage[i]); ctx.stroke(); }
    label(ctx, "sky view: meteors streak away from one radiant point", W / 2, sy0 + sh - 10, "#8d948c", 10, "center");
  };
  const d2p = daysToPeak(s, now);
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <Chips value={id} onChange={(v) => { setId(v); const sh = SHOWERS.find((x) => x.id === v)!; setDoy(Math.floor((Date.UTC(2026, sh.peak[0] - 1, sh.peak[1]) - Date.UTC(2026, 0, 0)) / 86400000)); }} items={SHOWERS.map((x) => ({ id: x.id, label: x.name }))} />
      <Slider label="Day of year" value={doy} min={1} max={365} onChange={setDoy} show={`day ${doy} · ~${rate.toFixed(0)} per hour (ideal sky)`} />
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Parent" v={s.parent} /><Stat k="Peak ZHR · speed" v={`~${s.zhr}/h · ${s.speedKms} km/s`} /><Stat k="Next peak" v={`in ${d2p} days (~${s.peak[1]}/${s.peak[0]})`} /></div>
      <Note>{s.note} Grains (mostly sand-sized) burn up 70-100 km high. The meteors seem to diverge from one point only because their paths are parallel: a perspective effect.</Note>
      <Approx>ZHR = hourly rate for one observer under perfect dark skies with the radiant overhead; actual counts are usually several times lower. Peak dates and rates are typical values and shift by a day or so; the trail drawing is schematic and the animation shows far fewer meteors than the rate suggests.</Approx>
    </ViewShell>
  );
}

const NB = 700;
const ba = new Float32Array(NB), bph = new Float32Array(NB);
for (let i = 0; i < NB; i++) { let a = 2.1 + hash(i) * 1.3; for (const g of [2.5, 2.82, 3.27]) if (Math.abs(a - g) < 0.035) a += 0.09 * (hash(i + 5) > 0.5 ? 1 : -1); ba[i] = a; bph[i] = hash(i + 400) * Math.PI * 2; }
const TYPES = [{ n: "Ordinary chondrites", p: 80, c: "#8a7968" }, { n: "Achondrites (incl. Moon/Mars/Vesta)", p: 8, c: "#c4623a" }, { n: "Carbonaceous chondrites", p: 5, c: "#4a4036" }, { n: "Irons", p: 5, c: "#9aa3ad" }, { n: "Stony-irons & other", p: 2, c: "#d9a14a" }];
function Meteorites() {
  const draw: DrawFn = (ctx, W, H, t) => {
    const cx = W / 2, cy = H * 0.48, U = Math.min(W, H * 0.9) / 2 / 3.6;
    for (const [a, c, n] of [[0.39, "#9b948b", ""], [0.72, "#e3c07a", ""], [1, "#3f7fcf", "Earth"], [1.52, "#c4623a", "Mars"], [5.2, "#d8a46a", ""]] as [number, string, string][]) { ctx.strokeStyle = "rgba(141,148,140,0.3)"; ctx.beginPath(); ctx.arc(cx, cy, a * U, 0, Math.PI * 2); ctx.stroke(); if (a <= 1.52) { const an = t * 0.5 / Math.pow(a, 1.5); circle(ctx, cx + Math.cos(an) * a * U, cy + Math.sin(an) * a * U, 3.5, c); if (n) label(ctx, n, cx + Math.cos(an) * a * U + 6, cy + Math.sin(an) * a * U - 8, "#8d948c", 9); } }
    circle(ctx, cx, cy, 6, "#ffd27a");
    for (const g of [2.5, 2.82, 3.27]) { ctx.strokeStyle = "rgba(227,106,74,0.35)"; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.arc(cx, cy, g * U, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = "rgba(200,190,170,0.8)";
    for (let i = 0; i < NB; i++) { const an = bph[i] + (t * 0.5) / Math.pow(ba[i], 1.5); ctx.fillRect(cx + Math.cos(an) * ba[i] * U, cy + Math.sin(an) * ba[i] * U, 1.6, 1.6); }
    label(ctx, "3:1 Kirkwood gap (2.5 AU)", cx + 2.5 * U * 0.72, cy - 2.5 * U * 0.72 - 6, "#e36a4a", 9);
    // escape orbit: resonance pumps eccentricity until the orbit crosses Earth's
    const e = 0.08 + 0.72 * ((t * 0.08) % 1), a = 2.5, b = a * Math.sqrt(1 - e * e);
    ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx - a * e * U, cy, a * U, b * U, 0, 0, Math.PI * 2); ctx.stroke();
    label(ctx, `resonance pumps eccentricity: e = ${e.toFixed(2)} → crosses Earth's orbit`, W / 2, H - 14, "#e3a445", 11, "center");
    const barY = 12; let x = 12; for (const ty of TYPES) { const w = (ty.p / 100) * (W - 24); ctx.fillStyle = ty.c; ctx.fillRect(x, barY, w, 8); x += w; }
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <div className="flex h-4 overflow-hidden rounded">{TYPES.map((t) => <div key={t.n} title={`${t.n} ~${t.p}%`} style={{ width: `${t.p}%`, background: t.c }} />)}</div>
      <div className="flex flex-wrap gap-x-3 text-[11px] text-muted">{TYPES.map((t) => <span key={t.n}>{t.n} ~{t.p}%</span>)}</div>
      <Note>Almost all meteorites are chips of main-belt asteroids. Collisions make fragments; orbital resonances with Jupiter (the 3:1 gap at 2.5 AU) and the Yarkovsky thermal push feed them into Earth-crossing orbits within ~10 million years. A few hundred are Moon or Mars rocks launched by impacts, and irons are cores of shattered planetesimals.</Note>
      <Approx>Fractions are approximate shares of observed falls (ordinary chondrites ~80-85%). Belt dots (700) and gaps are schematic, orbital speeds are scaled and the 'pumped' ellipse illustrates the idea rather than integrating real chaotic orbits.</Approx>
    </ViewShell>
  );
}

function Life() {
  const [p, setP] = useState({ R: 1.5, fp: 1, ne: 0.2, fl: 0.1, fi: 0.1, fc: 0.1, L: 1000 });
  const n = drake(p);
  const lg = (k: keyof typeof p, label2: string, min: number, max: number, fmt?: (v: number) => string) => (
    <Slider key={k} label={label2} value={Math.log10(p[k])} min={min} max={max} step={0.05} onChange={(v) => setP({ ...p, [k]: Math.pow(10, v) })} show={fmt ? fmt(p[k]) : fmtSci(p[k])} />
  );
  return (
    <div className="h-full overflow-y-auto p-3 text-sm">
      <div className="mx-auto max-w-2xl space-y-3">
        <div className="rounded-xl border border-border bg-surface-2 p-3">
          <div className="font-medium">Drake equation: N = R* · fp · nₑ · fl · fi · fc · L</div>
          {lg("R", "R*: new stars per year in the Galaxy", -0.3, 1.5)}{lg("fp", "fp: fraction of stars with planets", -1, 0)}{lg("ne", "nₑ: habitable planets per system", -2, 1)}
          {lg("fl", "fl: fraction where life starts", -10, 0)}{lg("fi", "fi: fraction developing intelligence", -6, 0)}{lg("fc", "fc: fraction that communicate", -3, 0)}{lg("L", "L: years a civilisation transmits", 1, 9, (v) => `${fmtSci(v, 0)} yr`)}
          <div className="mt-2 grid grid-cols-2 gap-1.5"><div className="rounded-lg border border-border px-2 py-1"><div className="text-[10px] uppercase text-muted">N (civilisations now)</div><div className="text-base">{fmtSci(n)}</div></div><div className="rounded-lg border border-border px-2 py-1"><div className="text-[10px] uppercase text-muted">Chance we are alone (Poisson)</div><div className="text-base">{(probAlone(n) * 100).toFixed(probAlone(n) > 0.01 ? 1 : 4)}%</div></div></div>
          <p className="mt-2 text-xs text-muted">The first three factors are now measured (exoplanets are common); the last four are guesses with no data. N can be below 1 or in the millions: the equation organises ignorance, it does not predict.</p>
        </div>
        <div className="font-medium">Extremophiles: how tough is life?</div>
        <div className="space-y-1.5">{EXTREMOPHILES.map((e) => (<div key={e.id} className="rounded-lg border border-border bg-surface-2 p-2 text-xs"><div className="font-medium text-sm">{e.name} <span className="text-muted">· {e.domain}</span></div><div>{e.limit}</div><div className="text-muted">Found: {e.where}. Relevance: {e.relevance}</div></div>))}</div>
        <div className="font-medium">Biosignatures: what would count as evidence?</div>
        <div className="space-y-1.5">{BIOSIGNATURES.map((b) => (<div key={b.name} className="rounded-lg border border-border bg-surface-2 p-2 text-xs"><div className="font-medium text-sm">{b.name}</div><div className="text-muted">{b.note}</div></div>))}</div>
        <Approx>Drake factors are illustrative; biosignature claims are listed with their contested status as of 2025. No extraterrestrial life has been confirmed.</Approx>
      </div>
    </div>
  );
}
