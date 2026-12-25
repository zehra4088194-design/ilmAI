import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BODIES, MAP_BODIES, hostOf } from "../../../modules/craft/bodies";
import { CRAFTS, CRAFT_BY_ID } from "../../../modules/craft/crafts";
import { Clusterer, type Item } from "../../../modules/craft/cluster";
import { drawCraft, STATUS_COLOR } from "../../../modules/craft/draw-craft";
import { orbitPoints, planetPos, type PlanetId, type V3, AU_KM } from "../../../modules/craft/ephem";
import { filterCrafts, passes } from "../../../modules/craft/filter";
import { bodyPos, craftPos, distances, inTransit, launchMs, newPos, statusAt, type Pos } from "../../../modules/craft/position";
import type { BodyId, Craft } from "../../../modules/craft/types";
import { DetailCard, FilterBar, CraftRow, Timeline, reducedMotion } from "./parts";
import { START_MS, TODAY_MS, useAtlas } from "./store";
import type { ProjectTarget } from "@/modules/project-entry";

const TAU = Math.PI * 2, D2R = Math.PI / 180;
const PLANET_PX: Record<string, number> = { mercury: 2.2, venus: 3.2, earth: 3.4, mars: 2.8, jupiter: 6, saturn: 5.2, uranus: 4.2, neptune: 4.2 };
const HELIOPAUSE_AU = 121, LIGHT_DAY_AU = 173.14;
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const placeBody = (c: Craft): BodyId | null => (c.place.t === "surface" || c.place.t === "orbit" ? c.place.body : c.place.t === "leo" || c.place.t === "heo" ? "earth" : null);
const ORBITS: Record<string, Float32Array> = {};
const orbitOf = (id: PlanetId) => (ORBITS[id] ??= orbitPoints(id, 120));
const STARS = (() => { const a: number[] = []; let s = 12345; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); for (let i = 0; i < 180; i++) a.push(r(), r(), 0.2 + r() * 0.5); return a; })();

type Hit = { x: number; y: number; r: number; kind: "craft" | "cluster" | "body"; id: string; cx: number; cy: number };
const newHits = (): Hit[] => Array.from({ length: 400 }, () => ({ x: 0, y: 0, r: 0, kind: "craft", id: "", cx: 0, cy: 0 }));

