import { useMemo, useState } from "react";
import { WORLDS, worldById, worldGravity, worldEscapeKms, rotationLabel, type World } from "@/modules/planetsci/data";
import { seasonCurve } from "@/modules/planetsci/physics";
import { Stage, ViewShell, Chips, Slider, Stat, Note, Approx, Btn, label, circle, stars, hash, type DrawFn } from "./ui";

type Mode = "cutaway" | "compare" | "spin" | "ocean";
const MODES: { id: Mode; label: string }[] = [{ id: "cutaway", label: "Cutaway" }, { id: "compare", label: "Gravity & escape" }, { id: "spin", label: "Day, tilt, seasons" }, { id: "ocean", label: "Ocean worlds" }];

export function WorldsView() {
  const [mode, setMode] = useState<Mode>("cutaway");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 p-2"><Chips value={mode} onChange={setMode} items={MODES} /></div>
      <div className="min-h-0 flex-1">
        {mode === "cutaway" ? <Cutaway /> : mode === "compare" ? <Compare /> : mode === "spin" ? <Spin /> : <Oceans />}
      </div>
    </div>
  );
}

function WorldChips({ id, onChange }: { id: string; onChange: (s: string) => void }) {
  return <Chips value={id} onChange={onChange} items={WORLDS.map((w) => ({ id: w.id, label: w.name }))} />;
}

/* dipole field lines in the meridional plane; axis tilted by `tilt` rad and the dipole centre offset by `off` (radii) */
function fieldLines(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, tilt: number, off: number, color: string, dashed: boolean, t: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.translate(0, -off * R);
  ctx.strokeStyle = color; ctx.lineWidth = 1.2;
  ctx.setLineDash(dashed ? [4, 5] : []);
  ctx.lineDashOffset = -t * 12;
  for (const L of [1.7, 2.6, 4, 6]) {
    const th0 = Math.asin(Math.sqrt(1 / L));
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let k = 0; k <= 28; k++) {
        const th = th0 + ((Math.PI - 2 * th0) * k) / 28;
        const r = L * Math.pow(Math.sin(th), 2) * R;
        const x = side * r * Math.sin(th), y = -r * Math.cos(th);
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBands(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, w: World, phase: number) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = w.color; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  if (w.fluid) {
    for (let i = -6; i <= 6; i++) {
      ctx.fillStyle = `rgba(${w.id === "neptune" ? "30,50,120" : "120,80,40"},${0.12 + 0.1 * hash(i + w.radiusKm)})`;
      ctx.fillRect(cx - R, cy + (i / 6.5) * R - R * 0.04, 2 * R, R * 0.09);
    }
  } else {
    for (let i = 0; i < 14; i++) circle(ctx, cx + ((hash(i) * 2 - 1) * R * 0.8 + phase * 0) , cy + (hash(i + 40) * 2 - 1) * R * 0.8, R * (0.05 + 0.08 * hash(i + 80)), "rgba(0,0,0,0.13)");
  }
  ctx.restore();
}

function Cutaway() {
  const [id, setId] = useState("earth");
  const [field, setField] = useState(true);
  const w = worldById(id);
  const draw: DrawFn = (ctx, W, H, t) => {
    stars(ctx, W, H);
    const R = Math.min(W, H) * 0.3, cx = W / 2, cy = H / 2;
    if (field && w.field !== "none") {
      const tilt = w.id === "neptune" ? 0.82 : w.id === "earth" || w.id === "jupiter" ? 0.18 : 0;
      const off = w.id === "neptune" ? 0.55 : w.id === "mercury" ? 0.2 : 0;
      const k = w.field === "weak" ? 0.55 : 1;
      fieldLines(ctx, cx, cy, R * k * (w.fluid ? 0.9 : 1), tilt, off, w.field === "induced" ? "rgba(160,200,255,0.4)" : "rgba(120,190,255,0.5)", w.field === "induced", t);
    }
    drawBands(ctx, cx, cy, R, w, t);
    // wedge cutaway (top-right quadrant)
    ctx.save();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R + 1, -Math.PI / 2, 0); ctx.closePath(); ctx.clip();
    ctx.fillStyle = "#07090c"; ctx.fillRect(cx, cy - R - 2, R + 2, R + 2);
    for (let i = w.layers.length - 1; i >= 0; i--) {
      const l = w.layers[i];
      const r = Math.max(l.to * R, (i === w.layers.length - 1 ? R : 0));
      circle(ctx, cx, cy, r, l.color);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(231,226,214,0.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy); ctx.lineTo(cx + R, cy); ctx.stroke();
    // layer labels along the wedge
    let prev = 0;
    w.layers.forEach((l, i) => {
      const mid = ((prev + l.to) / 2) * R; prev = l.to;
      const a = -Math.PI / 4 + (i % 2 ? 0.22 : -0.22);
      if (l.to - (i ? w.layers[i - 1].to : 0) > 0.07) label(ctx, String(i + 1), cx + Math.cos(a) * mid, cy + Math.sin(a) * mid, "#111", 11, "center");
    });
    label(ctx, w.name, cx, cy + R + 22, "#e7e2d6", 15, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <WorldChips id={id} onChange={setId} />
      <div className="grid grid-cols-3 gap-1.5">
        <Stat k="Gravity" v={`${worldGravity(w).toFixed(2)} m/s²`} />
        <Stat k="Escape" v={`${worldEscapeKms(w).toFixed(1)} km/s`} />
        <Stat k="Day" v={rotationLabel(w.rotationH)} />
      </div>
      <ol className="space-y-0.5 text-xs">
        {w.layers.map((l, i) => (
          <li key={l.name} className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: l.color }} />{i + 1}. {l.name} <span className="text-muted">to {(l.to * w.radiusKm).toFixed(0)} km</span></li>
        ))}
      </ol>
      <div>
        <div className="mb-1 text-xs text-muted">Atmosphere / exosphere ({w.surface})</div>
        <div className="flex h-4 overflow-hidden rounded">{w.gases.map((g) => <div key={g.name} style={{ width: `${Math.max(g.pct, 1.5)}%`, background: g.color }} title={`${g.name} ${g.pct}%`} />)}</div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted">{w.gases.map((g) => <span key={g.name}>{g.name} {g.pct < 1 ? g.pct : Math.round(g.pct * 10) / 10}%</span>)}</div>
      </div>
      <div className="flex items-center gap-2"><Btn onClick={() => setField((v) => !v)}>{field ? "Hide" : "Show"} magnetic field</Btn><span className="text-xs text-muted capitalize">{w.field === "none" ? "no global field" : w.field}</span></div>
      <Note>{w.fieldNote}</Note>
      <Note>{w.atmNote}</Note>
      <Approx>Layer boundaries are schematic fractions of the radius{w.uncertain ? `; ${w.uncertain}` : ""}. Field lines are an idealised dipole sketch, not a measurement. Data as of 2024, approximate.</Approx>
    </ViewShell>
  );
}

