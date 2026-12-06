'use client';
/**
 * Cinematic zoom transition state machine (module singleton; ticked from <Stage/> inside the Canvas).
 *
 *  out  : camera dollies into the focused node (or pulls back), FOV kick, an iris/blur/brightness wash rises from that point
 *  hold : wash covers the screen → React swaps the scene (old one unmounts & is disposed) → wait until the new scene committed
 *  in   : wash recedes while the new scene grows/shrinks into place around the pivot, FOV settles
 *
 * Total ≈ 1.2 s (0.9–1.4 s), eased, never a blank/black frame (the wash is the destination level's sky colour).
 * reducedMotion: short crossfade only (≈ 0.35 s), no camera motion, no blur, no scale.
 */
import { Vector3, type PerspectiveCamera } from 'three';
import { getLevel } from '../core/registry';
import { useLZ } from '../core/store';
import type { LevelId, NodeId } from '../core/types';
import { clearPointerAnchor, clearPush, focusOnNode, levelOverview, MAX_DIST, MIN_DIST, rememberView, rig, savedView } from './rig';
import { useEngine } from './state';

export type Dir = 'in' | 'out' | 'jump';
type Phase = 'idle' | 'out' | 'hold' | 'in';

export const tr = {
  phase: 'idle' as Phase,
  t: 0,
  durOut: 0.55,
  durIn: 0.7,
  dir: 'jump' as Dir,
  reduced: false,
  blur: true,
  to: 'L01' as LevelId,
  restoreVisit: null as number | null,
  wash: 0,
  wash0: 0,
  iris: 0,
  cx: 0.5,
  cy: 0.5,
  sx: 0.5,
  sy: 0.5,
  frames: 0,
  ready: false,
  sceneScale: 1,
  scaleFrom: 1,
  scenePos: new Vector3(),
  pivot: new Vector3(),
  kickOut: 0,
  kickIn: 0,
  camera: null as PerspectiveCamera | null,
  washEl: null as HTMLElement | null,
  boxEl: null as HTMLElement | null,
  titleEl: null as HTMLElement | null,
  /** S11 cross-dissolve: DOM canvas holding the LAST rendered frame of the outgoing level; it keeps magnifying (or shrinking) and fades out over the incoming scene */
  ghostEl: null as HTMLCanvasElement | null,
  glCanvas: null as HTMLCanvasElement | null,
  capture: false,
  ghostHas: false,
  hasGhost: false,
  ghostK: 0,
  /** set by <Viewport/>: swap the mounted scene to the latest store level */
  onSwap: null as (() => void) | null,
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export interface BeginOpts { from: LevelId; to: LevelId; dir: Dir; reduced: boolean; lastFocus: NodeId | null; low: boolean; fromVisit: number; restoreVisit: number | null }

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const pb = parseInt(b.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const ch = (s: number) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function beginTransition(o: BeginOpts) {
  const cam = tr.camera;
  const toLevel = getLevel(o.to);
  const fromLevel = getLevel(o.from);
  if (!toLevel) return;
  const continuing = tr.phase !== 'idle';
  if (!continuing) rememberView(o.from, o.fromVisit);
  tr.to = o.to;
  tr.restoreVisit = o.restoreVisit;
  tr.dir = o.dir;
  tr.reduced = o.reduced;
  tr.blur = !o.reduced && !o.low;
  tr.wash0 = continuing ? tr.wash : 0;
  tr.t = 0;
  tr.phase = 'out';
  tr.ready = false;
  tr.frames = 0;
  rig.locked = true;
  clearPush();
  useEngine.setState({ transitioning: true, titleLevel: o.to, kbNode: null, drawerOpen: false });

  // pivot / start screen position
  const start = new Vector3(0, 0, 0);
  if (fromLevel && o.dir !== 'out') {
    const pivotId = rig.autoTarget ?? o.lastFocus;
    const fn = pivotId && pivotId.startsWith(o.from + '.') ? fromLevel.nodes.find((n) => n.id === pivotId) : undefined;
    const byEdge = fromLevel.nodes.find((n) => n.zoomTo === o.to);
    const node = fn ?? byEdge;
    if (rig.autoTarget && rig.anchor?.hit && rig.anchorLevel === o.from) start.copy(rig.anchor.point);
    else if (node) start.copy(rig.locateNode?.(node.id)?.point ?? new Vector3(...node.position));
  }
  tr.sx = 0.5; tr.sy = 0.5;
  if (cam && o.dir !== 'out') {
    const p = start.clone().project(cam);
    if (Number.isFinite(p.x) && Math.abs(p.x) < 2 && Math.abs(p.y) < 2) { tr.sx = clamp01((p.x + 1) / 2); tr.sy = clamp01((1 - p.y) / 2); }
  }
  tr.cx = tr.sx; tr.cy = tr.sy;

  if (o.reduced) {
    tr.durOut = 0.1; tr.durIn = 0.14;
    tr.scaleFrom = 1; tr.pivot.set(0, 0, 0); tr.kickOut = 0; tr.kickIn = 0;
  } else {
    const k = continuing ? 0.4 : 1;
    tr.durOut = (o.low ? 0.14 : 0.22) * k + 0.04;
    tr.durIn = o.low ? 0.22 : 0.34;
    if (o.dir === 'in') {
      rig.goalTarget.copy(start);
      rig.goalDist = Math.max(MIN_DIST, rig.curDist * 0.32);
      rig.minDist = MIN_DIST;
      tr.kickOut = 8; tr.kickIn = 5; tr.scaleFrom = 0.65; tr.pivot.set(0, 0, 0);
    } else if (o.dir === 'out') {
      rig.goalDist = Math.min(MAX_DIST * 1.6, rig.curDist * 1.8);
      rig.maxDist = MAX_DIST * 2;
      tr.kickOut = -5; tr.kickIn = -5; tr.scaleFrom = 1.5;
      const arr = toLevel.nodes.find((n) => n.zoomTo === o.from);
      tr.pivot.set(arr?.position[0] ?? 0, arr?.position[1] ?? 0, arr?.position[2] ?? 0);
    } else {
      tr.kickOut = 4; tr.kickIn = 3; tr.scaleFrom = 0.9; tr.pivot.set(0, 0, 0);
    }
    rig.rate = 6.5;
  }
  // wash colours = destination sky/accent
  const root = tr.washEl;
  if (root) {
    root.style.setProperty('--wash-sky', toLevel.theme.sky);
    root.style.setProperty('--wash-glow', mixHex(toLevel.theme.sky, toLevel.theme.accent, 0.45));
  }
  tr.iris = continuing ? 1 : 0;
}

/** First mount: start covered by the level's sky wash and reveal once the scene has committed (no flash). */
export function startIntro(levelId: LevelId, reduced: boolean) {
  tr.phase = 'hold';
  tr.t = 0;
  tr.frames = 0;
  tr.ready = false;
  tr.reduced = reduced;
  tr.blur = false;
  tr.dir = 'jump';
  tr.to = levelId;
  tr.restoreVisit = null;
  tr.wash = 1;
  tr.iris = 1;
  tr.cx = 0.5; tr.cy = 0.5;
  tr.durIn = reduced ? 0.16 : 0.4;
  tr.scaleFrom = 1;
  tr.kickIn = 0;
  tr.pivot.set(0, 0, 0);
  tr.sceneScale = 1;
  tr.capture = false; tr.ghostHas = false; tr.hasGhost = false; tr.ghostK = 0;
  rig.locked = true;
}

/** Called at the swap moment (wash fully covers the screen): reposition the camera for the incoming scene. */
/** called right after every rendered frame (see Stage): keeps the freshest frame of the outgoing scene in the ghost canvas */
export function captureGhost() {
  if (!tr.capture || !tr.glCanvas || !tr.ghostEl) return;
  const src = tr.glCanvas, g = tr.ghostEl;
  if (!src.width || !src.height) return;
  if (g.width !== src.width || g.height !== src.height) { g.width = src.width; g.height = src.height; }
  const ctx = g.getContext('2d');
  if (!ctx) return;
  try { ctx.drawImage(src, 0, 0); tr.ghostHas = true; } catch { tr.ghostHas = false; }
}

export function arrive() {
  const cam = tr.camera;
  const restore = tr.restoreVisit !== null ? savedView(tr.to, tr.restoreVisit) : undefined;
  const overview = levelOverview(tr.to);
  const target = restore?.target ?? overview.target;
  rig.controlsTarget?.copy(target);
  rig.goalTarget.copy(target);
  rig.minDist = MIN_DIST;
  rig.maxDist = Math.max(MAX_DIST, overview.distance * 1.5, (restore?.distance ?? 0) * 1.1);
  rig.goalDist = restore?.distance ?? overview.distance;
  rig.goalDirection.copy(overview.position).sub(overview.target).normalize();
  rig.homeDirection = false;
  clearPush();
  clearPointerAnchor();
  if (cam) {
    if (restore) cam.position.copy(restore.position);
    else {
      const mult = tr.reduced ? 1 : tr.dir === 'in' ? 1.35 : 1.1;
      cam.position.copy(overview.position).sub(target).multiplyScalar(mult).add(target);
    }
    cam.lookAt(target);
    cam.fov = rig.fovBase + (tr.reduced ? 0 : tr.kickIn);
    cam.updateProjectionMatrix();
    rig.curDist = cam.position.distanceTo(target);
  }
  rig.fovKick = 0;
  rig.rate = 6;
  tr.sceneScale = tr.scaleFrom;
  tr.scenePos.copy(tr.pivot).multiplyScalar(1 - tr.scaleFrom);
}

function applyDom() {
  const w = tr.wash;
  const el = tr.washEl;
  // with a captured ghost frame the cross-dissolve replaces the dip-to-colour: only a faint tint remains before the swap
  const ghostMode = !tr.reduced && (tr.hasGhost || tr.capture || (tr.phase === 'out' && tr.ghostHas));
  const wv = tr.hasGhost ? 0 : ghostMode ? w * 0.22 : w;
  const g = tr.ghostEl;
  if (g) {
    if (tr.hasGhost && (tr.phase === 'hold' || tr.phase === 'in')) {
      let k: number, op: number;
      if (tr.phase === 'hold') { tr.ghostK = clamp01(tr.t / 0.5) * 0.12; k = tr.ghostK; op = 1; }
      else { const p = clamp01(tr.t / tr.durIn); k = tr.ghostK + (1 - tr.ghostK) * easeOutCubic(p); op = 1 - smooth(0.02, 0.85, p); }
      const sc = tr.dir === 'out' ? lerp(1, 0.5, k) : tr.dir === 'in' ? lerp(1, 2.8, k) : lerp(1, 1.5, k);
      g.style.transform = `scale(${sc.toFixed(4)})`;
      g.style.opacity = op.toFixed(3);
      g.style.visibility = 'visible';
    } else { g.style.visibility = 'hidden'; g.style.opacity = '0'; }
  }
  if (el) {
    el.style.opacity = String(Math.min(1, wv * 1.04));
    el.style.visibility = wv > 0.002 ? 'visible' : 'hidden';
    el.style.setProperty('--x', `${(tr.cx * 100).toFixed(1)}%`);
    el.style.setProperty('--y', `${(tr.cy * 100).toFixed(1)}%`);
    el.style.setProperty('--r', `${(tr.reduced ? 220 : lerp(0, 220, tr.iris)).toFixed(1)}%`);
  }
  const box = tr.boxEl;
  if (box) box.style.filter = tr.blur && !tr.hasGhost && !ghostMode && w > 0.01 ? `blur(${(w * 3).toFixed(2)}px) brightness(${(1 + w * 0.3).toFixed(3)})` : '';
  const title = tr.titleEl;
  if (title) {
    // S11: no per-level title card in the flow — only shown if the next chunk is genuinely slow to arrive (> 0.9 s)
    const o = tr.reduced ? 0 : tr.phase === 'hold' && tr.t > 0.9 ? 1 : 0;
    title.style.opacity = String(o);
    title.style.visibility = o > 0.01 ? 'visible' : 'hidden';
  }
}

function finish() {
  tr.hasGhost = false; tr.capture = false; tr.ghostHas = false;
  tr.phase = 'idle';
  tr.wash = 0;
  tr.sceneScale = 1;
  tr.scenePos.set(0, 0, 0);
  rig.locked = false;
  rig.fovKick = 0;
  rig.rate = 7;
  rig.lastInteract = performance.now();
  rig.cooldownUntil = performance.now() + 500;
  useEngine.setState({ transitioning: false, titleLevel: null });
  applyDom();
  const f = useLZ.getState().focusedNode;
  if (f) focusOnNode(f);
}

/** advance the state machine; called every frame from <Stage/> */
export function tickTransition(dtRaw: number) {
  if (tr.phase === 'idle') return;
  // Camera transitions use elapsed time, rather than simulation substeps: low FPS must not turn a short zoom into a long lockout.
  const dt = Math.min(dtRaw, 0.25);
  tr.t += dt;
  if (tr.phase === 'out') {
    const p = clamp01(tr.t / tr.durOut);
    const e = easeInOut(p);
    tr.wash = lerp(tr.wash0, 1, e);
    tr.iris = tr.wash0 > 0 ? 1 : easeOutCubic(p);
    tr.cx = lerp(tr.sx, 0.5, e); tr.cy = lerp(tr.sy, 0.5, e);
    if (!tr.reduced) rig.fovKick = tr.kickOut * e;
    tr.capture = !tr.reduced && p > 0.4;
    if (p >= 1) {
      tr.capture = false; tr.hasGhost = tr.ghostHas && !tr.reduced;
      tr.phase = 'hold'; tr.t = 0; tr.frames = 0; tr.ready = false; tr.iris = 1;
      arrive();
      tr.onSwap?.();
    }
  } else if (tr.phase === 'hold') {
    tr.wash = 1;
    tr.frames++;
    if (tr.ready && tr.frames >= 2) { tr.phase = 'in'; tr.t = 0; tr.cx = 0.5; tr.cy = 0.5; }
  } else {
    const p = clamp01(tr.t / tr.durIn);
    tr.wash = 1 - easeInOut(p);
    const e = easeOutCubic(p);
    if (!tr.reduced) {
      tr.sceneScale = lerp(tr.scaleFrom, 1, e);
      tr.scenePos.copy(tr.pivot).multiplyScalar(1 - tr.sceneScale);
      rig.fovKick = tr.kickIn * (1 - e);
    }
    if (p >= 1) { finish(); return; }
  }
  applyDom();
}
