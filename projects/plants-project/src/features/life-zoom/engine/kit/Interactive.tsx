'use client';
/** Kit API FROZEN (signature). Visuals upgraded: hover outline + glow, focus selection ring, keyboard-cursor ring. Props unchanged. */
import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending, BackSide, Box3, Color, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, Quaternion, RingGeometry, Sprite, SpriteMaterial, Vector3,
  type Group, type Object3D,
} from 'three';
import { getLevel, getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import type { NodeId, Vec3 } from '../../core/types';
import { getGlowTexture } from '../fx';
import { clearPush, focusPointForNode, rig } from '../rig';
import { useEngine } from '../state';
import { clippedHit } from '../picking';

interface Props { id: NodeId; position?: Vec3; scale?: number; rotation?: Vec3; scaleOnHover?: boolean; children: ReactNode }

/** shared (never disposed) ring geometry: unit ring, scaled per use */
let ringGeo: RingGeometry | null = null;
const getRingGeo = () => (ringGeo ??= (() => { const g = new RingGeometry(0.93, 1, 72); g.userData.lzShared = true; return g; })());

interface Fx {
  hulls: Mesh[];
  hullMat: MeshBasicMaterial;
  glow: Sprite;
  glowMat: SpriteMaterial;
  sel: Mesh;
  selMat: MeshBasicMaterial;
  kb: Mesh;
  kbMat: MeshBasicMaterial;
  radius: number;
}

const noRaycast = () => undefined;
const lastClick = { id: '', t: 0 };

function buildFx(g: Group, accent: string): Fx {
  g.updateWorldMatrix(true, true);
  const box = new Box3().setFromObject(g);
  const centerW = box.getCenter(new Vector3());
  const sizeW = box.getSize(new Vector3());
  const ws = g.getWorldScale(new Vector3()).x || 1;
  let radius = Math.max(0.2, (sizeW.length() / 2) / ws);
  if (!Number.isFinite(radius)) radius = 0.6;
  const centerL = box.isEmpty() ? new Vector3() : g.worldToLocal(centerW.clone());

  const col = new Color(accent);
  const hullMat = new MeshBasicMaterial({ color: col, side: BackSide, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false });
  const hulls: Mesh[] = [];
  const S = 1.06;
  g.traverse((o: Object3D) => {
    const m = o as Mesh;
    if (hulls.length >= 24 || !m.isMesh || !m.geometry || (m as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || (m as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) return;
    if (m.userData.lzFx) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const c = m.geometry.boundingSphere?.center ?? new Vector3();
    const h = new Mesh(m.geometry, hullMat);
    h.userData.lzFx = true;
    h.scale.setScalar(S);
    h.position.copy(c).multiplyScalar(1 - S);
    h.raycast = noRaycast;
    h.visible = false;
    h.renderOrder = 5;
    m.add(h);
    hulls.push(h);
  });

  const glowMat = new SpriteMaterial({ map: getGlowTexture(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false });
  const glow = new Sprite(glowMat);
  glow.position.copy(centerL);
  glow.scale.setScalar(radius * 3.4);
  glow.raycast = noRaycast;
  glow.visible = false;
  glow.userData.lzFx = true;
  glow.renderOrder = 4;
  g.add(glow);

  const selMat = new MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: DoubleSide, toneMapped: false, fog: false });
  const sel = new Mesh(getRingGeo(), selMat);
  sel.position.copy(centerL);
  sel.scale.setScalar(radius * 1.2);
  sel.raycast = noRaycast; sel.visible = false; sel.userData.lzFx = true; sel.renderOrder = 6;
  g.add(sel);

  const kbMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: DoubleSide, toneMapped: false, fog: false });
  const kb = new Mesh(getRingGeo(), kbMat);
  kb.position.copy(centerL);
  kb.scale.setScalar(radius * 1.42);
  kb.raycast = noRaycast; kb.visible = false; kb.userData.lzFx = true; kb.renderOrder = 6;
  g.add(kb);

  return { hulls, hullMat, glow, glowMat, sel, selMat, kb, kbMat, radius };
}

function disposeFx(f: Fx | null) {
  if (!f) return;
  f.hullMat.dispose(); f.glowMat.dispose(); f.selMat.dispose(); f.kbMat.dispose();
  f.hulls.forEach((h) => h.parent?.remove(h));
  f.glow.parent?.remove(f.glow); f.sel.parent?.remove(f.sel); f.kb.parent?.remove(f.kb);
}

