import { makeChirp } from "@/modules/cosmos/gw";
import { rng } from "@/modules/cosmos/rng";
import { drawGalaxy } from "./sprites";

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const sm = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const VARIANTS: Record<string, string[]> = {
  pulsar: ["Crab (33 ms)", "B1919+21 (1.337 s)", "Millisecond (716 Hz)"],
  grb: ["Long (collapsar)", "Short (merger)"],
  smbh: ["Sgr A*", "M87*"],
};
export const CAPTIONS: Record<string, (v: number) => string> = {
  quasar: () => "Artist's concept. Disc, corona and jets are drawn schematically; real quasars are unresolved points of light.",
  blazar: () => "Jet aimed nearly at us: relativistic beaming brightens and speeds up the variability. Schematic.",
  pulsar: (v) => ["Shown slowed ~27×: the real Crab pulsar flashes 30 times a second.", "Shown in real time: the first pulsar found (1967), period 1.337 s.", "Shown slowed ~350×: it really spins 716 times a second, the fastest known."][v] ?? "",
  magnetar: () => "Twisted 10¹⁴–10¹⁵ gauss field lines; a crust starquake triggers a flare. Schematic.",
  grb: (v) => (v ? "Short burst (<2 s): two neutron stars merge and launch a jet." : "Long burst (>2 s): a massive star's core collapses and a jet punches out of it."),
  kilonova: () => "Neutron-star merger: blue early ejecta fade to red as heavy r-process elements (gold, platinum) form. Colours schematic.",
  merger: () => "Spacetime ripples carry energy away: the orbit shrinks, the pitch rises (a chirp), then the merged hole 'rings down'. Orbit speed and ripple size not to scale.",
  smbh: (v) => (v ? "M87*: ring brighter on one side from Doppler beaming (EHT 2019). Schematic, not the EHT data." : "Sgr A* with the star S2 (16-year orbit, shown sped up). EHT imaged the real ring in 2022; this is schematic."),
  hoag: () => "A ring galaxy. Through the gap you can see a more distant galaxy. Looks schematic.",
  bullet: () => "Blue: where lensing says the mass is. Pink: hot X-ray gas, slowed by the collision. The mass sits with the galaxies, not the gas.",
};

