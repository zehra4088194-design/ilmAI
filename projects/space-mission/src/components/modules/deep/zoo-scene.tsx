import { useMemo, useRef, useState } from "react";
import { STARS, NEBULAE, NEBULA_TYPES, type FamousStar } from "@/modules/deep/data/stars";
import { NEBULA_IDS, drawNebula, type NebulaId } from "@/modules/deep/draw/nebula";
import { teffToRgb } from "@/modules/deep/draw/color";
import { drawStarDisc, drawStarfield, glow, makeStarfield, TAU, clamp } from "@/modules/deep/draw/primitives";
import { fmt } from "@/modules/deep/physics";
import { useCanvasLoop, usePrefersReducedMotion } from "./use-canvas";
import { Chip, ChipRow, Note, SceneShell, Stat } from "./ui";

const stars = makeStarfield(150, 29);
type Mode = "stars" | "nebulae";
const AU_PER_RSUN = 0.00465;

// Stars sorted by radius so the ladder reads small to large.
const SORTED: FamousStar[] = [...STARS].sort((a, b) => a.radiusSolar - b.radiusSolar);
// World slots (in solar radii): each star gets a slot proportional to its size, with a minimum so tiny stars stay apart.
const SLOT = (s: FamousStar) => Math.max(2.6, s.radiusSolar * 2.3);
const WORLD_X: number[] = (() => {
  const xs: number[] = [];
  let x = 0;
  SORTED.forEach((s, i) => {
    const slot = SLOT(s);
    if (i === 0) x = slot / 2;
    else x += SLOT(SORTED[i - 1]!) / 2 + slot / 2;
    xs.push(x);
  });
  return xs;
})();

const fmtR = (r: number) => (r < 0.1 ? r.toFixed(r < 0.01 ? 4 : 3) : fmt(r));

function reach(r: number): string {
  const au = r * AU_PER_RSUN;
  if (au < 0.39) return `would extend only ${au < 0.01 ? au.toFixed(4) : fmt(au)} AU from its centre, a small fraction of Mercury's 0.39 AU orbit`;
  if (au < 0.72) return `reaches ${fmt(au)} AU, past Mercury's orbit`;
  if (au < 1) return `reaches ${fmt(au)} AU, almost to Earth`;
  if (au < 1.5) return `reaches ${fmt(au)} AU, swallowing Earth's orbit`;
  if (au < 5.2) return `reaches ${fmt(au)} AU, past Mars's orbit`;
  return `reaches ${fmt(au)} AU, beyond Jupiter's orbit`;
}

