'use client';
/** Pointer-centred camera navigation. Scene changes follow the object under the pointer,
 * never the numerical order of the level catalogue. */
import { Box3, Vector3, type InstancedMesh, type Mesh, type Object3D } from 'three';
import { getNode } from '../core/registry';
import { useLZ } from '../core/store';
import type { LevelId, NodeId } from '../core/types';
import { useEngine } from './state';

export const HOME_DIST = 9;
export const HOME_DIR = new Vector3(0, 1.5, 9).normalize();
export const MIN_DIST = 0.15;
export const MAX_DIST = 48;
const DEFAULT_FOCUS_DIST = 3.5;
const PUSH_FULL = 0.32;
const PUSH_MIN_MS = 120;
const PUSH_IDLE_MS = 500;
const COOLDOWN_MS = 650;

export interface PointerPosition { x: number; y: number }
export interface SurfacePick {
  point: Vector3;
  nodeId: NodeId | null;
  /** A physical surface was hit. A camera-facing fallback plane is not a surface. */
  hit: boolean;
}
export interface CameraView { target: Vector3; position: Vector3; distance: number }
export interface NodeFocus { point: Vector3; scale: number }

export const rig = {
  goalTarget: new Vector3(),
  goalDist: Math.hypot(1.5, 9),
  curDist: Math.hypot(1.5, 9),
  minDist: MIN_DIST,
  maxDist: MAX_DIST,
  rate: 7,
  fovBase: 50,
  fovKick: 0,
  locked: false,
  controlsTarget: null as Vector3 | null,
  cameraPosition: null as Vector3 | null,
  /** Installed by CameraRig; does one raycast only when a gesture needs it. */
  pick: null as ((x: number, y: number) => SurfacePick | null) | null,
  locateNode: null as ((id: NodeId) => NodeFocus | null) | null,
  viewportCenter: null as (() => PointerPosition) | null,
  pointer: null as PointerPosition | null,
  anchor: null as SurfacePick | null,
  anchorPointer: null as PointerPosition | null,
  anchorAt: 0,
  anchorLevel: null as LevelId | null,
  push: 0,
  pushKind: null as 'in' | 'out' | null,
  pushNode: null as NodeId | null,
  pushStartAt: 0,
  lastPushAt: 0,
  cooldownUntil: 0,
  dblAt: 0,
  lastInteract: 0,
  clickSuppressedUntil: 0,
  /** Actual pointed node. Kept under the existing name for transition overlays. */
  autoTarget: null as NodeId | null,
  /** No scale-spine fallback: retained for compatibility with older scene helpers. */
  autoNext: null as LevelId | null,
  nudgeAz: 0,
  nudgePol: 0,
  nudgePanX: 0,
  nudgePanY: 0,
  homeDirection: false,
  goalDirection: HOME_DIR.clone(),
  hintShown: 0,
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const views = new Map<number, { levelId: LevelId; view: CameraView }>();
const overviews = new Map<LevelId, CameraView>();
let exactFocus: { id: NodeId; point: Vector3 } | null = null;
let frameInput: (() => void) | null = null;

/** One viewport batches simultaneous touch updates before the camera consumes its goals. */
export function registerFrameInput(run: () => void): () => void {
  frameInput = run;
  return () => { if (frameInput === run) frameInput = null; };
}

/** Wide diagram scenes supply their existing aspect-aware overview once mounted. */
export function setLevelOverview(levelId: LevelId, position: Vector3, target = new Vector3()): CameraView {
  const view = { position: position.clone(), target: target.clone(), distance: position.distanceTo(target) };
  overviews.set(levelId, view);
  return view;
}

export function levelOverview(levelId: LevelId): CameraView {
  return overviews.get(levelId) ?? { position: HOME_DIR.clone().multiplyScalar(HOME_DIST), target: new Vector3(), distance: HOME_DIST };
}

/** Scene presets and follow mode use the same goal as OrbitControls and pointer zoom. */
export function moveToView(view: CameraView) {
  rig.goalTarget.copy(view.target);
  rig.goalDist = view.distance;
  rig.goalDirection.copy(view.position).sub(view.target).normalize();
  rig.homeDirection = true;
  rig.maxDist = Math.max(MAX_DIST, view.distance * 1.5);
  clearPointerAnchor();
  clearPush();
  rig.lastInteract = performance.now();
}

/** Find a representative live target after Fit, instance and animated parent transforms.
 * Called only on selection; decorative selection effects never contribute to bounds. */
export function nodeFocusFromScene(scene: Object3D, id: NodeId): NodeFocus | null {
  const authored = getNode(id);
  if (!authored) return null;
  const preferred = new Vector3(...authored.position), bounds = new Box3(), piece = new Box3(), scale = new Vector3();
  let best: NodeFocus | null = null, bestDistance = Infinity;
  scene.updateWorldMatrix(true, true);
  const measure = (object: Object3D) => {
    if (!object.visible || object.userData.lzFx || object.userData.lzIgnorePick) return;
    if (object.userData.lzNodeId && object.userData.lzNodeId !== id) return;
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.geometry) {
      if ((mesh as InstancedMesh).isInstancedMesh) {
        const instances = mesh as InstancedMesh;
        instances.computeBoundingBox();
        if (instances.boundingBox) bounds.union(piece.copy(instances.boundingBox).applyMatrix4(mesh.matrixWorld));
      } else {
        // Morphing guard-cell buffers can keep an older box after their positions change.
        mesh.geometry.computeBoundingBox();
        if (mesh.geometry.boundingBox) bounds.union(piece.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
      }
    }
    object.children.forEach(measure);
  };
  scene.traverseVisible((object) => {
    if (object.userData.lzNodeId !== id || object.userData.lzFx || object.userData.lzIgnorePick) return;
    bounds.makeEmpty(); measure(object);
    if (bounds.isEmpty()) return;
    const point = bounds.getCenter(new Vector3()), distance = point.distanceToSquared(preferred);
    if (distance < bestDistance) {
      object.getWorldScale(scale);
      best = { point, scale: Math.max(0.01, Math.abs(scale.x)) };
      bestDistance = distance;
    }
  });
  return best;
}

function currentNode(id: NodeId | null) {
  if (!id || !id.startsWith(`${useLZ.getState().currentLevel}.`)) return undefined;
  return getNode(id);
}

export function clearPointerAnchor() {
  rig.anchor = null;
  rig.anchorPointer = null;
  rig.anchorLevel = null;
  rig.autoTarget = null;
  rig.autoNext = null;
}

export function setPointerPosition(x: number, y: number) {
  if (Number.isFinite(x) && Number.isFinite(y)) rig.pointer = { x, y };
}

/** History slots identify a visit, so two specimens in the same level keep separate views. */
export function rememberView(levelId: LevelId, visit: number) {
  if (!rig.cameraPosition || !rig.controlsTarget) return;
  for (const index of views.keys()) if (index > visit) views.delete(index);
  views.set(visit, { levelId, view: {
    position: rig.cameraPosition.clone(),
    target: rig.controlsTarget.clone(),
    distance: rig.cameraPosition.distanceTo(rig.controlsTarget),
  } });
}

export function savedView(levelId: LevelId, visit: number): CameraView | undefined {
  const saved = views.get(visit);
  return saved?.levelId === levelId ? saved.view : undefined;
}

/** A return is a shorter prefix of the same history, irrespective of physical scale. */
export function returnVisitIndex(previous: { history: LevelId[] }, current: { history: LevelId[]; currentLevel: LevelId }): number | null {
  const index = current.history.length;
  return index < previous.history.length && previous.history[index] === current.currentLevel
    && current.history.every((id, i) => id === previous.history[i]) ? index : null;
}

export function resetForLevel() {
  const view = levelOverview(useLZ.getState().currentLevel);
  rig.goalTarget.copy(view.target);
  rig.goalDist = view.distance;
  rig.goalDirection.copy(view.position).sub(view.target).normalize();
  rig.minDist = MIN_DIST;
  rig.maxDist = Math.max(MAX_DIST, view.distance * 1.5);
  rig.fovKick = 0;
  rig.homeDirection = false;
  exactFocus = null;
  clearPointerAnchor();
  clearPush();
}

/** Reframe the whole current scene, including its original orientation. */
export function resetView() {
  if (rig.locked) return;
  useLZ.getState().focusNode(null);
  useEngine.setState({ kbNode: null });
  resetForLevel();
  rig.homeDirection = true;
  rig.lastInteract = performance.now();
}

/** Closing an information card releases selection without moving the camera. */
export function focusOnNode(id: NodeId | null) {
  if (rig.locked) return;
  clearPush();
  clearPointerAnchor();
  if (!id) { exactFocus = null; return; }
  const n = currentNode(id);
  if (!n) return;
  const live = rig.locateNode?.(id);
  if (exactFocus?.id === id) rig.goalTarget.copy(exactFocus.point);
  else if (live) rig.goalTarget.copy(live.point);
  else rig.goalTarget.fromArray(n.position);
  exactFocus = null;
  rig.goalDist = clamp((n.focusDistance ?? DEFAULT_FOCUS_DIST) * (live?.scale ?? 1), MIN_DIST * 2, MAX_DIST * 0.8);
  rig.minDist = MIN_DIST;
  rig.homeDirection = false;
  rig.lastInteract = performance.now();
}

/** Live mesh positions can differ from authored label positions (instances, animation).
 * Use the point actually clicked as the orbit pivot. */
export function focusPointForNode(id: NodeId, point: Vector3) {
  if (rig.locked) return;
  exactFocus = { id, point: point.clone() };
  const s = useLZ.getState();
  const already = s.focusedNode === id;
  s.focusNode(id);
  if (already) focusOnNode(id);
}

function pickAt(p: PointerPosition, fresh = false): SurfacePick | null {
  const now = performance.now();
  const level = useLZ.getState().currentLevel;
  // A scroll burst keeps its original physical anchor while the camera catches up.
  // Moving the pointer intentionally starts a new target immediately.
  if (!fresh && rig.anchor && rig.anchorPointer && rig.anchorLevel === level
      && now - rig.anchorAt < 260
      && Math.hypot(p.x - rig.anchorPointer.x, p.y - rig.anchorPointer.y) < 7) {
    rig.anchorAt = now;
    return rig.anchor;
  }
  const picked = rig.pick?.(p.x, p.y) ?? null;
  rig.anchor = picked ? { ...picked, point: picked.point.clone() } : null;
  rig.anchorPointer = { ...p };
  rig.anchorLevel = level;
  rig.anchorAt = now;
  return rig.anchor;
}

export function focusAtPointer(x: number, y: number) {
  if (rig.locked) return;
  const pick = pickAt({ x, y }, true);
  if (!pick) return;
  if (pick.nodeId && currentNode(pick.nodeId)) focusPointForNode(pick.nodeId, pick.point);
  else {
    useLZ.getState().focusNode(null);
    rig.goalTarget.copy(pick.point);
    rig.goalDist = Math.max(MIN_DIST, rig.goalDist * 0.65);
    rig.lastInteract = performance.now();
  }
}

function selectedTarget(): NodeId | null {
  const s = useLZ.getState();
  // Pointed objects have priority over an old selection on another side of the scene.
  const h = currentNode(s.hoveredNode);
  if (h?.zoomTo) return h.id;
  const f = currentNode(s.focusedNode);
  if (f?.zoomTo) return f.id;
  return null;
}

/** Enter the pointed object; double-clicking empty space simply moves closer there. */
export function diveAtPointer(x?: number, y?: number): boolean {
  if (rig.locked) return false;
  const coordinates = x !== undefined && y !== undefined ? { x, y } : null;
  const pick = coordinates ? pickAt(coordinates, true) : null;
  const id = coordinates ? pick?.nodeId ?? null : selectedTarget();
  const n = currentNode(id);
  if (n?.zoomTo) {
    rig.autoTarget = n.id;
    if (pick?.hit) rig.goalTarget.copy(pick.point);
    rig.dblAt = performance.now();
    clearPush();
    useLZ.getState().zoomIntoNode(n.id);
    return true;
  }
  if (coordinates) {
    rig.dblAt = performance.now();
    applyZoom(-0.8, coordinates);
    return true;
  }
  return false;
}

let lastHintValue = -1;
let lastHintNode: NodeId | undefined;
let lastHintKind: 'in' | 'out' | undefined;
function setHint(h: { kind: 'in' | 'out'; value: number; nodeId?: NodeId } | null) {
  const v = h ? h.value : -1;
  if (h && h.nodeId === lastHintNode && h.kind === lastHintKind && Math.abs(v - lastHintValue) < 0.015) return;
  if (!h && lastHintValue === -1) return;
  lastHintValue = v; lastHintNode = h?.nodeId; lastHintKind = h?.kind;
  useEngine.setState({ zoomHint: h });
}

function fire(kind: 'in' | 'out', target: NodeId | null) {
  clearPush();
  rig.cooldownUntil = performance.now() + COOLDOWN_MS;
  const s = useLZ.getState();
  if (kind === 'in' && currentNode(target)?.zoomTo && target) {
    rig.autoTarget = target;
    s.zoomIntoNode(target);
  } else if (kind === 'out') s.back();
}

function accumulate(kind: 'in' | 'out', amount: number, target: NodeId | null) {
  const now = performance.now();
  if (rig.pushKind !== kind || rig.pushNode !== target) {
    rig.pushKind = kind; rig.pushNode = target; rig.push = 0;
  }
  if (rig.push === 0) rig.pushStartAt = now;
  rig.push += amount / PUSH_FULL;
  rig.lastPushAt = now;
  if (rig.push >= 1 && now - rig.pushStartAt >= PUSH_MIN_MS && now >= rig.cooldownUntil) {
    fire(kind, target);
    return;
  }
  rig.push = Math.min(rig.push, 0.99);
  setHint({ kind, value: rig.push, nodeId: target ?? undefined });
}

/** All wheel, pinch and +/- inputs pass through the same continuous dolly.
 * A screen coordinate means exactly that place; no coordinate uses the selected object
 * (keyboard/buttons), or the viewport centre if nothing is selected. */
export function applyZoom(logDelta: number, pointer?: PointerPosition) {
  if (rig.locked || !Number.isFinite(logDelta) || logDelta === 0 || useLZ.getState().openModal) return;
  const now = performance.now();
  rig.lastInteract = now;
  rig.homeDirection = false;
  const s = useLZ.getState();
  const explicit = !!pointer;
  const selected = explicit ? null : selectedTarget();
  const p = pointer ?? (!selected ? rig.viewportCenter?.() : null);
  const pick = p ? pickAt(p) : null;
  const target = explicit ? (pick?.hit ? pick.nodeId : null) : selected ?? (pick?.hit ? pick.nodeId : null);
  const node = currentNode(target);
  const enterNode = node?.zoomTo ? node : null;
  rig.autoTarget = enterNode?.id ?? null;
  rig.autoNext = null;
  const entryDistance = enterNode ? clamp((enterNode.focusDistance ?? DEFAULT_FOCUS_DIST) * 0.23, 0.32, 1.4) : MIN_DIST;
  const floor = Math.min(Math.max(MIN_DIST, entryDistance), Math.max(MIN_DIST, rig.goalDist));
  const wasClose = rig.goalDist <= floor * 1.015 && rig.curDist <= floor * 1.35;
  const wasFar = rig.goalDist >= rig.maxDist * 0.999 && rig.curDist >= rig.maxDist * 0.90;
  const oldDistance = rig.goalDist;
  const nextDistance = clamp(oldDistance * Math.exp(clamp(logDelta, -0.9, 0.9)), floor, rig.maxDist);
  const factor = nextDistance / Math.max(oldDistance, 0.001);
  // Scaling camera and target about a raycast point keeps that point under the cursor.
  // A fallback plane gives the same behaviour over empty areas, with no fake layer jump.
  if (pick) rig.goalTarget.lerp(pick.point, 1 - factor);
  rig.goalDist = nextDistance;
  rig.minDist = MIN_DIST;
  if (rig.pushKind && ((logDelta < 0) !== (rig.pushKind === 'in'))) clearPush();
  if (logDelta < 0 && wasClose && enterNode) accumulate('in', -logDelta, enterNode.id);
  else if (logDelta > 0 && wasFar && s.history.length) accumulate('out', logDelta, null);
  else if (rig.push > 0 && rig.pushNode !== enterNode?.id) clearPush();
}

export function tickRig(dt: number) {
  frameInput?.();
  const now = performance.now();
  if (rig.push > 0 && now - rig.lastPushAt > PUSH_IDLE_MS) {
    rig.push = Math.max(0, rig.push - dt * 1.1);
    if (rig.push === 0) clearPush();
    else setHint({ kind: rig.pushKind ?? 'in', value: rig.push, nodeId: rig.pushNode ?? undefined });
  }
  if (!rig.locked) rig.fovKick = useLZ.getState().reducedMotion ? 0 : rig.push * (rig.pushKind === 'out' ? -2 : 2.5);
}

export function clearPush() {
  rig.push = 0;
  rig.pushKind = null;
  rig.pushNode = null;
  setHint(null);
}

const lastTap = { t: 0, x: 0, y: 0, level: null as LevelId | null, node: null as NodeId | null, point: null as Vector3 | null };
export function registerTap(x: number, y: number): boolean {
  const now = performance.now();
  if (now < rig.clickSuppressedUntil || rig.locked) { lastTap.t = 0; return false; }
  const dbl = now - lastTap.t < 390 && Math.hypot(x - lastTap.x, y - lastTap.y) < 35;
  if (!dbl) {
    const pick = pickAt({ x, y }, true);
    lastTap.t = now; lastTap.x = x; lastTap.y = y;
    lastTap.level = useLZ.getState().currentLevel;
    lastTap.node = pick?.nodeId ?? null;
    lastTap.point = pick?.point.clone() ?? null;
    return false;
  }
  lastTap.t = 0;
  // The first tap starts a focus glide. Keep that physical target for the second tap
  // so camera motion cannot move the object away and accidentally select its neighbour.
  const first = lastTap.level === useLZ.getState().currentLevel ? currentNode(lastTap.node) : undefined;
  if (first?.zoomTo) {
    rig.autoTarget = first.id;
    if (lastTap.point) {
      rig.goalTarget.copy(lastTap.point);
      rig.anchor = { point: lastTap.point.clone(), nodeId: first.id, hit: true };
      rig.anchorLevel = lastTap.level;
    }
    rig.dblAt = now;
    clearPush();
    useLZ.getState().zoomIntoNode(first.id);
    return true;
  }
  return diveAtPointer(x, y);
}