function Compare() {
  const [sel, setSel] = useState("earth");
  const rows = useMemo(() => WORLDS.map((w) => ({ id: w.id, name: w.name, g: worldGravity(w), v: worldEscapeKms(w), color: w.color })), []);
  const draw: DrawFn = (ctx, W, H) => {
    const padL = 64, top = 34, rowH = (H - top - 8) / rows.length;
    label(ctx, "Surface gravity (m/s²), linear", padL, 14, "#8d948c", 11);
    label(ctx, "Escape velocity (km/s), log scale", W / 2 + 10, 14, "#8d948c", 11);
    const mid = W / 2;
    const gMax = 26, bw = mid - padL - 12;
    const lg = (v: number) => Math.log10(v / 1.5) / Math.log10(70 / 1.5);
    const vx0 = mid + 14, vw = W - vx0 - 8;
    for (const tick of [2, 5, 10, 20, 50]) { const x = vx0 + lg(tick) * vw; ctx.fillStyle = "rgba(141,148,140,0.25)"; ctx.fillRect(x, top - 4, 1, rows.length * rowH); label(ctx, String(tick), x, top - 10 + rows.length * rowH + 14, "#8d948c", 9, "center"); }
    rows.forEach((r, i) => {
      const y = top + i * rowH;
      const on = r.id === sel;
      label(ctx, r.name, 6, y + rowH / 2, on ? "#e3a445" : "#e7e2d6", 11);
      ctx.fillStyle = r.color; ctx.globalAlpha = on ? 1 : 0.8;
      ctx.fillRect(padL, y + 3, Math.max(2, (r.g / gMax) * bw), rowH - 6);
      ctx.fillRect(vx0, y + 3, Math.max(2, lg(r.v) * vw), rowH - 6);
      ctx.globalAlpha = 1;
      label(ctx, r.g.toFixed(2), padL + (r.g / gMax) * bw + 4, y + rowH / 2, "#e7e2d6", 10);
      label(ctx, r.v.toFixed(1), Math.min(vx0 + lg(r.v) * vw + 4, W - 28), y + rowH / 2, on || lg(r.v) < 0.8 ? "#e7e2d6" : "#111", 10);
    });
  };
  const w = worldById(sel);
  const g = worldGravity(w);
  return (
    <ViewShell stage={<Stage draw={draw} playing={false} />}>
      <WorldChips id={sel} onChange={setSel} />
      <div className="grid grid-cols-3 gap-1.5">
        <Stat k="Gravity" v={`${(g / 9.80665).toFixed(2)} g`} />
        <Stat k="Escape" v={`${worldEscapeKms(w).toFixed(2)} km/s`} />
        <Stat k="A 70 kg person weighs" v={`${((70 * g) / 9.80665).toFixed(0)} kgf`} />
      </div>
      <Note>Escape speed is √(2GM/R). Low escape speed plus heat lets light gases leak away (Moon, Mercury, Mars). Gas giant values are at the 1-bar level, where there is no solid surface to stand on.</Note>
      <Approx>Computed from mass and radius (rounded fact-sheet values, 2024). Differences of a few % from tabulated numbers come from rounding and rotation.</Approx>
    </ViewShell>
  );
}