export default function ZooScene({ onExit }: { onExit: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<Mode>("stars");
  const [selStar, setSelStar] = useState("sun");
  const [selNeb, setSelNeb] = useState<NebulaId>("orion");
  const star = SORTED.find((s) => s.id === selStar) ?? SORTED[0]!;
  const neb = NEBULAE.find((n) => n.id === selNeb) ?? NEBULAE[0]!;
  const idxOf = (id: string) => SORTED.findIndex((s) => s.id === id);

  // camera: pan in world R☉, zoom in log10 px per R☉; targets ease the camera.
  const cam = useRef({ pan: WORLD_X[idxOf("sun")]!, zoom: 1.5, tPan: WORLD_X[idxOf("sun")]!, tZoom: 1.5, fit: true });
  const drag = useRef<{ x: number; pan: number } | null>(null);
  const widthRef = useRef(360);

  const focus = (id: string) => {
    setSelStar(id);
    const s = SORTED.find((x) => x.id === id)!;
    const i = idxOf(id);
    cam.current.tPan = WORLD_X[i]!;
    // fit the star to ~55% of the narrower screen side, but never zoom beyond what a tiny star needs
    const target = (Math.min(widthRef.current, 320) * 0.55) / (s.radiusSolar * 2);
    cam.current.tZoom = Math.log10(clamp(target, 0.02, 400));
    cam.current.fit = true;
    if (reduced) {
      cam.current.pan = cam.current.tPan;
      cam.current.zoom = cam.current.tZoom;
    }
  };

  const nebT = useRef(0);
  const nebAng = useMemo(() => ({ v: 0 }), []);

  const { canvasRef } = useCanvasLoop((ctx, w, h, t, dt) => {
    widthRef.current = w;
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, w, h, stars);
    if (mode === "nebulae") {
      const sz = Math.min(w, h) * 0.95;
      if (!reduced) nebAng.v += dt * 0.012;
      nebT.current = t;
      drawNebula(ctx, selNeb, w / 2, h / 2, sz, 1, nebAng.v * (selNeb === "horsehead" || selNeb === "pillars" ? 0 : 1));
      // gentle star twinkle overlay
      if (!reduced) {
        ctx.fillStyle = "#fff";
        for (let i = 0; i < 18; i++) {
          const a = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * (0.7 + (i % 5) * 0.3) + i * 1.7));
          ctx.globalAlpha = a;
          ctx.fillRect(((i * 197) % 1000) / 1000 * w, ((i * 421) % 1000) / 1000 * h, 1.6, 1.6);
        }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = "rgba(160,165,160,0.75)";
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillText("Artist's impression drawn in code. Not a photograph.", 12, h - 12);
      return;
    }
    const c = cam.current;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
    c.pan += (c.tPan - c.pan) * k;
    c.zoom += (c.tZoom - c.zoom) * k;
    const z = Math.pow(10, c.zoom); // px per R☉
    const cx = w / 2;
    const cy = h * 0.46;
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "center";
    let prevRow = 0;
    for (let i = 0; i < SORTED.length; i++) {
      const s = SORTED[i]!;
      const x = cx + (WORLD_X[i]! - c.pan) * z;
      const r = s.radiusSolar * z;
      if (x + r < -40 || x - r > w + 40) continue;
      const rgb = teffToRgb(s.teffK);
      if (r < 2.2) {
        glow(ctx, x, cy, 14, rgb, 0.9);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(x, cy, 1.6, 0, TAU);
        ctx.fill();
      } else if (r > h * 3) {
        // far larger than the view: just a curved limb
        ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, TAU);
        ctx.fill();
      } else {
        drawStarDisc(ctx, x, cy, r, rgb, r > 40 ? 1.08 : 1.6);
      }
      // Stagger labels over two rows when neighbours are closer than a label width.
      const crowded = i > 0 && (WORLD_X[i]! - WORLD_X[i - 1]!) * z < 96;
      const row = crowded && !prevRow ? 1 : 0;
      prevRow = row;
      const labelY = Math.min(cy + Math.max(r, 12) + 16 + row * 30, h - 34);
      ctx.fillStyle = s.id === selStar ? "#e3a445" : "rgba(220,225,220,0.9)";
      if (x > 10 && x < w - 10) {
        ctx.fillText(s.name.split(" (")[0]!, x, labelY);
        ctx.fillStyle = "rgba(160,165,160,0.85)";
        ctx.fillText(`${fmtR(s.radiusSolar)} R☉`, x, labelY + 13);
      }
    }
    ctx.textAlign = "left";
    // scale bar: pick a round length in solar radii
    const target = w * 0.28;
    const raw = target / z;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const nice = [1, 2, 5, 10].map((m) => m * pow).find((v) => v * z >= target * 0.6) ?? pow * 10;
    const len = nice * z;
    ctx.strokeStyle = "rgba(220,225,220,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, h - 22);
    ctx.lineTo(14 + len, h - 22);
    ctx.stroke();
    ctx.fillStyle = "rgba(220,225,220,0.85)";
    ctx.fillText(`${fmt(nice)} R☉ (${fmt(nice * AU_PER_RSUN)} AU)`, 14, h - 28);
  });

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== "stars") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, pan: cam.current.pan };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const z = Math.pow(10, cam.current.zoom);
    const p = d.pan - (e.clientX - d.x) / z;
    cam.current.pan = p;
    cam.current.tPan = p;
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && Math.abs(e.clientX - d.x) < 5) {
      // tap: pick the nearest star
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const z = Math.pow(10, cam.current.zoom);
      let best = -1;
      let bd = 1e9;
      SORTED.forEach((s, i) => {
        const x = rect.width / 2 + (WORLD_X[i]! - cam.current.pan) * z;
        const dist = Math.abs(px - x) - s.radiusSolar * z;
        if (dist < bd) {
          bd = dist;
          best = i;
        }
      });
      if (best >= 0 && bd < 30) setSelStar(SORTED[best]!.id);
    }
  };
  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (mode !== "stars") return;
    cam.current.tZoom = clamp(cam.current.tZoom - e.deltaY * 0.002, -2, 2.6);
  };
  const zoomBy = (d: number) => {
    cam.current.tZoom = clamp(cam.current.tZoom + d, -2, 2.6);
  };

  return (
    <SceneShell title="Stellar Zoo" subtitle={mode === "stars" ? "Famous stars at true relative size" : "Nebula types and famous nebulae"} onExit={onExit}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ChipRow>
          <Chip active={mode === "stars"} onClick={() => setMode("stars")}>Star sizes</Chip>
          <Chip active={mode === "nebulae"} onClick={() => setMode("nebulae")}>Nebulae</Chip>
        </ChipRow>
        <ChipRow>
          {mode === "stars"
            ? SORTED.map((s) => (
                <Chip key={s.id} active={s.id === selStar} onClick={() => focus(s.id)}>{s.name.split(" (")[0]}</Chip>
              ))
            : NEBULAE.map((n) => (
                <Chip key={n.id} active={n.id === selNeb} onClick={() => { if ((NEBULA_IDS as string[]).includes(n.id)) setSelNeb(n.id as NebulaId); }}>{n.name.split(" (")[0]}</Chip>
              ))}
        </ChipRow>
        <canvas
          ref={canvasRef}
          className="min-h-0 w-full flex-1 touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; }}
          onLostPointerCapture={() => { drag.current = null; }}
          onWheel={onWheel}
          role="img"
          aria-label={mode === "stars" ? "Row of famous stars drawn at their relative sizes. Drag to pan." : `Decorative drawing of ${neb.name}`}
        />
        {mode === "stars" ? (
          <div className="flex shrink-0 items-center gap-2 border-t border-border bg-surface px-3 py-1.5 text-xs text-muted">
            <span>Drag to pan. Tap a name to zoom to it.</span>
            <span className="flex-1" />
            <button type="button" className="min-h-11 min-w-11 rounded border border-border bg-surface-2 text-base" onClick={() => zoomBy(-0.3)} aria-label="Zoom out">−</button>
            <button type="button" className="min-h-11 min-w-11 rounded border border-border bg-surface-2 text-base" onClick={() => zoomBy(0.3)} aria-label="Zoom in">+</button>
          </div>
        ) : null}
      </div>
      <aside className="max-h-[42%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 md:max-h-none md:w-[22rem] md:border-l md:border-t-0">
        {mode === "stars" ? (
          <>
            <h3 className="text-base font-semibold">{star.name}</h3>
            <p className="text-xs text-muted">{star.spectral} · {star.kind.replace("-", " ")}</p>
            <p className="text-xs leading-snug">{star.blurb}</p>
            <div>
              <Stat k="Radius" v={`${fmtR(star.radiusSolar)} R☉${star.uncertain ? " (uncertain)" : ""}`} />
              <Stat k="Surface temperature" v={`${Math.round(star.teffK).toLocaleString("en-US")} K`} />
              {star.massSolar !== undefined ? <Stat k="Mass" v={`${fmt(star.massSolar)} M☉`} /> : null}
              <Stat k="Distance" v={star.distanceLy < 0.01 ? "8.3 light-minutes" : `${Math.round(star.distanceLy).toLocaleString("en-US")} ly${star.distanceLy < 20 ? "" : ""}`} />
            </div>
            <Note>If placed where the Sun is, it {reach(star.radiusSolar)}.</Note>
            <ul className="list-disc space-y-1 pl-4 text-xs leading-snug text-muted">
              {star.facts.map((f) => <li key={f}>{f}</li>)}
            </ul>
            <p className="text-[10px] text-muted">Giant radii are uncertain by 20-50% and depend on distance and how the surface is defined. As of Nov 2026, approximate. Colours follow surface temperature.</p>
          </>
        ) : (
          <>
            <h3 className="text-base font-semibold">{neb.name}</h3>
            <p className="text-xs text-muted">{NEBULA_TYPES[neb.type].label} nebula · {neb.constellation}</p>
            <p className="text-xs leading-snug">{neb.blurb}</p>
            <div>
              <Stat k="Distance" v={`~${neb.distanceLy.toLocaleString("en-US")} ly`} />
              <Stat k="Size" v={`~${neb.sizeLy} ly across`} />
            </div>
            <Note>{NEBULA_TYPES[neb.type].text}</Note>
            <ul className="list-disc space-y-1 pl-4 text-xs leading-snug text-muted">
              {neb.facts.map((f) => <li key={f}>{f}</li>)}
            </ul>
            <p className="text-[10px] text-muted">The five types: emission, reflection, dark, planetary and supernova remnant. Distances are approximate and vary between studies.</p>
          </>
        )}
      </aside>
    </SceneShell>
  );
}