let bg: Float32Array | null = null;
function stars(c: C, w: number, h: number, a = 1) {
  if (!bg) {
    const r = rng(99);
    bg = new Float32Array(300);
    for (let i = 0; i < 300; i += 3) {
      bg[i] = r.next();
      bg[i + 1] = r.next();
      bg[i + 2] = 0.2 + r.next() * 0.6;
    }
  }
  for (let i = 0; i < 300; i += 3) {
    c.fillStyle = `rgba(220,230,255,${bg[i + 2] * a})`;
    c.fillRect(bg[i] * w, bg[i + 1] * h, 1.2, 1.2);
  }
}
function glow(c: C, x: number, y: number, r: number, col: string, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.globalAlpha = a;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

function disc(c: C, cx: number, cy: number, u: number, t: number, tilt: number, inner: number, outer: number, rot: number) {
  for (let i = 0; i < 16; i++) {
    const f = i / 15;
    const r = (inner + (outer - inner) * f) * u;
    const col = `hsl(${40 - 28 * f}, ${90 - 10 * f}%, ${88 - 38 * f}%)`;
    c.strokeStyle = col;
    c.globalAlpha = 0.55 - 0.35 * f;
    c.lineWidth = Math.max(1, u * 0.025);
    c.setLineDash([u * 0.35, u * 0.12]);
    c.lineDashOffset = -t * u * (1.6 - f) * rot;
    c.beginPath();
    c.ellipse(cx, cy, r, r * tilt, 0, 0, TAU);
    c.stroke();
  }
  c.setLineDash([]);
  c.globalAlpha = 1;
}

function quasar(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h);
  c.globalCompositeOperation = "lighter";
  glow(c, cx, cy, u * 0.95, "rgba(255,190,120,0.22)");
  for (const s of [-1, 1]) {
    const g = c.createLinearGradient(cx, cy, cx, cy + s * u * 0.95);
    g.addColorStop(0, "rgba(160,200,255,0.9)");
    g.addColorStop(1, "rgba(100,140,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx - u * 0.03, cy);
    c.lineTo(cx + u * 0.03, cy);
    c.lineTo(cx + u * (0.1 + 0.02 * Math.sin(t * 3)), cy + s * u * 0.95);
    c.lineTo(cx - u * 0.1, cy + s * u * 0.95);
    c.fill();
  }
  disc(c, cx, cy, u, t, 0.3, 0.14, 0.62, 1);
  glow(c, cx, cy, u * 0.3, "rgba(255,255,255,0.95)", 0.8 + 0.2 * Math.sin(t * 5));
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#000";
  c.beginPath();
  c.arc(cx, cy, u * 0.07, 0, TAU);
  c.fill();
}

function blazar(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h);
  c.globalCompositeOperation = "lighter";
  drawGalaxy(c, "elliptical", cx, cy, u * 1.5, 1, 0, 0.55);
  for (let k = 0; k < 6; k++) {
    const p = ((t * 0.5 + k / 6) % 1);
    c.strokeStyle = `rgba(150,190,255,${0.5 * (1 - p)})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, u * (0.1 + p * 0.8), 0, TAU);
    c.stroke();
  }
  glow(c, cx, cy, u * (0.5 + 0.08 * Math.sin(t * 7)), "rgba(180,210,255,0.95)");
  glow(c, cx, cy, u * 0.14, "rgba(255,255,255,1)");
  // a neutrino streaking toward the observer (IceCube-style)
  const p = (t * 0.4) % 1;
  c.strokeStyle = "rgba(255,220,120,0.9)";
  c.lineWidth = 1.5;
  c.setLineDash([4, 5]);
  c.beginPath();
  c.moveTo(cx, cy);
  c.lineTo(cx + u * 0.9 * p, cy + u * 0.55 * p);
  c.stroke();
  c.setLineDash([]);
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "rgba(255,220,120,1)";
  c.font = "14px sans-serif";
  c.fillText("ν", cx + u * 0.9 * p + 4, cy + u * 0.55 * p + 4);
}

function pulsar(c: C, w: number, h: number, t: number, vr: number) {
  const cx = w / 2, cy = h * 0.42, u = Math.min(w, h * 0.8) / 2;
  const period = [0.9, 1.337, 0.5][vr] ?? 1;
  stars(c, w, h);
  const ang = (t / period) * TAU + 0.5;
  c.globalCompositeOperation = "lighter";
  for (const s of [0, 1]) {
    const a = ang + s * Math.PI;
    const g = c.createLinearGradient(cx, cy, cx + Math.cos(a) * u * 1.2, cy + Math.sin(a) * u * 0.5);
    g.addColorStop(0, "rgba(120,200,255,0.85)");
    g.addColorStop(1, "rgba(120,200,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a - 0.12) * u * 1.2, cy + Math.sin(a - 0.12) * u * 0.5);
    c.lineTo(cx + Math.cos(a + 0.12) * u * 1.2, cy + Math.sin(a + 0.12) * u * 0.5);
    c.fill();
  }
  glow(c, cx, cy, u * 0.3, "rgba(160,210,255,0.9)");
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#cfe6ff";
  c.beginPath();
  c.arc(cx, cy, u * 0.07, 0, TAU);
  c.fill();
  // pulse train: a pulse when a beam sweeps across the observer (the right-hand side)
  const gy = h * 0.88, gh = h * 0.1;
  c.strokeStyle = "rgba(120,200,255,0.9)";
  c.lineWidth = 1.5;
  c.beginPath();
  const win = period * 4;
  for (let x = 0; x <= w; x += 2) {
    const tt = t - win * (1 - x / w);
    const a = (tt / period) * TAU + 0.5;
    const cosv = Math.cos(a);
    const s = Math.exp(-Math.pow(Math.min(Math.abs(cosv - 1), Math.abs(cosv + 1)), 2) / 0.004);
    const y = gy - s * gh;
    if (x === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.fillStyle = "rgba(180,190,200,0.8)";
  c.font = "11px sans-serif";
  c.fillText("signal at Earth", 8, gy + 14);
}

function magnetar(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h);
  const cyc = (t % 7) / 7;
  const flare = sm(0.7, 0.74, cyc) * (1 - sm(0.74, 0.95, cyc));
  c.globalCompositeOperation = "lighter";
  for (let k = 1; k <= 6; k++) {
    const L = (0.35 + k * 0.16) * u;
    for (const s of [-1, 1]) {
      c.strokeStyle = `rgba(${200 + flare * 55},${90 + flare * 120},255,${0.5 - k * 0.05 + flare * 0.3})`;
      c.lineWidth = 1.4;
      c.beginPath();
      for (let i = 0; i <= 60; i++) {
        const th = (i / 60) * Math.PI;
        const r = L * Math.sin(th) * Math.sin(th);
        const wob = Math.sin(th * 3 + t * 2 + k) * 0.05 * u * (1 + flare * 3);
        const x = cx + s * (r * Math.sin(th) + wob);
        const y = cy - r * Math.cos(th) * 1.2;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
  }
  glow(c, cx, cy, u * 0.25, "rgba(255,140,220,0.9)");
  if (flare > 0.01) {
    const r = u * (0.2 + 1.3 * sm(0.72, 0.95, cyc));
    c.strokeStyle = `rgba(255,255,255,${flare})`;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(cx, cy, r, 0, TAU);
    c.stroke();
    glow(c, cx, cy, u * 0.7, "rgba(255,255,255,0.8)", flare);
  }
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#f4dcff";
  c.beginPath();
  c.arc(cx, cy, u * 0.06, 0, TAU);
  c.fill();
}

function grb(c: C, w: number, h: number, t: number, vr: number) {
  const cx = w / 2, cy = h * 0.46, u = Math.min(w, h * 0.9) / 2;
  stars(c, w, h);
  const cyc = (t % 7) / 7;
  c.globalCompositeOperation = "lighter";
  if (cyc < 0.3) {
    const p = cyc / 0.3;
    if (vr === 0) {
      glow(c, cx, cy, u * (0.5 - 0.35 * p), "rgba(255,180,120,0.8)");
    } else {
      for (const s of [-1, 1]) glow(c, cx + s * u * 0.3 * (1 - p), cy, u * 0.14, "rgba(160,200,255,0.9)");
    }
  } else {
    const p = (cyc - 0.3) / 0.7;
    for (const s of [-1, 1]) {
      const L = u * (0.2 + 1.6 * Math.min(1, p * 1.5));
      const g = c.createLinearGradient(cx, cy, cx, cy + s * L);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.6, "rgba(150,200,255,0.5)");
      g.addColorStop(1, "rgba(120,160,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(cx - u * 0.04, cy);
      c.lineTo(cx + u * 0.04, cy);
      c.lineTo(cx + u * (0.04 + 0.1 * p), cy + s * L);
      c.lineTo(cx - u * (0.04 + 0.1 * p), cy + s * L);
      c.fill();
    }
    glow(c, cx, cy, u * 0.4 * (1 - p * 0.5), "rgba(255,255,255,0.8)", 1 - p);
  }
  c.globalCompositeOperation = "source-over";
  // light curve (seeded spikes). Duration label: long > 2 s, short < 2 s
  const r = rng(vr ? 5 : 3);
  const n = vr ? 3 : 9;
  const pulses: [number, number][] = [];
  for (let i = 0; i < n; i++) pulses.push([0.1 + r.next() * 0.8, 0.3 + r.next() * 0.7]);
  const gy = h * 0.9, gh = h * 0.12;
  c.strokeStyle = "rgba(255,220,160,0.95)";
  c.beginPath();
  for (let x = 0; x <= w; x += 2) {
    const f = x / w;
    let s = 0;
    for (const [pc, a] of pulses) s += a * Math.exp(-Math.pow((f - pc) / (vr ? 0.02 : 0.015), 2));
    const y = gy - Math.min(1, s) * gh;
    if (x === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.5)";
  c.beginPath();
  c.moveTo(cyc * w, gy - gh);
  c.lineTo(cyc * w, gy);
  c.stroke();
  c.fillStyle = "rgba(180,190,200,0.85)";
  c.font = "11px sans-serif";
  c.fillText(vr ? "gamma-ray brightness, ~0.5 s" : "gamma-ray brightness, ~30 s", 8, gy + 14);
}

const kn = (() => {
  const r = rng(21);
  return Array.from({ length: 140 }, () => ({ a: r.next() * TAU, s: 0.4 + r.next() * 0.6, o: r.next() }));
})();
function kilonova(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h);
  const cyc = (t % 11) / 11;
  c.globalCompositeOperation = "lighter";
  if (cyc < 0.3) {
    const p = cyc / 0.3;
    const rad = u * 0.55 * Math.pow(1 - p, 0.5) + u * 0.06;
    const ph = (1 - Math.pow(1 - p, 0.625)) * 40;
    for (const s of [0, 1]) {
      const a = ph + s * Math.PI;
      glow(c, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.6, u * 0.12, "rgba(170,210,255,1)");
    }
  } else {
    const p = (cyc - 0.3) / 0.7;
    if (p < 0.08) glow(c, cx, cy, u * (0.3 + 4 * p), "rgba(255,255,255,1)", 1 - p / 0.08);
    const R = u * (0.1 + 1.15 * Math.pow(p, 0.6));
    const hue = 215 - 205 * sm(0, 0.8, p);
    for (const k of kn) {
      const rr = R * k.s;
      c.fillStyle = `hsla(${hue + k.o * 25},90%,62%,${0.75 * (1 - p * 0.7)})`;
      c.beginPath();
      c.arc(cx + Math.cos(k.a) * rr, cy + Math.sin(k.a) * rr * 0.8, 1.8 + k.o * 1.8, 0, TAU);
      c.fill();
    }
    glow(c, cx, cy, R, `hsla(${hue},90%,55%,0.35)`);
    if (p > 0.55) {
      c.globalCompositeOperation = "source-over";
      c.fillStyle = `rgba(255,214,120,${sm(0.55, 0.8, p)})`;
      c.font = "bold 13px sans-serif";
      c.fillText("Au  Pt  U …", cx + u * 0.15, cy - R * 0.5);
    }
  }
  c.globalCompositeOperation = "source-over";
}

const WAVE = makeChirp();
function merger(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h * 0.4, u = Math.min(w, h * 0.8) / 2;
  stars(c, w, h, 0.6);
  const L = 6.5;
  const p = (t % L) / L;
  const insp = 0.72;
  let r = 0, phase = 0, ring = 0;
  if (p < insp) {
    const q = 1 - p / insp;
    r = u * (0.05 + 0.5 * Math.pow(q, 0.25));
    phase = 60 * (1 - Math.pow(q, 0.625));
  } else {
    ring = 1 - (p - insp) / (1 - insp);
  }
  // spacetime ripples
  c.globalCompositeOperation = "lighter";
  const amp = p < insp ? 0.15 + 0.6 * sm(0, insp, p) : 0.75 * ring;
  for (let k = 0; k < 7; k++) {
    const q = ((t * 0.5 + k / 7) % 1);
    c.strokeStyle = `rgba(120,170,255,${amp * (1 - q) * 0.55})`;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, u * (0.2 + q * 0.95), 0, TAU);
    c.stroke();
  }
  c.globalCompositeOperation = "source-over";
  const draw = (x: number, y: number, rad: number) => {
    glow(c, x, y, rad * 2.6, "rgba(255,170,90,0.55)");
    c.fillStyle = "#000";
    c.beginPath();
    c.arc(x, y, rad, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(255,210,150,0.9)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, y, rad * 1.25, 0, TAU);
    c.stroke();
  };
  if (p < insp) {
    draw(cx + Math.cos(phase) * r * 0.8, cy + Math.sin(phase) * r * 0.5, u * 0.09);
    draw(cx - Math.cos(phase) * r * 0.8, cy - Math.sin(phase) * r * 0.5, u * 0.075);
  } else draw(cx, cy, u * 0.12 + u * 0.01 * Math.sin(t * 30) * ring);
  // waveform with cursor
  const gy = h * 0.86, gh = h * 0.1;
  const n = WAVE.t.length;
  const cur = Math.floor(Math.min(1, p / insp) * (WAVE.mergeIndex + 40));
  c.strokeStyle = "rgba(140,190,255,0.35)";
  c.beginPath();
  for (let i = 0; i < n; i += 2) {
    const x = (i / n) * w;
    const y = gy - WAVE.h[i] * gh;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.strokeStyle = "rgba(190,225,255,1)";
  c.lineWidth = 1.8;
  c.beginPath();
  for (let i = 0; i < Math.min(cur, n); i += 2) {
    const x = (i / n) * w;
    const y = gy - WAVE.h[i] * gh;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.lineWidth = 1;
  c.fillStyle = "rgba(190,200,210,0.9)";
  c.font = "11px sans-serif";
  const f = WAVE.f[Math.min(cur, n - 1)];
  c.fillText(`gravitational-wave strain · ${f.toFixed(0)} Hz`, 8, gy + 18 + gh * 0.35);
}

function smbh(c: C, w: number, h: number, t: number, vr: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h, 0.5);
  c.globalCompositeOperation = "lighter";
  const beam = vr ? -Math.PI / 2 + 0.2 : -Math.PI / 2 + 0.9;
  const R = u * 0.42;
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    const I = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(a - beam - Math.PI), 1.6) * (vr ? 1 : 0.6);
    c.strokeStyle = `rgba(255,${150 + I * 70},${80 + I * 60},${I * 0.9})`;
    c.lineWidth = u * 0.12;
    c.beginPath();
    c.arc(cx, cy, R, a, a + TAU / 120 + 0.02);
    c.stroke();
  }
  glow(c, cx, cy, u * 0.8, "rgba(255,140,60,0.25)");
  c.strokeStyle = "rgba(255,240,210,0.7)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(cx, cy, R * 0.82, 0, TAU);
  c.stroke();
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#000";
  c.beginPath();
  c.arc(cx, cy, R * 0.8, 0, TAU);
  c.fill();
  if (vr === 0) {
    const a = t * 0.9;
    const e = 0.88;
    const rr = (u * 0.95 * (1 - e * e)) / (1 + e * Math.cos(a));
    const x = cx + rr * Math.cos(a + 0.6) * 0.9 - u * 0.02;
    const y = cy + rr * Math.sin(a + 0.6) * 0.6;
    c.strokeStyle = "rgba(140,180,255,0.3)";
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= 90; i++) {
      const th = (i / 90) * TAU;
      const r2 = (u * 0.95 * (1 - e * e)) / (1 + e * Math.cos(th));
      const px = cx + r2 * Math.cos(th + 0.6) * 0.9 - u * 0.02;
      const py = cy + r2 * Math.sin(th + 0.6) * 0.6;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
    glow(c, x, y, 9, "rgba(170,210,255,1)");
    c.fillStyle = "#cfe6ff";
    c.fillRect(x - 1.5, y - 1.5, 3, 3);
  } else {
    const g = c.createLinearGradient(cx, cy, cx + u * 0.9, cy - u * 0.6);
    g.addColorStop(0, "rgba(150,190,255,0.5)");
    g.addColorStop(1, "rgba(150,190,255,0)");
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = g;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(cx + R, cy - R * 0.5);
    c.lineTo(cx + u * 1.1, cy - u * 0.75);
    c.stroke();
    c.globalCompositeOperation = "source-over";
  }
}

function hoag(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h, 0.5);
  c.globalCompositeOperation = "lighter";
  drawGalaxy(c, "ring", cx, cy, u * 1.9, 1, t * 0.03);
  c.globalCompositeOperation = "source-over";
  drawGalaxy(c, "spiral", cx + u * 0.5, cy - u * 0.42, u * 0.2, 0.5, 0.7, 0.9); // a background galaxy visible in the gap
}

function bullet(c: C, w: number, h: number, t: number) {
  const cx = w / 2, cy = h / 2, u = Math.min(w, h) / 2;
  stars(c, w, h, 0.4);
  const cyc = (t % 12) / 12;
  const sep = u * (0.95 - 0.55 * sm(0, 0.35, cyc) + 0.7 * sm(0.35, 0.95, cyc));
  const lag = sm(0.38, 0.6, cyc) * 0.7;
  const r = rng(8);
  c.globalCompositeOperation = "lighter";
  for (const s of [-1, 1]) {
    const big = s < 0 ? 1 : 0.6;
    const gal = cx + s * sep * (s < 0 ? 0.75 : 1.05) * (cyc > 0.35 ? 1 : 1) * (cyc < 0.35 ? 1 : 1);
    const gas = cx + (s * sep * (s < 0 ? 0.75 : 1.05)) * (1 - lag);
    glow(c, gal, cy, u * 0.6 * big, "rgba(80,120,255,0.55)");
    glow(c, gas, cy, u * 0.38 * big, "rgba(255,70,140,0.75)");
    if (s > 0 && lag > 0.1) {
      c.strokeStyle = `rgba(255,200,230,${lag})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(gas + u * 0.12, cy, u * 0.2, -1.1, 1.1);
      c.stroke();
    }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = "rgba(255,245,220,0.85)";
      c.fillRect(gal + r.gauss() * u * 0.12 * big, cy + r.gauss() * u * 0.1 * big, 1.6, 1.6);
    }
  }
  c.globalCompositeOperation = "source-over";
}

export type ExoticId = "quasar" | "blazar" | "pulsar" | "magnetar" | "grb" | "kilonova" | "merger" | "smbh" | "hoag" | "bullet";
export function drawExotic(id: string, c: C, w: number, h: number, t: number, vr: number) {
  c.fillStyle = "#02030a";
  c.fillRect(0, 0, w, h);
  switch (id) {
    case "quasar": return quasar(c, w, h, t);
    case "blazar": return blazar(c, w, h, t);
    case "pulsar": return pulsar(c, w, h, t, vr);
    case "magnetar": return magnetar(c, w, h, t);
    case "grb": return grb(c, w, h, t, vr);
    case "kilonova": return kilonova(c, w, h, t);
    case "merger": return merger(c, w, h, t);
    case "smbh": return smbh(c, w, h, t, vr);
    case "hoag": return hoag(c, w, h, t);
    case "bullet": return bullet(c, w, h, t);
  }
}