/** Wrap any mesh/group that represents a NodeDef. Hover = outline + glow, click = focus (+ selection ring), double-tap/click = zoom in. */
export function Interactive({ id, position, scale = 1, rotation, scaleOnHover = true, children }: Props) {
  const ref = useRef<Group>(null);
  const fx = useRef<Fx | null>(null);
  const hl = useRef(0);
  const pulse = useRef(0);
  const q1 = useRef(new Quaternion()).current;
  const hovered = useLZ((s) => s.hoveredNode === id);
  const focused = useLZ((s) => s.focusedNode === id);
  const kbOn = useEngine((s) => s.kbNode === id);
  const quality = useLZ((s) => s.quality);

  useFrame(({ camera }, dtRaw) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(dtRaw, 0.05);
    const target = scale * (scaleOnHover && hovered ? 1.05 : 1) * (scaleOnHover && focused ? 1.03 : 1);
    g.scale.setScalar(MathUtils.damp(g.scale.x, target, 8, dt));
    const want = focused ? 1 : hovered ? 0.8 : 0;
    const active = want > 0 || hl.current > 0.01 || kbOn || (fx.current?.kbMat.opacity ?? 0) > 0.01;
    if (!active) {
      const f0 = fx.current;
      if (f0 && (f0.glow.visible || f0.sel.visible || f0.kb.visible)) {
        f0.hulls.forEach((m) => { m.visible = false; });
        f0.glow.visible = false; f0.sel.visible = false; f0.kb.visible = false;
        f0.selMat.opacity = 0; f0.kbMat.opacity = 0;
      }
      return;
    }
    if (!fx.current) {
      const lvl = getLevel(useLZ.getState().currentLevel);
      fx.current = buildFx(g, lvl?.theme.accent ?? '#2dd4bf');
    }
    const f = fx.current;
    hl.current = MathUtils.damp(hl.current, want, 10, dt);
    pulse.current += dt;
    const reduced = useLZ.getState().reducedMotion;
    const pul = reduced ? 1 : 1 + Math.sin(pulse.current * 3) * 0.04;
    const h = hl.current;
    const on = h > 0.01;
    f.hullMat.opacity = h * 0.5;
    f.hulls.forEach((m) => { m.visible = on; });
    f.glow.visible = on;
    f.glowMat.opacity = h * (focused ? 0.55 : 0.4);
    // billboard rings (parent world rotation cancelled)
    g.getWorldQuaternion(q1).invert().multiply(camera.quaternion);
    const selOn = focused;
    f.sel.visible = selOn || f.selMat.opacity > 0.01;
    f.selMat.opacity = MathUtils.damp(f.selMat.opacity, selOn ? 0.9 : 0, 10, dt);
    f.sel.quaternion.copy(q1);
    f.sel.scale.setScalar(f.radius * 1.2 * pul);
    f.kb.visible = kbOn || f.kbMat.opacity > 0.01;
    f.kbMat.opacity = MathUtils.damp(f.kbMat.opacity, kbOn ? 0.95 : 0, 12, dt);
    f.kb.quaternion.copy(q1);
    f.kb.scale.setScalar(f.radius * 1.42 * (reduced ? 1 : 1 + Math.sin(pulse.current * 5) * 0.03));
  });

  useEffect(() => () => { disposeFx(fx.current); fx.current = null; }, [id, quality]);
  useEffect(() => () => { if (useLZ.getState().hoveredNode === id) { useLZ.getState().hoverNode(null); document.body.style.cursor = 'auto'; } }, [id]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (clippedHit(e)) return;
    e.stopPropagation();
    if (useEngine.getState().transitioning || rig.locked || e.delta > 7 || performance.now() < rig.clickSuppressedUntil) return;
    const now = performance.now();
    if (now - rig.dblAt < 600) return; // already handled as a DOM-level double tap
    const s = useLZ.getState();
    // Native click count stays reliable when a slow frame delays event handling.
    const dbl = e.detail >= 2 || (lastClick.id === id && now - lastClick.t < 400);
    lastClick.id = id; lastClick.t = now;
    if (useEngine.getState().kbNode) useEngine.setState({ kbNode: null });
    if (dbl && getNode(id)?.zoomTo) {
      rig.autoTarget = id; rig.goalTarget.copy(e.point); rig.dblAt = now; clearPush(); s.zoomIntoNode(id);
    } else focusPointForNode(id, e.point);
  };

  return (
    <group
      ref={ref}
      userData={{ lzNodeId: id }}
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={onClick}
      onPointerOver={(e) => { if (clippedHit(e)) return; e.stopPropagation(); if (rig.locked) return; useLZ.getState().hoverNode(id); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { if (useLZ.getState().hoveredNode === id) useLZ.getState().hoverNode(null); document.body.style.cursor = 'auto'; }}
    >
      {children}
    </group>
  );
}
