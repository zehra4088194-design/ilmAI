import { useEffect, useMemo, useRef, useState } from "react";
import { CRAFT_BY_ID } from "@/modules/craft/crafts";
import { craftPos, newPos } from "@/modules/craft/position";
import {
  AU_PER_LY, MAX_LOG_AU, MIN_LOG_AU, NEIGHBOURS, RINGS, TILT, TRAVELLERS, eclipticUnit, lightHours, niceLength, project,
} from "@/modules/local/data";
import { observeSceneActivity } from "../scene-activity";

/**
 * Beyond the planets: Sun, planet orbits, the heliosphere boundaries, Voyager 1/2 + Pioneers + New Horizons at today's
 * (approximate) places, the Oort cloud and the nearest stars. Tilted 62 deg so stars above and below the ecliptic separate.
 * In the zoom world the scene registers window.__apsisScroll["local:scene"] (zoom toward the cursor; drag pans) and hands over to the next scale at its limits.
 */
type Marker = { id: string; name: string; x: number; y: number; z: number; au: number; kind: "craft" | "star"; note: string };

export default function LocalScene({ onExit }: { onExit: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const logR = useRef(2.5);
  const [picked, setPicked] = useState<string | null>(null);
  const pickedRef = useRef<string | null>(null);
  pickedRef.current = picked;
  const hits = useRef<Array<{ id: string; x: number; y: number }>>([]);
  const now = useMemo(() => new Date(), []);

  const markers = useMemo<Marker[]>(() => {
    const out: Marker[] = [];
    const p = newPos();
    for (const [slug, name] of TRAVELLERS) {
      const c = CRAFT_BY_ID[`craft:${slug}`];
      if (!c) continue;
      craftPos(c, now.getTime(), p);
      const au = Math.hypot(p.x, p.y, p.z);
      if (au < 20) continue;
      out.push({ id: slug, name, x: p.x, y: p.y, z: p.z, au, kind: "craft", note: `${name}: about ${au.toFixed(0)} AU from the Sun, ${lightHours(au)} away by radio. Position is approximate (extrapolated from published milestones).` });
    }
    for (const n of NEIGHBOURS) {
      const u = eclipticUnit(n.ra, n.dec), au = n.ly * AU_PER_LY;
      out.push({ id: n.id, name: n.name, x: u.x * au, y: u.y * au, z: u.z * au, au, kind: "star", note: `${n.name}, ${n.ly} light-years. ${n.note}` });
    }
    return out;
  }, [now]);

  const off = useRef({ x: 0, y: 0 }); // pan in px
  const sizeRef = useRef({ w: 1, h: 1 });
  const zoomAt = (d: number, fx: number, fy: number, lo: number, hi: number): boolean => {
    const dl = d * 1.09 / Math.LN10, l0 = logR.current;
    if ((dl < 0 && l0 <= lo + 0.003) || (dl > 0 && l0 >= hi - 0.003)) return false;
    const l1 = Math.min(hi, Math.max(lo, l0 + dl));
    const { w: W, h: H } = sizeRef.current, m = Math.min(W, H) * 0.46;
    const s0 = m / Math.pow(10, l0), s1 = m / Math.pow(10, l1);
    const px = (fx - (W / 2 + off.current.x)) / s0, py = (fy - (H * 0.46 + off.current.y)) / s0;
    off.current.x = fx - W / 2 - px * s1;
    off.current.y = fy - H * 0.46 - py * s1;
    logR.current = l1;
    return true;
  };
  const zoomRef = useRef(zoomAt);
  zoomRef.current = zoomAt;
  useEffect(() => {
    const w = window as unknown as { __apsisScroll?: Record<string, (d: number, x: number, y: number) => boolean>; __apsisEntry?: { id: string; direction: string }; __apsisLocal?: unknown };
    const LO = 2.5, HI = 5.9; // radius: 320 AU ... 12.6 light-years
    logR.current = w.__apsisEntry?.id === "local:scene" && w.__apsisEntry.direction === "in" ? HI : LO; // arrive wide when zooming in from the galaxy
    const scroll = (d: number, fx: number, fy: number) => zoomRef.current(d, fx, fy, LO, HI);
    (w.__apsisScroll ??= {})["local:scene"] = scroll;
    const debug = {
      get l() { return logR.current; },
      markers: () => hits.current.map((hit) => ({ ...hit })),
      get x() { return off.current.x; }, get y() { return off.current.y; },
      toScreen: (x: number, y: number) => {
        const { w: W, h: H } = sizeRef.current, s = Math.min(W, H) * 0.46 / Math.pow(10, logR.current);
        return { x: W / 2 + off.current.x + x * s, y: H * 0.46 + off.current.y + y * s };
      },
      fromScreen: (x: number, y: number) => {
        const { w: W, h: H } = sizeRef.current, s = Math.min(W, H) * 0.46 / Math.pow(10, logR.current);
        return { x: (x - W / 2 - off.current.x) / s, y: (y - H * 0.46 - off.current.y) / s };
      },
    };
    w.__apsisLocal = debug;
    return () => {
      if (w.__apsisScroll?.["local:scene"] === scroll) delete w.__apsisScroll["local:scene"];
      if (w.__apsisLocal === debug) delete w.__apsisLocal;
    };
  }, []);

  useEffect(() => {
    const cv = ref.current!;
    const output = cv.getContext("2d", { alpha: false })!;
    const backing = document.createElement("canvas");
    const ctx = backing.getContext("2d", { alpha: false })!;
    const orderedMarkers = [...markers].sort((a, b) => a.id === "voyager-1" ? -1 : b.id === "voyager-1" ? 1 : 0);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cachedKey = "", pulse: { x: number; y: number } | null = null;
    let labelBoxes: Array<[number, number, number, number]> = [];
    let W = 1, H = 1, dpr = 1, raf = 0, last = performance.now(), t = 0;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, cv.clientWidth); H = Math.max(1, cv.clientHeight); // layout size: transform-proof
      sizeRef.current = { w: W, h: H };
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      backing.width = cv.width; backing.height = cv.height;
      cachedKey = "";
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(cv);
    const dust = Array.from({ length: 90 }, (_, i) => ({ x: ((i * 9301 + 49297) % 233280) / 233280, y: ((i * 7919 + 12347) % 104729) / 104729, a: 0.15 + ((i * 31) % 10) / 40 }));
    const ellipse = (r: number, s: number, cx: number, cy: number) => {
      ctx.beginPath(); ctx.ellipse(cx, cy, r * s, r * s * Math.sin(TILT), 0, 0, Math.PI * 2);
    };
    const drawStatic = () => {
      pulse = null;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#02030a"; ctx.fillRect(0, 0, W, H);
      for (const d of dust) { ctx.globalAlpha = d.a; ctx.fillStyle = "#cfd8ff"; ctx.fillRect(d.x * W, d.y * H, 1.2, 1.2); }
      ctx.globalAlpha = 1;
      const R = Math.pow(10, logR.current);
      const s = (Math.min(W, H) * 0.46) / R; // px per AU
      const cx = W / 2 + off.current.x, cy = H * 0.46 + off.current.y;
      ctx.font = "11px system-ui, sans-serif"; ctx.textBaseline = "middle";
      const labelled: Array<[number, number, number, number]> = [];
      labelBoxes = labelled;
      const ringLabels: Array<[string, number, number, string]> = []; // drawn last so spacecraft and stars win label collisions
      const label = (text: string, x: number, y: number, col: string) => {
        const tw = ctx.measureText(text).width;
        for (const r of labelled) if (x < r[0] + r[2] && x + tw > r[0] && y - 7 < r[1] + 14 && y + 7 > r[1]) return;
        labelled.push([x, y - 7, tw, 14]);
        ctx.fillStyle = "rgba(2,3,10,0.8)"; ctx.fillRect(x - 2, y - 7, tw + 4, 14);
        ctx.fillStyle = col; ctx.fillText(text, x, y);
      };
      // rings: planet orbits, heliosphere boundaries, Oort cloud
      for (const ring of RINGS) {
        const px = ring.au * s;
        if (px < 6 || px > Math.max(W, H) * 3) continue;
        ctx.strokeStyle = ring.kind === "orbit" ? "rgba(140,170,255,0.22)" : ring.kind === "boundary" ? "rgba(255,190,120,0.45)" : "rgba(160,200,255,0.2)";
        ctx.lineWidth = ring.kind === "boundary" ? 1.4 : 1;
        ctx.setLineDash(ring.kind === "orbit" ? [] : [6, 6]);
        ellipse(ring.au, s, cx, cy); ctx.stroke(); ctx.setLineDash([]);
        const lx = cx + px * 0.72, ly = cy - px * Math.sin(TILT) * 0.7;
        if (lx > 4 && lx < W - 60 && ly > 10 && ly < H - 30) ringLabels.push([ring.label, lx, ly, ring.kind === "boundary" ? "rgba(255,200,140,0.9)" : "rgba(170,195,235,0.75)"]);
      }
      // Sun
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
      g.addColorStop(0, "#fff6d8"); g.addColorStop(0.4, "rgba(255,200,90,0.8)"); g.addColorStop(1, "rgba(255,170,60,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
      // markers
      hits.current.length = 0;
      for (const m of orderedMarkers) {
        const p = project(m.x, m.y, m.z, s, cx, cy);
        if (p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) continue;
        const foot = project(m.x, m.y, 0, s, cx, cy);
        const isV1 = m.id === "voyager-1";
        if (m.kind === "star") {
          ctx.strokeStyle = "rgba(180,200,255,0.18)"; ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          const gl = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9);
          gl.addColorStop(0, "#fff"); gl.addColorStop(1, "rgba(160,190,255,0)");
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill();
          label(`${m.name} · ${(m.au / AU_PER_LY).toFixed(1)} ly`, p.x + 10, p.y, "rgba(210,225,255,0.9)");
        } else {
          ctx.strokeStyle = "rgba(255,200,120,0.25)"; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke();
          ctx.fillStyle = isV1 ? "#ffd27a" : "#9fd0ff";
          ctx.beginPath(); ctx.arc(p.x, p.y, isV1 ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
          if (isV1) pulse = p;
          label(`${m.name} · ${m.au.toFixed(0)} AU`, p.x + 10, p.y, isV1 ? "#ffe2a6" : "rgba(190,225,255,0.9)");
        }
        hits.current.push({ id: m.id, x: p.x, y: p.y });
      }
      for (const [t2, x2, y2, c2] of ringLabels) label(t2, x2, y2, c2);
      // scale bar
      const bar = niceLength(R * 0.25);
      ctx.strokeStyle = "rgba(230,235,250,0.8)"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(72, H - 36); ctx.lineTo(72 + bar.au * s, H - 36); ctx.stroke();
      ctx.fillStyle = "rgba(230,235,250,0.9)"; ctx.fillText(bar.label, 72, H - 48);
    };
    const draw = (now2: number) => {
      const dt = Math.max(0, Math.min(0.05, (now2 - last) / 1000)); last = now2; t += dt;
      const key = `${logR.current}:${off.current.x}:${off.current.y}`;
      output.setTransform(dpr, 0, 0, dpr, 0, 0);
      const changed = cachedKey !== key;
      if (changed) {
        drawStatic();
        output.drawImage(backing, 0, 0, W, H);
        cachedKey = key;
      } else if (pulse && !reduced) {
        // Only the small Voyager beacon changes while this map is at rest.
        // Restore its patch instead of rebuilding every ring, gradient and label.
        const x = Math.max(0, pulse.x - 13), y = Math.max(0, pulse.y - 13);
        const w = Math.max(0, Math.min(W, pulse.x + 13) - x), h = Math.max(0, Math.min(H, pulse.y + 13) - y);
        if (w && h) output.drawImage(backing, x * dpr, y * dpr, w * dpr, h * dpr, x, y, w, h);
      }
      if (pulse && (changed || !reduced)) {
        output.save();
        // Labels originally painted over the beacon; retain that ordering.
        output.beginPath(); output.rect(0, 0, W, H);
        for (const [x, y, w, h] of labelBoxes) output.rect(x - 2, y, w + 4, h);
        output.clip("evenodd");
        const wave = reduced ? 0 : Math.sin(t * 3);
        output.strokeStyle = `rgba(255,210,122,${0.5 + 0.4 * wave})`;
        output.lineWidth = 1.5; output.beginPath(); output.arc(pulse.x, pulse.y, 9 + 2 * wave, 0, Math.PI * 2); output.stroke();
        output.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    const stopActivity = observeSceneActivity(cv, (active) => {
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = active ? requestAnimationFrame(draw) : 0;
    });

    // standalone zoom (the zoom world captures wheel/pinch before they reach here)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = cv.getBoundingClientRect(), unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1;
      zoomRef.current(e.deltaY * unit * 0.0011, e.clientX - rect.left, e.clientY - rect.top, MIN_LOG_AU, MAX_LOG_AU);
    };
    const pts = new Map<number, { x: number; y: number }>(); let prev = 0; let moved = 0; let multitouch = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!pts.size) { moved = 0; multitouch = false; }
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) { multitouch = true; const [a, b] = [...pts.values()]; prev = Math.hypot(a!.x - b!.x, a!.y - b!.y); }
    };
    const move = (e: PointerEvent) => {
      const before = pts.get(e.pointerId);
      if (!before) return;
      const dx = e.clientX - before.x, dy = e.clientY - before.y;
      moved += Math.hypot(dx, dy);
      if (pts.size === 1 && moved > 4) { off.current.x += dx; off.current.y += dy; }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (prev > 0 && d > 0) {
          const rect = cv.getBoundingClientRect();
          zoomRef.current(-Math.log(d / prev) * 1.6, (a!.x + b!.x) / 2 - rect.left, (a!.y + b!.y) / 2 - rect.top, MIN_LOG_AU, MAX_LOG_AU);
        }
        prev = d;
      }
    };
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      if (e.type !== "pointercancel" && !multitouch && pts.size === 1 && moved < 8) {
        const r = cv.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        let best: string | null = null, bd = 28;
        for (const h of hits.current) { const d = Math.hypot(h.x - x, h.y - y); if (d < bd) { bd = d; best = h.id; } }
        setPicked(best === pickedRef.current ? null : best);
      }
      pts.delete(e.pointerId); if (pts.size < 2) prev = 0;
      if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId);
    };
    cv.addEventListener("wheel", onWheel, { passive: false });
    cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    return () => {
      stopActivity(); cancelAnimationFrame(raf); ro.disconnect();
      cv.removeEventListener("wheel", onWheel);
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up);
    };
  }, [markers]);

  const v1 = markers.find((m) => m.id === "voyager-1");
  const pick = markers.find((m) => m.id === picked);
  return (
    <div className="absolute inset-0 bg-black text-fg">
      <canvas ref={ref} className="absolute inset-0 h-full w-full touch-none" aria-label="Map beyond the planets: the heliosphere, Voyager 1 and 2, the Oort cloud and the nearest stars. Wheel or pinch to zoom." />
      <div className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-xl bg-black/55 px-3 py-2 text-xs backdrop-blur">
        <div className="font-semibold text-primary">Voyager 1 right now</div>
        {v1 ? <div>{v1.au.toFixed(0)} AU from the Sun · {lightHours(v1.au)} away · {now.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}</div> : <div>position unavailable</div>}
        <div className="text-muted">Approximate. Tilted view; dashed rings are boundaries, not walls.</div>
      </div>
      {pick ? <div className="pointer-events-none absolute inset-x-3 bottom-20 rounded-xl border border-border bg-surface/90 p-3 text-sm backdrop-blur">{pick.note}</div> : null}
      <button type="button" onClick={onExit} className="absolute right-3 bottom-3 min-h-11 rounded-lg border border-border bg-surface/80 px-3 text-sm">← Exit</button>
    </div>
  );
}