export function MissionMap({ onExit, entry }: { onExit: () => void; entry?: ProjectTarget }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [bodyView, setBodyView] = useState<BodyId | null>(null);
  const [sheet, setSheet] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(365);
  const [sqrtScale, setSqrtScale] = useState(true);
  const selected = useAtlas((s) => s.selected);
  const select = useAtlas((s) => s.select);
  const filters = useAtlas((s) => s.filters);
  const dateMs = useAtlas((s) => s.dateMs);
  const ui = useRef({ bodyView, playing, speed, sqrtScale });
  ui.current = { bodyView, playing, speed, sqrtScale };
  const api = useRef<{ focus: (id: string) => void; reset: () => void } | null>(null);

  const list = useMemo(() => filterCrafts(CRAFTS, filters, dateMs), [filters, dateMs]);
  const craft = selected ? CRAFT_BY_ID[selected] : null;
  const bodiesWithCraft = useMemo(() => { const s = new Set<BodyId>(); for (const c of CRAFTS) { const b = placeBody(c); if (b) s.add(b); } return Array.from(s); }, []);

  useEffect(() => {
    if (entry?.view && Object.hasOwn(CRAFT_BY_ID, entry.view)) {
      useAtlas.getState().resetFilters();
      useAtlas.getState().setDate(TODAY_MS);
      select(entry.view);
    }
  }, [entry, select]);

  const showBody = useCallback((b: string) => { setBodyView(b as BodyId); }, []);
  useEffect(() => { if (selected) api.current?.focus(selected); }, [selected]);
  useEffect(() => {
    api.current?.reset();
    if (selected && (!bodyView || placeBody(CRAFT_BY_ID[selected]) === bodyView)) api.current?.focus(selected);
  }, [sqrtScale, bodyView]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- engine
  useEffect(() => {
    const cv = cvRef.current!, wrap = wrapRef.current!;
    const ctx = cv.getContext("2d")!;
    const reduce = reducedMotion();
    let W = 300, H = 300, dpr = 1, raf = 0, last = performance.now(), lastFlush = 0;
    const view = { k: 1, px: 0, py: 0, fit: 1 };
    const bv = { lon0: 0, lat0: 0.25, zoom: 1 };
    let ms = useAtlas.getState().dateMs;
    // Timeline drags, date jumps and playback writes all share one clock.
    const unsub = useAtlas.subscribe((s) => { ms = s.dateMs; });
    const hits = newHits(); let nHits = 0;
    const posPool: Pos[] = CRAFTS.map(() => newPos());
    const tmp: V3 = { x: 0, y: 0, z: 0 }, tp = newPos(), trailPos = newPos();
    const clus = new Clusterer();
    const items: Item[] = CRAFTS.map((c) => ({ x: 0, y: 0, id: c.id }));
    const itemIdx: number[] = new Array(CRAFTS.length).fill(0);
    const pointers = new Map<number, { x: number; y: number }>();
    let downAt = 0, moved = 0, pinch = 0;
    const gradCache = new Map<string, CanvasGradient>();
    const sunSprite = document.createElement("canvas"); sunSprite.width = sunSprite.height = 96;
    { const g = sunSprite.getContext("2d")!; const gr = g.createRadialGradient(48, 48, 2, 48, 48, 48); gr.addColorStop(0, "rgba(255,225,150,1)"); gr.addColorStop(0.25, "rgba(255,190,90,.55)"); gr.addColorStop(1, "rgba(255,160,60,0)"); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); }

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, wrap.clientWidth); H = Math.max(1, wrap.clientHeight);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      gradCache.clear();
      doReset();
      const selected = useAtlas.getState().selected;
      if (selected && (!ui.current.bodyView || placeBody(CRAFT_BY_ID[selected]) === ui.current.bodyView)) focus(selected);
    };
    const mapR = (r: number) => (ui.current.sqrtScale ? Math.sqrt(r) : r);
    const doReset = () => {
      view.fit = (0.46 * Math.min(W, H)) / mapR(210); view.k = view.fit; view.px = 0; view.py = 0;
      bv.zoom = 1; bv.lon0 = 0; bv.lat0 = 0.25;
    };
    // heliocentric AU -> screen
    const sx = { x: 0, y: 0 };
    const toScreen = (x: number, y: number) => {
      const r = Math.hypot(x, y);
      const s = r < 1e-9 ? 0 : (view.k * mapR(r)) / r;
      sx.x = W / 2 + view.px + x * s; sx.y = H / 2 + view.py - y * s;
    };
    const addHit = (kind: Hit["kind"], id: string, x: number, y: number, r: number, cx = 0, cy = 0) => {
      if (nHits >= hits.length) return; const h = hits[nHits++]; h.kind = kind; h.id = id; h.x = x; h.y = y; h.r = r; h.cx = cx; h.cy = cy;
    };
    const ring = (x: number, y: number, r: number, col: string, w = 1.5) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); };

    const focus = (id: string) => {
      const c = CRAFT_BY_ID[id]; if (!c) return;
      const b = placeBody(c);
      if (ui.current.bodyView) {
        if (b && b !== ui.current.bodyView) { setBodyView(b); return; }
        if (c.place.t === "surface" && c.place.lat !== null && c.place.lon !== null) {
          bv.lon0 = c.place.lon * D2R; bv.lat0 = c.place.lat * D2R;
        }
        return;
      }
      craftPos(c, ms, tp); if (tp.hidden) return;
      view.px = 0; view.py = 0;
      toScreen(tp.x, tp.y); view.px = W / 2 - sx.x; view.py = H / 2 - sx.y;
    };
    api.current = { focus, reset: doReset };

    // ---------- SOLAR VIEW
    const drawSolar = (t: number) => {
      const f = useAtlas.getState().filters, sel = useAtlas.getState().selected;
      ctx.fillStyle = "#05070b"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#cfd6df";
      for (let i = 0; i < STARS.length; i += 3) { ctx.globalAlpha = STARS[i + 2]; ctx.fillRect(STARS[i] * W, STARS[i + 1] * H, 1.2, 1.2); }
      ctx.globalAlpha = 1;
      toScreen(0, 0); const sunX = sx.x, sunY = sx.y;
      // reference rings
      ctx.save(); ctx.lineWidth = 1; ctx.font = "10px var(--font-sans, sans-serif)"; ctx.fillStyle = "#8d948c";
      for (const [au, lab, dash] of [[HELIOPAUSE_AU, "heliopause ~121 AU (approx.)", [4, 6]], [LIGHT_DAY_AU, "1 light-day", [2, 5]]] as [number, string, number[]][]) {
        const rr = view.k * mapR(au);
        if (rr > 12 && rr < 6000) { ctx.strokeStyle = "rgba(141,148,140,.35)"; ctx.setLineDash(dash); ctx.beginPath(); ctx.arc(sunX, sunY, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.fillText(lab, sunX + 6, sunY - rr - 3); }
      }
      ctx.restore();
      // planet orbits
      ctx.strokeStyle = "rgba(141,148,140,.2)"; ctx.lineWidth = 1; ctx.beginPath();
      for (const id of MAP_BODIES) {
        const pts = orbitOf(id as PlanetId);
        for (let i = 0; i < pts.length; i += 2) { toScreen(pts[i], pts[i + 1]); if (i === 0) ctx.moveTo(sx.x, sx.y); else ctx.lineTo(sx.x, sx.y); }
        ctx.closePath();
      }
      ctx.stroke();
      ctx.drawImage(sunSprite, sunX - 24, sunY - 24, 48, 48);
      ctx.fillStyle = "#ffe0a0"; ctx.beginPath(); ctx.arc(sunX, sunY, 4, 0, TAU); ctx.fill();
      nHits = 0;
      // per-host counts of craft
      const counts: Record<string, number> = {}; const selHost = sel ? placeBody(CRAFT_BY_ID[sel]) : null;
      let nFree = 0;
      for (let i = 0; i < CRAFTS.length; i++) {
        const c = CRAFTS[i]; const p = posPool[i];
        if (launchMs(c) > ms || !passes(c, f, ms)) { p.hidden = true; continue; }
        craftPos(c, ms, p);
        if (p.hidden) continue;
        if (p.host) { const h = hostOf(p.host); counts[h] = (counts[h] ?? 0) + 1; }
        else { toScreen(p.x, p.y); items[nFree].x = sx.x; items[nFree].y = sx.y; items[nFree].id = c.id; itemIdx[nFree] = i; nFree++; }
      }
      // selected trail
      if (sel) {
        const c = CRAFT_BY_ID[sel], l0 = launchMs(c);
        if (c && l0 <= ms) {
          ctx.strokeStyle = "rgba(227,164,69,.65)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.beginPath();
          const N = 90, span = ms - l0;
          for (let i = 0; i <= N; i++) { craftPos(c, l0 + (span * i) / N, trailPos); toScreen(trailPos.x, trailPos.y); if (i === 0) ctx.moveTo(sx.x, sx.y); else ctx.lineTo(sx.x, sx.y); }
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      // planets + badges
      ctx.font = "11px var(--font-sans, sans-serif)"; ctx.textBaseline = "middle";
      for (const id of MAP_BODIES) {
        planetPos(id as PlanetId, ms, tmp); toScreen(tmp.x, tmp.y);
        const x = sx.x, y = sx.y, r = PLANET_PX[id];
        const b = BODIES[id];
        ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        if (id === "saturn") { ctx.strokeStyle = "rgba(226,203,150,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.6, -0.3, 0, TAU); ctx.stroke(); }
        ctx.fillStyle = "#c9ccc4"; ctx.textAlign = "left"; ctx.fillText(b.name, x + r + 4, y + r + 6);
        addHit("body", id, x, y, Math.max(14, r + 6));
        const n = counts[id] ?? 0;
        if (n) {
          const bx = x + r + 6, by = y - r - 7, on = selHost && hostOf(selHost) === id;
          ctx.fillStyle = on ? "#e3a445" : "rgba(28,36,44,.95)"; ctx.strokeStyle = on ? "#e3a445" : "#5b6670"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(bx, by, 9, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = on ? "#1a1206" : "#e7e2d6"; ctx.textAlign = "center"; ctx.fillText(String(n), bx, by + 0.5);
          addHit("body", id, bx, by, 14);
        }
      }
      // small bodies that host craft
      for (const id of Object.keys(counts)) {
        const b = BODIES[id as BodyId]; if (!b.helio) continue;
        bodyPos(id as BodyId, ms, tmp); toScreen(tmp.x, tmp.y);
        ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx.x, sx.y, 2.5, 0, TAU); ctx.fill();
        ctx.fillStyle = "#8d948c"; ctx.textAlign = "left"; ctx.fillText(`${b.name} (${counts[id]})`, sx.x + 6, sx.y + 1);
        addHit("body", id, sx.x, sx.y, 14);
      }
      // free craft: cluster + sprites
      const nc = clus.run(items, nFree, 30);
      ctx.textAlign = "center";
      for (let ci = 0; ci < nc; ci++) {
        const cl = clus.clusters[ci];
        if (cl.n === 1) {
          const i = itemIdx[cl.first], c = CRAFTS[i], p = posPool[i];
          void p;
          const x = items[cl.first].x, y = items[cl.first].y, isSel = c.id === sel;
          const st = statusAt(c, ms);
          ctx.globalAlpha = st === "lost" || st === "retired" || st === "dormant" ? 0.8 : 1;
          drawCraft(ctx, c.id, x, y, isSel ? 15 : 11, t);
          ctx.globalAlpha = 1;
          ring(x, y, isSel ? 19 : 14, isSel && !reduce ? `rgba(227,164,69,${0.6 + 0.4 * Math.sin(t * 4)})` : STATUS_COLOR[st ?? "active"] + "99", isSel ? 2 : 1);
          if (isSel || nFree <= 16) { ctx.fillStyle = "#e7e2d6"; ctx.fillText(c.name.length > 22 ? c.name.slice(0, 21) + "\u2026" : c.name, x, y + 26); }
          addHit("craft", c.id, x, y, 18);
        } else {
          ctx.fillStyle = "rgba(28,36,44,.95)"; ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cl.x, cl.y, 12 + Math.min(6, cl.n), 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#e7e2d6"; ctx.fillText(String(cl.n), cl.x, cl.y + 0.5);
          addHit("cluster", String(ci), cl.x, cl.y, 20 + cl.n, cl.x, cl.y);
        }
      }
      // Earth -> selected link
      if (sel) {
        const c = CRAFT_BY_ID[sel]; const d = c && distances(c, ms);
        const i = CRAFTS.indexOf(c);
        if (d && i >= 0 && !posPool[i].hidden && !posPool[i].host && d.earthAU > 0.05) {
          planetPos("earth", ms, tmp); toScreen(tmp.x, tmp.y); const ex = sx.x, ey = sx.y;
          toScreen(posPool[i].x, posPool[i].y);
          ctx.strokeStyle = "rgba(142,182,198,.5)"; ctx.setLineDash([2, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(sx.x, sx.y); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = "#8eb6c6"; ctx.textAlign = "center";
          const lbl = `${d.earthAU.toFixed(d.earthAU < 10 ? 2 : 1)} AU \u00B7 ${d.light}`;
          ctx.fillText(lbl, (ex + sx.x) / 2, (ey + sx.y) / 2 - 8);
        }
      }
      ctx.textAlign = "left";
    };

    // ---------- BODY VIEW
    const proj = { x: 0, y: 0, c: 0 };
    const project = (lat: number, lon: number, cx: number, cy: number, R: number) => {
      const la = lat * D2R, dl = lon * D2R - bv.lon0;
      proj.c = Math.sin(bv.lat0) * Math.sin(la) + Math.cos(bv.lat0) * Math.cos(la) * Math.cos(dl);
      proj.x = cx + R * Math.cos(la) * Math.sin(dl);
      proj.y = cy - R * (Math.cos(bv.lat0) * Math.sin(la) - Math.sin(bv.lat0) * Math.cos(la) * Math.cos(dl));
    };
    const drawBody = (id: BodyId, t: number) => {
      const f = useAtlas.getState().filters, sel = useAtlas.getState().selected;
      const b = BODIES[id]; const cx = W / 2, cy = H * 0.42, Rg = Math.min(W, H) * 0.2 * bv.zoom;
      ctx.fillStyle = "#05070b"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#cfd6df";
      for (let i = 0; i < STARS.length; i += 3) { ctx.globalAlpha = STARS[i + 2]; ctx.fillRect(STARS[i] * W, STARS[i + 1] * H, 1.2, 1.2); }
      ctx.globalAlpha = 1;
      const key = id + Math.round(Rg);
      let g = gradCache.get(key);
      if (!g) { g = ctx.createRadialGradient(cx - Rg * 0.35, cy - Rg * 0.35, Rg * 0.1, cx, cy, Rg); g.addColorStop(0, b.color); g.addColorStop(1, b.dark); if (gradCache.size > 40) gradCache.clear(); gradCache.set(key, g); }
      // orbits (behind the globe's far half are not occluded: schematic)
      const list: Craft[] = []; const orbiters: Craft[] = [];
      for (const c of CRAFTS) {
        if (placeBody(c) !== id || launchMs(c) > ms || inTransit(c, ms) || !passes(c, f, ms)) continue;
        list.push(c); if (c.place.t === "orbit" || c.place.t === "leo" || c.place.t === "heo") orbiters.push(c);
      }
      const maxR = 0.47 * Math.min(W, H);
      const ellipseOf = (c: Craft) => {
        const p = c.place as { peri?: number; apo?: number; alt?: number };
        const rp = 1 + ((p.peri ?? p.alt ?? 0) / b.radius), ra = 1 + ((p.apo ?? p.alt ?? 0) / b.radius);
        const rd = (r: number) => Math.min(maxR, Rg * Math.max(1.12, 1 + 0.55 * Math.log(r)) + (hash(c.id) % 5) * 0.025 * Rg);
        const a1 = rd(rp), a2 = rd(ra), A = (a1 + a2) / 2, C = (a2 - a1) / 2, Bm = Math.sqrt(Math.max(1, A * A - C * C));
        const rot = ((hash(c.id) % 360) * D2R);
        return { A, C, Bm, rot, w: 1.2 / Math.pow(Math.max(1, ra), 0.75) };
      };
      ctx.lineWidth = 1;
      for (const c of orbiters) {
        const e = ellipseOf(c); ctx.strokeStyle = c.id === sel ? "rgba(227,164,69,.9)" : "rgba(141,148,140,.35)";
        ctx.beginPath(); ctx.ellipse(cx - e.C * Math.cos(e.rot), cy - e.C * Math.sin(e.rot), e.A, e.Bm, e.rot, 0, TAU); ctx.stroke();
      }
      if (id === "saturn") { ctx.strokeStyle = "rgba(226,203,150,.6)"; ctx.lineWidth = Rg * 0.18; ctx.beginPath(); ctx.ellipse(cx, cy, Rg * 1.65, Rg * 0.5, -0.25, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, Rg, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Rg, 0, TAU); ctx.clip();
      ctx.fillStyle = b.dark;
      if (b.features) for (const [la, lo, sz] of b.features) { project(la, lo, cx, cy, Rg); if (proj.c > 0.05) { ctx.globalAlpha = 0.45 * proj.c; ctx.beginPath(); ctx.ellipse(proj.x, proj.y, Rg * sz * 0.7 * Math.max(0.3, proj.c), Rg * sz * 0.5, 0, 0, TAU); ctx.fill(); } }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let lo = -180; lo < 180; lo += 30) { let pen = false; for (let la = -90; la <= 90; la += 6) { project(la, lo, cx, cy, Rg); if (proj.c > 0) { if (pen) ctx.lineTo(proj.x, proj.y); else ctx.moveTo(proj.x, proj.y); pen = true; } else pen = false; } }
      for (let la = -60; la <= 60; la += 30) { let pen = false; for (let lo = -180; lo <= 180; lo += 6) { project(la, lo, cx, cy, Rg); if (proj.c > 0) { if (pen) ctx.lineTo(proj.x, proj.y); else ctx.moveTo(proj.x, proj.y); pen = true; } else pen = false; } }
      ctx.stroke();
      const sh = ctx.createLinearGradient(cx - Rg, cy, cx + Rg, cy); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.45)"); ctx.fillStyle = sh; ctx.fillRect(cx - Rg, cy - Rg, Rg * 2, Rg * 2);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(cx, cy, Rg, 0, TAU); ctx.stroke();
      nHits = 0;
      // orbiters
      ctx.textAlign = "center"; ctx.font = "11px var(--font-sans, sans-serif)";
      for (const c of orbiters) {
        const e = ellipseOf(c), isSel = c.id === sel;
        const a = (hash(c.id) % 628) / 100 + (reduce ? 0 : t * e.w);
        const ex = e.A * Math.cos(a), ey = e.Bm * Math.sin(a), cr = Math.cos(e.rot), sr = Math.sin(e.rot);
        const x = cx - e.C * cr + ex * cr - ey * sr, y = cy - e.C * sr + ex * sr + ey * cr;
        drawCraft(ctx, c.id, x, y, isSel ? 14 : 10, t); ring(x, y, isSel ? 18 : 13, (STATUS_COLOR[statusAt(c, ms) ?? "active"]) + (isSel ? "ff" : "88"), isSel ? 2 : 1);
        if (isSel || orbiters.length <= 6) { ctx.fillStyle = "#e7e2d6"; ctx.fillText(c.name, x, y + 25); }
        addHit("craft", c.id, x, y, 18);
      }
      // surface sites (cluster)
      let n = 0; const loc: Craft[] = [];
      for (const c of list) {
        if (c.place.t !== "surface") continue;
        if (c.place.lat === null || c.place.lon === null) { loc.push(c); continue; }
        project(c.place.lat, c.place.lon, cx, cy, Rg);
        if (proj.c <= 0.02) continue;
        items[n].x = proj.x; items[n].y = proj.y; items[n].id = c.id; itemIdx[n] = CRAFTS.indexOf(c); n++;
      }
      const nc = clus.run(items, n, 22);
      for (let ci = 0; ci < nc; ci++) {
        const cl = clus.clusters[ci];
        if (cl.n === 1) {
          const c = CRAFTS[itemIdx[cl.first]], x = items[cl.first].x, y = items[cl.first].y, isSel = c.id === sel;
          const col = STATUS_COLOR[statusAt(c, ms) ?? "active"];
          ctx.fillStyle = col; ctx.strokeStyle = "#05070b"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, isSel ? 6 : 4.5, 0, TAU); ctx.fill(); ctx.stroke();
          if (isSel) { drawCraft(ctx, c.id, x, y - 30, 16, t); ring(x, y, 11, "#e3a445", 2); ctx.fillStyle = "#e7e2d6"; ctx.fillText(c.name, x, y + 22); }
          else if (Rg > 130 || n <= 6) { ctx.fillStyle = "rgba(231,226,214,.85)"; ctx.fillText(c.name.length > 18 ? c.name.slice(0, 17) + "\u2026" : c.name, x, y + 14); }
          addHit("craft", c.id, x, y, 16);
        } else {
          ctx.fillStyle = "rgba(28,36,44,.95)"; ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cl.x, cl.y, 10 + Math.min(5, cl.n), 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#e7e2d6"; ctx.fillText(String(cl.n), cl.x, cl.y + 0.5);
          addHit("cluster", String(ci), cl.x, cl.y, 18 + cl.n, cl.x, cl.y);
        }
      }
      // unlocated
      bodyLoc.current = loc;
      const locKey = loc.map((craft) => craft.id).join(",");
      if (locKey !== bodyLocKey.current) { bodyLocKey.current = locKey; setLocTick((v) => v + 1); }
      ctx.textAlign = "left";
    };

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (document.hidden) return;
      const u = ui.current;
      if (u.playing) {
        ms = Math.min(TODAY_MS, ms + u.speed * dt * 86400000);
        if (now - lastFlush > 100 || ms >= TODAY_MS) { lastFlush = now; useAtlas.getState().setDate(ms); }
        if (ms >= TODAY_MS) setPlaying(false);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (u.bodyView) drawBody(u.bodyView, now / 1000); else drawSolar(now / 1000);
      raf = requestAnimationFrame(frame);
    };

    // ---------- input
    const local = (e: PointerEvent | WheelEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zoomAt = (px: number, py: number, factor: number) => {
      if (ui.current.bodyView) { bv.zoom = Math.min(10, Math.max(0.6, bv.zoom * factor)); return; }
      const k2 = Math.min(view.fit * 500, Math.max(view.fit * 0.7, view.k * factor)), f = k2 / view.k;
      view.px = px - W / 2 - f * (px - W / 2 - view.px); view.py = py - H / 2 - f * (py - H / 2 - view.py); view.k = k2;
    };
    const onDown = (e: PointerEvent) => { cv.setPointerCapture(e.pointerId); const p = local(e); pointers.set(e.pointerId, p); if (pointers.size === 1) { downAt = performance.now(); moved = 0; } if (pointers.size === 2) { const [a, b] = Array.from(pointers.values()); pinch = Math.hypot(a.x - b.x, a.y - b.y); } };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId); if (!prev) return; const p = local(e);
      if (pointers.size === 1) {
        const dx = p.x - prev.x, dy = p.y - prev.y; moved += Math.abs(dx) + Math.abs(dy);
        if (ui.current.bodyView) { const Rg = Math.min(W, H) * 0.2 * bv.zoom; bv.lon0 -= dx / Rg; bv.lat0 = Math.max(-1.4, Math.min(1.4, bv.lat0 + dy / Rg)); } else { view.px += dx; view.py += dy; }
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, p); const [a, b] = Array.from(pointers.values()); const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch); pinch = d; moved += 10;
      }
      pointers.set(e.pointerId, p);
    };
    const onUp = (e: PointerEvent) => {
      const p = local(e); const wasOne = pointers.size === 1; pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0;
      if (!wasOne || moved > 8 || performance.now() - downAt > 600) return;
      let best: Hit | null = null, bd = 1e9;
      for (let i = 0; i < nHits; i++) { const h = hits[i], d = Math.hypot(h.x - p.x, h.y - p.y); if (d < h.r + 8 && d < bd && (!best || h.kind !== "body" || best.kind === "body")) { best = h; bd = d; } }
      // prefer craft/cluster over body when overlapping
      for (let i = 0; i < nHits; i++) { const h = hits[i], d = Math.hypot(h.x - p.x, h.y - p.y); if (h.kind !== "body" && d < h.r + 8 && d <= bd + 6) { best = h; bd = d; } }
      if (!best) { useAtlas.getState().select(null); return; }
      if (best.kind === "craft") useAtlas.getState().select(best.id);
      else if (best.kind === "cluster") {
        if (ui.current.bodyView) zoomAt(best.cx, best.cy, 2); else zoomAt(best.cx, best.cy, 2.4);
        const cl = clus.clusters[Number(best.id)]; if (cl && view.k >= view.fit * 499) useAtlas.getState().select(cl.ids[0]);
      } else if (best.kind === "body") setBodyView(best.id as BodyId);
    };
    const onCancel = (e: PointerEvent) => { pointers.delete(e.pointerId); pinch = 0; moved = 10; };
    const onWheel = (e: WheelEvent) => { e.preventDefault(); const p = local(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015)); };
    cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onCancel); cv.addEventListener("lostpointercapture", onCancel);
    cv.addEventListener("wheel", onWheel, { passive: false });
    const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
    const visibility = () => {
      cancelAnimationFrame(raf); last = performance.now(); pointers.clear(); pinch = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", visibility); visibility();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); unsub(); document.removeEventListener("visibilitychange", visibility); cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onCancel); cv.removeEventListener("lostpointercapture", onCancel); cv.removeEventListener("wheel", onWheel); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bodyLoc = useRef<Craft[]>([]);
  const bodyLocKey = useRef("");
  const [, setLocTick] = useState(0);
  const btn = "pointer-events-auto min-h-11 min-w-11 whitespace-nowrap rounded-lg border border-border bg-surface/95 px-3 py-1.5 text-xs text-fg backdrop-blur hover:bg-surface-2";
  const zoomBtn = (f: number) => () => { const cv = cvRef.current; if (cv) cv.dispatchEvent(new WheelEvent("wheel", { deltaY: -Math.log(f) / 0.0015, clientX: cv.getBoundingClientRect().left + cv.clientWidth / 2, clientY: cv.getBoundingClientRect().top + cv.clientHeight / 2, cancelable: true })); };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg text-fg" role="dialog" aria-label="Mission Map">
      <div ref={wrapRef} className="relative min-h-0 flex-1 overflow-hidden">
        <canvas ref={cvRef} className="absolute inset-0 touch-none" aria-label={bodyView ? `${BODIES[bodyView].name} view` : "Solar System map"} />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <div className="flex flex-col gap-1.5">
            <button onClick={bodyView ? () => setBodyView(null) : onExit} className={btn} aria-label={bodyView ? "Back to Solar System" : "Exit Mission Map"}>{bodyView ? "\u2190 Solar System" : "\u2190 Exit"}</button>
            <div className="pointer-events-none rounded-lg bg-bg/70 px-2 py-1 text-[11px] leading-tight text-muted backdrop-blur">
              <div className="font-display text-sm text-fg">{bodyView ? BODIES[bodyView].name : "Mission Map"}</div>
              {bodyView ? "Not to scale \u00B7 drag to rotate \u00B7 orbits schematic" : `Top-down ecliptic \u00B7 ${sqrtScale ? "compressed (\u221Ar) scale" : "linear scale"} \u00B7 positions approximate`}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <button onClick={() => setSheet((v) => !v)} className={btn} aria-expanded={sheet}>{sheet ? "Hide filters" : "Filters & list"}</button>
            {!bodyView && <button onClick={() => setSqrtScale((v) => !v)} className={btn}>Scale: {sqrtScale ? "\u221A" : "linear"}</button>}
            <div className="flex gap-1.5"><button onClick={zoomBtn(1.6)} className={btn + " px-3"} aria-label="Zoom in">+</button><button onClick={zoomBtn(1 / 1.6)} className={btn + " px-3"} aria-label="Zoom out">{"\u2212"}</button></div>
          </div>
        </div>
        {bodyView && (
          <div className="pointer-events-auto absolute inset-x-2 top-[104px] flex gap-1.5 overflow-x-auto [scrollbar-width:none] md:top-2 md:left-1/2 md:right-auto md:max-w-[50%] md:-translate-x-1/2">
            {bodiesWithCraft.map((b) => <button key={b} onClick={() => setBodyView(b)} aria-pressed={b === bodyView} className={`min-h-11 shrink-0 rounded-full border px-2.5 py-1 text-xs ${b === bodyView ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface/90 text-muted"}`}>{BODIES[b].name}</button>)}
          </div>
        )}
        {bodyView && bodyLoc.current.length > 0 && (
          <div className="pointer-events-auto absolute inset-x-2 bottom-2 rounded-lg border border-border bg-surface/90 p-2 text-xs backdrop-blur">
            <div className="mb-1 text-muted">No fixed location (re-entered / ended):</div>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">{bodyLoc.current.map((c) => <button key={c.id} onClick={() => select(c.id)} className={`min-h-11 rounded-full border px-2 py-0.5 ${c.id === selected ? "border-primary text-primary" : "border-border text-fg"}`}>{c.name}</button>)}</div>
          </div>
        )}
        {sheet && (
          <aside className="pointer-events-auto absolute inset-x-2 top-14 bottom-2 z-10 flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-surface/95 p-3 backdrop-blur md:inset-x-auto md:right-2 md:top-2 md:w-[360px]" aria-label="Filters and craft list">
            <div className="flex items-center justify-between"><h2 className="font-display text-base">Spacecraft Atlas</h2><button onClick={() => setSheet(false)} className="min-h-11 min-w-11 rounded-md px-2 py-1 text-muted hover:text-fg" aria-label="Close filters">{"\u2715"}</button></div>
            <FilterBar compact />
            <p className="text-xs text-muted">{list.length} craft at this date · tap one to locate it</p>
            <ul className="-mx-1 min-h-0 flex-1 overflow-y-auto">{list.map((c) => <li key={c.id}><CraftRow craft={c} active={c.id === selected} onPick={() => { select(c.id); setSheet(false); }} /></li>)}{list.length === 0 ? <li className="px-2 py-4 text-center text-xs text-muted">No spacecraft match these filters at this date.</li> : null}</ul>
          </aside>
        )}
      </div>
      <div className="flex max-h-[48vh] flex-col gap-2 overflow-y-auto border-t border-border bg-surface/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {craft && <div className="max-h-[30vh] overflow-y-auto"><DetailCard craft={craft} onClose={() => select(null)} onShowBody={showBody} /></div>}
        <Timeline playing={playing} onPlay={() => { if (!playing && dateMs >= TODAY_MS) useAtlas.getState().setDate(START_MS); setPlaying((v) => !v); }} speed={speed} onSpeed={setSpeed} />
      </div>
    </div>
  );
}