function Spin() {
  const [id, setId] = useState("earth");
  const [lat, setLat] = useState(45);
  const [override, setOverride] = useState<number | null>(null);
  const w = worldById(id);
  const tilt = override ?? w.tiltDeg;
  const eff = tilt > 90 ? 180 - tilt : tilt;
  const curve = useMemo(() => seasonCurve(lat, eff, 48), [lat, eff]);
  const draw: DrawFn = (ctx, W, H, t) => {
    stars(ctx, W, H, 40);
    const topH = H * 0.5, R = Math.min(topH * 0.36, W * 0.2), cx = W * 0.28, cy = topH * 0.55;
    const dayVis = 8; // one Earth-day = 8 s on screen
    const phase = ((t / dayVis) * (24 / w.rotationH)) * Math.PI * 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((tilt * Math.PI) / 180);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = w.color; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    for (let i = 0; i < 16; i++) {
      const lon = hash(i) * Math.PI * 2 + phase, la = (hash(i + 30) - 0.5) * 2.2;
      const x = R * Math.cos(la) * Math.sin(lon), z = Math.cos(lon) * Math.cos(la);
      if (z > 0) circle(ctx, x, -R * Math.sin(la), R * 0.12 * (0.4 + z), "rgba(0,0,0,0.2)");
    }
    const g = ctx.createRadialGradient(-R * 0.4, -R * 0.4, R * 0.2, 0, 0, R * 1.2); g.addColorStop(0, "rgba(255,255,255,0.18)"); g.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = g; ctx.fillRect(-R, -R, 2 * R, 2 * R);
    ctx.restore();
    ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 1.5; ctx.save(); ctx.translate(cx, cy); ctx.rotate((tilt * Math.PI) / 180); ctx.beginPath(); ctx.moveTo(0, -R * 1.35); ctx.lineTo(0, R * 1.35); ctx.stroke(); ctx.restore();
    label(ctx, `tilt ${tilt.toFixed(1)}°`, cx, cy + R + 14, "#e3a445", 11, "center");
    const direction = w.rotationH < 0 ? "↻ retrograde" : "↺ prograde";
    if (W < 520) {
      label(ctx, direction, cx, 14, "#e7e2d6", 11, "center");
      label(ctx, `day = ${rotationLabel(Math.abs(w.rotationH))}`, cx, 28, "#e7e2d6", 11, "center");
    } else label(ctx, `${direction} · day = ${rotationLabel(w.rotationH)}`, cx, 14, "#e7e2d6", 11, "center");
    // season chart
    const x0 = W * 0.52, x1 = W - 12, y0 = 28, y1 = topH - 20;
    const max = Math.max(...curve, 50);
    ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 2; ctx.beginPath();
    curve.forEach((v, i) => { const x = x0 + (i / (curve.length - 1)) * (x1 - x0), y = y1 - (v / max) * (y1 - y0 - 4); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
    label(ctx, `Sunlight at ${lat}°N, one year`, x0, 14, "#8d948c", 10);
    label(ctx, "Mar", x0, y1 + 10, "#8d948c", 9); label(ctx, "Sep", (x0 + x1) / 2, y1 + 10, "#8d948c", 9); label(ctx, "Mar", x1 - 8, y1 + 10, "#8d948c", 9);
    // orbit / season sketch bottom
    const oy = topH + (H - topH) * 0.5, orx = Math.min(W * 0.36, 150), ory = orx * 0.32;
    ctx.strokeStyle = "rgba(141,148,140,0.5)"; ctx.beginPath(); ctx.ellipse(W / 2, oy, orx, ory, 0, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, W / 2, oy, 10, "#ffd27a");
    const names = ["Mar eq.", "Jun sol.", "Sep eq.", "Dec sol."];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI;
      const px = W / 2 + Math.cos(a) * orx, py = oy + Math.sin(a) * ory;
      circle(ctx, px, py, 7, w.color);
      ctx.strokeStyle = "#e3a445"; ctx.beginPath(); ctx.moveTo(px - Math.sin((tilt * Math.PI) / 180) * 14 * (eff > 90 ? -1 : 1), py + 12 * Math.cos((tilt * Math.PI) / 180) * 0.8); ctx.lineTo(px + Math.sin((tilt * Math.PI) / 180) * 14, py - 12 * Math.cos((tilt * Math.PI) / 180) * 0.8); ctx.stroke();
      label(ctx, names[k], px, py + (py > oy ? 20 : -16), "#8d948c", 9, "center");
    }
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <WorldChips id={id} onChange={(v) => { setId(v); setOverride(null); }} />
      <Slider label="Latitude (north)" value={lat} min={0} max={85} onChange={setLat} show={`${lat}°`} />
      <Slider label="What-if axial tilt" value={Math.round(tilt)} min={0} max={180} onChange={(v) => setOverride(v)} show={`${Math.round(tilt)}°${override === null ? " (real)" : ""}`} />
      <Note>Seasons come from tilt, not distance. At 0° tilt there are no seasons; at ~98° (Uranus) the poles get more daily sunlight than the equator around solstice. Venus's 177° is nearly "upside down", so its seasons are tiny anyway.</Note>
      <Approx>Daily-mean top-of-atmosphere sunlight for a circular orbit; ignores eccentricity and atmosphere. Day length is the sidereal rotation period (not sunrise-to-sunrise: Venus's solar day is ~117 Earth days). On screen, one Earth day = 8 s.</Approx>
    </ViewShell>
  );
}

type OceanId = "europa" | "enceladus" | "titan";
const OCEANS: Record<OceanId, { name: string; shell: string; ocean: string; note: string; shellPx: number; oceanPx: number; plume: boolean }> = {
  europa: { name: "Europa", shell: "~15-25 km ice", ocean: "~60-150 km deep, salty", note: "Tidal flexing from Jupiter's eccentric orbit heats the interior. Galileo's induced magnetic field implies a conducting ocean. Possible plumes (HST hints) are unconfirmed; Europa Clipper arrives in 2030.", shellPx: 22, oceanPx: 70, plume: false },
  enceladus: { name: "Enceladus", shell: "~5 km (south pole) to ~20-25 km ice", ocean: "~10 km deep, regional to global", note: "Cassini flew through plumes erupting from the 'tiger stripe' fractures: salty water, silica grains (hot vents), organic molecules, H2. Exit speed ~0.4 km/s exceeds its 0.24 km/s escape velocity, so part of it feeds Saturn's E ring.", shellPx: 14, oceanPx: 34, plume: true },
  titan: { name: "Titan", shell: "~50-100 km ice", ocean: "water-ammonia, deep (tens to 100s km)", note: "Cassini's tidal-Love-number measurement implies an ocean below the ice shell. The surface has methane lakes and rain; cryovolcano candidates such as Sotra Patera are debated.", shellPx: 30, oceanPx: 60, plume: false },
};
const PN = 90;

function Oceans() {
  const particles = useMemo(() => ({ px: new Float32Array(PN), py: new Float32Array(PN), pvx: new Float32Array(PN), pvy: new Float32Array(PN), page: new Float32Array(PN), key: "" }), []);
  const { px, py, pvx, pvy, page } = particles;
  const [id, setId] = useState<OceanId>("enceladus");
  const [flex, setFlex] = useState(true);
  const o = OCEANS[id];
  const draw: DrawFn = (ctx, W, H, t, dt) => {
    stars(ctx, W, H, 40);
    const cx = W / 2, top = H * 0.38, wob = flex ? Math.sin(t * 1.4) * 4 : 0;
    // layers as horizontal slabs of a curved cross-section (large circle)
    const R = Math.max(W, H) * 1.3, cy = top + R;
    const lay: [number, string][] = [[0, "#d9e8f0"], [o.shellPx + wob, "#2f6fb3"], [o.oceanPx - wob, "#8a7968"]];
    let yy = 0;
    const surf = (dy: number) => { ctx.beginPath(); ctx.arc(cx, cy, R - dy, Math.PI, 0); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); };
    surf(0); ctx.fillStyle = "#cfe7f0"; ctx.fill();
    yy += o.shellPx + wob; surf(yy); ctx.fillStyle = "#2f6fb3"; ctx.fill();
    yy += o.oceanPx - wob; surf(yy); ctx.fillStyle = "#8a7968"; ctx.fill();
    void lay;
    label(ctx, "ice shell", 10, top + o.shellPx / 2 + 14, "#111", 11);
    label(ctx, "liquid ocean", 10, top + o.shellPx + o.oceanPx / 2 + 14, "#e7e2d6", 11);
    label(ctx, "rocky core", 10, top + o.shellPx + o.oceanPx + 30, "#e7e2d6", 11);
    // hydrothermal vents
    for (let i = 0; i < 5; i++) { const x = cx + (i - 2) * W * 0.14, y = top + o.shellPx + o.oceanPx + 6 - (R - Math.sqrt(R * R - (x - cx) ** 2)) * 0 ; const b = (t * 0.8 + i) % 1; circle(ctx, x, y - b * (o.oceanPx - 6), 2 + b * 2, `rgba(255,170,90,${0.7 * (1 - b)})`); }
    if (o.plume) {
      const vx0 = cx, vy0 = top - 2;
      const key = `${id}|${W}|${H}`;
      if (particles.key !== key) { particles.key = key; page.fill(0); }
      for (let i = 0; i < PN; i++) {
        if (page[i] <= 0 || py[i] > vy0 + 2 || page[i] > 9) {
          page[i] = 0.001 + hash(i + Math.floor(t)) * 0.5; const a = -Math.PI / 2 + (hash(i * 3 + Math.floor(t * 2)) - 0.5) * 0.7;
          const sp = 90 + hash(i * 7 + Math.floor(t * 3)) * 150;
          px[i] = vx0 + (hash(i) - 0.5) * 20; py[i] = vy0; pvx[i] = Math.cos(a) * sp; pvy[i] = Math.sin(a) * sp;
        }
        page[i] += dt;
        pvy[i] += 70 * dt; px[i] += pvx[i] * dt; py[i] += pvy[i] * dt;
        ctx.fillStyle = "rgba(235,248,255,0.85)"; ctx.fillRect(px[i], py[i], 2, 2);
      }
      label(ctx, "plume of ice grains + vapour", cx, 22, "#e7e2d6", 12, "center");
    }
    label(ctx, `${o.name} (schematic, thicknesses exaggerated)`, W - 8, H - 12, "#8d948c", 10, "right");
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <Chips value={id} onChange={setId} items={(Object.keys(OCEANS) as OceanId[]).map((k) => ({ id: k, label: OCEANS[k].name }))} />
      <div className="grid grid-cols-2 gap-1.5"><Stat k="Ice shell" v={o.shell} /><Stat k="Ocean" v={o.ocean} /></div>
      <Btn onClick={() => setFlex((v) => !v)}>{flex ? "Stop" : "Start"} tidal flexing</Btn>
      <Note>{o.note}</Note>
      <Note>Cryovolcanism: pressurised water, ammonia or methane erupts instead of molten rock. Heat comes from tides and radioactive decay, not sunlight, so these oceans sit far outside the habitable zone.</Note>
      <Approx>Cross-section is schematic. Thicknesses are model-dependent ranges from Galileo and Cassini data (as of 2024), drawn larger than true scale.</Approx>
    </ViewShell>
  );
}
