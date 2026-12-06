'use client';
import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { AdditiveBlending, CatmullRomCurve3, Color, DoubleSide, Euler, MathUtils, Object3D, Mesh, Quaternion, TubeGeometry, Vector3, type Group, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Interactive, Pin, useLZ, useSimOutputs } from '../../engine/kit';
import type { QualityTier, Vec3 } from '../../core/types';
import { Anchored, Defer, Field, makeLeafGeometry, useFitK, qpick, rng, useAnimClock, useHighlight } from '../L01-sun-earth/shared';
import { sunInfo } from '../L02-ecosystem/sky';

/** X-ray amount (0 normal … 1 x-ray), shared by every part */
export const XrayCtx = createContext<{ current: number }>({ current: 0 });
const Y = new Vector3(0, 1, 0);
const v3 = (p: Vec3) => new Vector3(...p);

/* ------------------------------------------------------------------ plant skeleton */
export const STEM = new CatmullRomCurve3([v3([0, 0, 0]), v3([0.06, 0.7, 0]), v3([-0.04, 1.5, 0]), v3([0.03, 2.3, 0]), v3([0, 3.0, 0])]);
export function tOfY(y: number) { let best = 0, bd = 9; for (let t = 0; t <= 1.0001; t += 0.01) { const d = Math.abs(STEM.getPoint(t).y - y); if (d < bd) { bd = d; best = t; } } return best; }
export const stemUpTo = (y: number): Vec3[] => { const t = tOfY(y); return Array.from({ length: 9 }, (_, i) => STEM.getPoint((t * i) / 8).toArray() as Vec3); };

interface Branch { id: string; y: number; pts: Vec3[] }
export const BRANCHES: Branch[] = [
  { id: 'fruit', y: 1.15, pts: [[-0.5, 1.28, 0.1], [-1.0, 1.1, 0.15], [-1.2, 0.88, 0.15]] },
  { id: 'r1', y: 1.1, pts: [[0.5, 1.28, 0.1], [0.95, 1.38, 0.2]] },
  { id: 'hero', y: 1.85, pts: [[0.45, 2.1, 0.2], [0.95, 2.3, 0.3]] },
  { id: 'l2', y: 1.65, pts: [[-0.45, 1.85, 0.1], [-0.85, 2.0, 0.2]] },
  { id: 'flower', y: 2.2, pts: [[-0.4, 2.4, 0.2], [-0.85, 2.5, 0.3]] },
];
const branchPts = (b: Branch): Vec3[] => [STEM.getPoint(tOfY(b.y)).toArray() as Vec3, ...b.pts];
export const BR_END = (id: string): Vec3 => { const b = BRANCHES.find((x) => x.id === id)!; return b.pts[b.pts.length - 1]!; };

/* ------------------------------------------------------------------ roots */
const rr = rng(2024);
interface RootPath { pts: Vec3[]; lateral: boolean }
export const ROOTS: RootPath[] = (() => {
  const out: RootPath[] = [{ pts: [[0, 0, 0.02], [0.03, -0.55, 0.03], [-0.04, -1.2, 0.04], [0.03, -2.0, 0.03]], lateral: false }];
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 7; i++) {
    const y0 = -0.18 - i * 0.26, len = 0.7 + rr() * 0.9, z = 0.05 + rr() * 0.45;
    out.push({ pts: [[0, y0, 0.03], [side * len * 0.5, y0 - 0.1 - rr() * 0.08, z * 0.6], [side * len, y0 - 0.3 - rr() * 0.3, z]], lateral: true });
  }
  return out;
})();
export const ROOT_TIPS: Vec3[] = ROOTS.map((r) => r.pts[r.pts.length - 1]!);

export function Roots({ quality }: { quality: QualityTier }) {
  const xr = useContext(XrayCtx);
  const hl = useHighlight('L03.roots');
  const geo = useMemo(() => {
    const gs: TubeGeometry[] = [];
    const seg = qpick(quality, 10, 14, 18);
    ROOTS.forEach((r, i) => {
      const c = new CatmullRomCurve3(r.pts.map(v3));
      gs.push(new TubeGeometry(c, seg, i === 0 ? 0.035 : 0.017, 5, false));
      if (r.lateral) for (let k = 0; k < 2; k++) {
        const p = c.getPoint(0.55 + 0.3 * k), s = Math.sign(r.pts[2]![0]);
        gs.push(new TubeGeometry(new CatmullRomCurve3([p, p.clone().add(v3([s * 0.12, -0.15, 0.04])), p.clone().add(v3([s * 0.22, -0.34, 0.08 * (k ? -1 : 1)]))]), 8, 0.008, 4, false));
      }
    });
    const m = mergeGeometries(gs)!; gs.forEach((g) => g.dispose()); return m;
  }, [quality]);
  useEffect(() => () => geo.dispose(), [geo]);
  const hairs = useRef<InstancedMesh>(null);
  const nH = qpick(quality, 220, 420, 760);
  useEffect(() => {
    const m = hairs.current; if (!m) return;
    const r = rng(8), d = new Object3D(), q = new Quaternion(), dir = new Vector3(), tan = new Vector3();
    let i = 0;
    while (i < nH) {
      const root = ROOTS[1 + Math.floor(r() * (ROOTS.length - 1))]!;
      const c = new CatmullRomCurve3(root.pts.map(v3));
      const t = 0.4 + r() * 0.6; const p = c.getPoint(t); c.getTangent(t, tan);
      dir.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(tan).normalize();
      d.position.copy(p).addScaledVector(dir, 0.02);
      q.setFromUnitVectors(Y, dir); d.quaternion.copy(q);
      const l = 0.05 + r() * 0.06; d.scale.set(1, l, 1);
      d.position.addScaledVector(dir, l * 0.5);
      d.updateMatrix(); m.setMatrixAt(i++, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [nH]);
  const mat = useRef<MeshStandardMaterial>(null);
  useFrame(() => { if (mat.current) mat.current.emissive.setRGB(0.25 * hl.current, 0.18 * hl.current, 0.05 * hl.current); void xr; });
  return (
    <group>
      <Anchored id="L03.roots" at={[0, -1.1, 0.2]}>
        <mesh geometry={geo}><meshStandardMaterial ref={mat} color="#ead9b4" roughness={0.9} /></mesh>
        <instancedMesh ref={hairs} args={[undefined, undefined, nH]} frustumCulled={false}>
          <cylinderGeometry args={[0.0045, 0.003, 1, 4]} /><meshBasicMaterial color="#f5ecd5" />
        </instancedMesh>
        <mesh position={[0, -1.1, 0.2]}><boxGeometry args={[3.4, 2.1, 0.9]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Anchored>
      <Pin nodeId="L03.roots" position={[0.9, -2.3, 0.4]} />
    </group>
  );
}

/* ------------------------------------------------------------------ stem, branches, leaves */
interface LeafSpec { p: Vec3; dx: number; dz: number; pitch: number; s: number }
const LEAF_BR: LeafSpec[] = [
  { p: BR_END('r1'), dx: 0.8, dz: 0.9, pitch: 0.5, s: 1.0 },
  { p: BR_END('l2'), dx: -0.8, dz: 0.9, pitch: 0.55, s: 0.95 },
];
function stemLeaves(n: number): LeafSpec[] {
  const r = rng(99), out: LeafSpec[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), y = 0.5 + f * 2.35, side = i % 2 ? 1 : -1;
    const p = STEM.getPoint(tOfY(y)).toArray() as Vec3;
    out.push({ p, dx: side * (0.55 + r() * 0.25), dz: 0.8 + r() * 0.6, pitch: 0.8 - 0.35 * f + r() * 0.1, s: 0.85 - 0.35 * f + r() * 0.1 });
  }
  return out;
}
export const leafQuat = (dx: number, dz: number, pitch: number) => new Quaternion().setFromEuler(new Euler(-pitch, Math.atan2(-dx, -dz), 0, 'YXZ'));

export function Shoot({ quality }: { quality: QualityTier }) {
  const xr = useContext(XrayCtx);
  const clock = useAnimClock();
  const hlS = useHighlight('L03.stem-xylem');
  const hlP = useHighlight('L03.phloem');
  const leafGeo = useMemo(() => makeLeafGeometry(1, 0.7, 0.3, 0.12), []);
  const stemGeo = useMemo(() => new TubeGeometry(STEM, 32, 0.05, 8, false), []);
  const xylemGeo = useMemo(() => new TubeGeometry(new CatmullRomCurve3(STEM.getPoints(12).map((p) => p.clone().add(v3([-0.02, 0, 0])))), 24, 0.014, 6, false), []);
  const phloemGeo = useMemo(() => new TubeGeometry(new CatmullRomCurve3(STEM.getPoints(12).map((p) => p.clone().add(v3([0.022, 0, 0.005])))), 24, 0.011, 6, false), []);
  const brGeo = useMemo(() => BRANCHES.map((b) => new TubeGeometry(new CatmullRomCurve3(branchPts(b).map(v3)), 14, 0.02, 6, false)), []);
  const leaves = useMemo(() => [...stemLeaves(qpick(quality, 10, 14, 20)), ...LEAF_BR], [quality]);
  const inst = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const mats = useRef<MeshStandardMaterial[]>([]);
  const lmat = useRef<MeshStandardMaterial>(null);
  const xyM = useRef<MeshStandardMaterial>(null);
  const phM = useRef<MeshStandardMaterial>(null);
  useEffect(() => {
    const m = inst.current; if (!m) return;
    const c = new Color();
    leaves.forEach((_, i) => { c.setHSL(0.27 + (i % 4) * 0.008, 0.42, 0.7 + (i % 3) * 0.035); m.setColorAt(i, c); });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [leaves]);
  useFrame(() => {
    const t = clock.current, m = inst.current;
    if (m) {
      leaves.forEach((l, i) => {
        dummy.position.set(...l.p);
        dummy.quaternion.copy(leafQuat(l.dx, l.dz, l.pitch + Math.sin(t * 1.1 + i * 1.7) * 0.035));
        dummy.scale.setScalar(l.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    const x = xr.current;
    mats.current.forEach((mm) => { mm.opacity = MathUtils.lerp(0.55, 0.13, x); });
    if (lmat.current) lmat.current.opacity = MathUtils.lerp(1, 0.5, x);
    if (xyM.current) xyM.current.emissiveIntensity = 0.6 + 0.9 * x + hlS.current * 1.5;
    if (phM.current) phM.current.emissiveIntensity = 0.6 + 0.9 * x + hlP.current * 1.5;
  });
  const reg = (i: number) => (m: MeshStandardMaterial | null) => { if (m) mats.current[i] = m; };
  const stemRaycast = useMemo(() => function (this: Mesh, rc: Parameters<Mesh['raycast']>[0], hits: Parameters<Mesh['raycast']>[1]) { if (xr.current < 0.5) Mesh.prototype.raycast.call(this, rc, hits); }, [xr]);
  return (
    <group>
      {/* main stem: pickable as "xylem" unless X-ray is on (then the inner vessels are) */}
      <Anchored id="L03.stem-xylem" at={[0.05, 1.2, 0]}>
        <mesh geometry={stemGeo} raycast={stemRaycast} renderOrder={2}>
          <meshStandardMaterial ref={reg(0)} color="#58a83f" transparent opacity={0.55} depthWrite={false} roughness={0.7} />
        </mesh>
        <mesh geometry={xylemGeo}><meshStandardMaterial ref={xyM} color="#3b82f6" emissive="#2563eb" emissiveIntensity={0.6} /></mesh>
      </Anchored>
      <Anchored id="L03.phloem" at={[-0.6, 1.0, 0.1]}>
        <group>
          <mesh geometry={phloemGeo}><meshStandardMaterial ref={phM} color="#f59e0b" emissive="#d97706" emissiveIntensity={0.6} /></mesh>
          <mesh geometry={brGeo[0]} renderOrder={2}><meshStandardMaterial ref={reg(1)} color="#58a83f" transparent opacity={0.55} depthWrite={false} /></mesh>
          <mesh position={[-0.6, 1.0, 0.1]}><sphereGeometry args={[0.38, 8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      </Anchored>
      <Interactive id="L03.stem-xylem" scaleOnHover={false}>
        {brGeo.slice(1).map((g, i) => (
          <mesh key={i} geometry={g} renderOrder={2}><meshStandardMaterial ref={reg(i + 2)} color="#58a83f" transparent opacity={0.55} depthWrite={false} /></mesh>
        ))}
      </Interactive>
      <Interactive id="L03.leaf" scaleOnHover={false}>
        <instancedMesh ref={inst} args={[leafGeo, undefined, leaves.length]} frustumCulled={false}>
          <meshStandardMaterial ref={lmat} vertexColors side={DoubleSide} roughness={0.48} emissive="#194a1b" emissiveIntensity={0.16} transparent opacity={1} />
        </instancedMesh>
      </Interactive>
      <Pin nodeId="L03.stem-xylem" position={[0.4, 1.0, 0.2]} />
      <Pin nodeId="L03.phloem" position={[-0.6, 1.55, 0.2]} />
    </group>
  );
}

/* ------------------------------------------------------------------ flows along the plant's pipes */
interface PathFlowProps { paths: Vec3[][]; count: number; speed: number; color: string; size: number; seed?: number; jitter?: number; additive?: boolean; reverse?: boolean; opacity?: number }
/** particles that follow polylines (smooth spline), e.g. up the xylem or down the phloem */
export function PathFlow({ paths, count, speed, color, size, seed = 1, jitter = 0.012, additive = false, opacity = 1 }: PathFlowProps) {
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const N = 90;
  const samples = useMemo(() => paths.map((p) => new CatmullRomCurve3(p.map(v3)).getSpacedPoints(N)), [paths]);
  const parts = useMemo(() => { const r = rng(seed); return Array.from({ length: count }, () => ({ pi: Math.floor(r() * paths.length), ph: r(), sp: 0.85 + r() * 0.3, j: new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(jitter * 2), k: 0.7 + r() * 0.6 })); }, [count, paths.length, seed, jitter]);
  const phase = useRef(0), spd = useRef(speed);
  useFrame((_, dt) => {
    const m = mesh.current; if (!m) return;
    spd.current = MathUtils.damp(spd.current, speed, 3, dt);
    if (!useLZ.getState().reducedMotion) phase.current += Math.min(dt, 0.05) * spd.current;
    for (let i = 0; i < count; i++) {
      const p = parts[i]!, sm = samples[p.pi]!;
      const u = (p.ph + phase.current * p.sp) % 1, f = u * N, a = Math.floor(f), b = Math.min(N, a + 1), w = f - a;
      const A = sm[a]!, B = sm[b]!;
      dummy.position.set(A.x + (B.x - A.x) * w + p.j.x, A.y + (B.y - A.y) * w + p.j.y, A.z + (B.z - A.z) * w + p.j.z);
      dummy.scale.setScalar(size * p.k * Math.min(1, u / 0.05) * (1 - MathUtils.smoothstep(u, 0.95, 1)));
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={6}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color={color} toneMapped={false} transparent={additive || opacity < 1} opacity={opacity} depthTest={false} blending={additive ? AdditiveBlending : undefined} />
    </instancedMesh>
  );
}

const rev = (p: Vec3[]): Vec3[] => [...p].reverse();
const leafEnds: Vec3[] = [BR_END('r1'), BR_END('hero'), BR_END('l2')];
/** xylem: root tip → root base → up the stem → along a branch → leaf */
const XYLEM_PATHS: Vec3[][] = (() => {
  const out: Vec3[][] = [];
  const targets = [{ id: 'r1', y: 1.1 }, { id: 'hero', y: 1.85 }, { id: 'l2', y: 1.65 }, { id: 'flower', y: 2.2 }];
  let k = 0;
  for (const rp of ROOTS) for (const t of targets) {
    if ((k++ % 3) !== 0) continue;
    const br = BRANCHES.find((b) => b.id === t.id)!;
    out.push([...rev(rp.pts).map((p) => [p[0], p[1], p[2]] as Vec3), ...stemUpTo(t.y).slice(1), ...br.pts, [br.pts[br.pts.length - 1]![0] + (br.pts[br.pts.length - 1]![0] > 0 ? 0.25 : -0.25), br.pts[br.pts.length - 1]![1] + 0.1, br.pts[br.pts.length - 1]![2]]]);
  }
  const topY = 2.9;
  out.push([...rev(ROOTS[0]!.pts), ...stemUpTo(topY).slice(1)]);
  return out;
})();
/** phloem: leaf → branch → down the stem → fruit or root tip */
const PHLOEM_PATHS: Vec3[][] = (() => {
  const out: Vec3[][] = [];
  const src = [{ id: 'hero', y: 1.85 }, { id: 'r1', y: 1.1 }, { id: 'l2', y: 1.65 }];
  for (const s of src) {
    const br = BRANCHES.find((b) => b.id === s.id)!;
    const down = rev(stemUpTo(s.y));
    const leafSide: Vec3[] = [[br.pts[br.pts.length - 1]![0] + (br.pts[br.pts.length - 1]![0] > 0 ? 0.3 : -0.3), br.pts[br.pts.length - 1]![1] + 0.15, br.pts[br.pts.length - 1]![2] + 0.02], ...rev(br.pts)];
    const fb = BRANCHES.find((b) => b.id === 'fruit')!;
    // to fruit: leaf → branch → stem down to fruit junction → fruit stalk
    out.push([...leafSide, ...down.slice(0, 5), ...fb.pts]);
    // to roots (sink)
    const tip = ROOT_TIPS[1 + (out.length * 3) % (ROOT_TIPS.length - 1)]!;
    out.push([...leafSide, ...down, [0, -0.2, 0.03], ...ROOTS.find((r) => r.pts[r.pts.length - 1] === tip)!.pts]);
  }
  return out;
})();
const VAPOUR_PAIRS: [Vec3, Vec3][] = [...leafEnds, BR_END('hero'), BR_END('hero')].map((p) => [[p[0] + (p[0] > 0 ? 0.25 : -0.25), p[1] + 0.05, p[2] + 0.1], [p[0] + (p[0] > 0 ? 0.6 : -0.5), p[1] + 1.0, p[2] + 0.35]] as [Vec3, Vec3]);

export function Transport({ quality }: { quality: QualityTier }) {
  const out = useSimOutputs();
  const g = Math.min(1, out.grossRate / 24);
  return (
    <group>
      <PathFlow paths={XYLEM_PATHS} count={qpick(quality, 60, 100, 160)} speed={0.015 + 0.2 * out.stomatalOpenness} color="#60a5fa" size={0.022} seed={5} />
      <PathFlow paths={PHLOEM_PATHS} count={qpick(quality, 40, 70, 110)} speed={0.015 + 0.17 * g} color="#fde68a" size={0.024} seed={6} additive />
      <Field pairs={VAPOUR_PAIRS} count={qpick(quality, 24, 40, 64)} color="#bfdbfe" size={0.04} speed={0.015 + 0.12 * out.stomatalOpenness} seed={7} spread={0.12} wobble={0.05} opacity={0.75} />
    </group>
  );
}

/* ------------------------------------------------------------------ hero leaf (zoom target) */
export const HERO_LEAF_AT: Vec3 = BR_END('hero');
export function HeroLeaf() {
  const hl = useHighlight('L03.leaf');
  const clock = useAnimClock();
  const geo = useMemo(() => makeLeafGeometry(1, 0.62, 0.22, 0.14, 12, 8), []);
  const rib = useMemo(() => {
    // Follow the existing curved blade rather than drawing flat veins in front
    // of it. The whole vascular pattern remains one mesh/draw call.
    const point = (u: number, v: number) => {
      const w = Math.pow(Math.sin(Math.PI * Math.min(.999, v * .96 + .02)), .75) * (1 - .25 * v) * .31;
      return new Vector3(u * w, v, -.22 * v * v + .14 * Math.abs(u) * w * 2 + Math.sin(u * 3 + v * 5) * .004 + .008);
    };
    const pieces = [new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => point(0, i / 8))), 18, .006, 4, false)];
    for (const side of [-1, 1]) for (const v of [.2, .36, .52, .68, .8]) {
      pieces.push(new TubeGeometry(new CatmullRomCurve3([point(0, v), point(side * .45, v + .05), point(side * .86, v + .09)]), 7, .003, 3, false));
    }
    // A leaf is inspected from both sides; show the vein relief on its lower
    // surface as well, still merged into the same single drawable mesh.
    const backs = pieces.map(piece => piece.clone().translate(0, 0, -.016));
    pieces.push(...backs);
    const merged = mergeGeometries(pieces)!;
    pieces.forEach(piece => piece.dispose());
    return merged;
  }, []);
  useEffect(() => () => { geo.dispose(); rib.dispose(); }, [geo, rib]);
  const grp = useRef<Group>(null), glow = useRef<Mesh>(null);
  const q = useMemo(() => leafQuat(0.8, 1.0, 0.4), []);
  useFrame(() => {
    const t = clock.current;
    if (grp.current) grp.current.rotation.z = Math.sin(t * 1.0) * 0.02;
    if (glow.current) { (glow.current.material as { opacity: number }).opacity = 0.04 + hl.current * (0.2 + 0.04 * Math.sin(t * 2.4)); glow.current.scale.setScalar(1.06 + hl.current * 0.05); }
  });
  return (
    <group>
      <Anchored id="L03.leaf" at={[HERO_LEAF_AT[0] + 0.45, HERO_LEAF_AT[1] + 0.2, HERO_LEAF_AT[2]]}>
        <group position={HERO_LEAF_AT} quaternion={q} scale={1.25} ref={grp}>
          <mesh geometry={geo}><meshStandardMaterial vertexColors side={DoubleSide} color="#a8dc87" roughness={0.46} metalness={0.01} emissive="#1c7a24" emissiveIntensity={0.16 + hl.current * 0.3} /></mesh>
          <mesh geometry={rib}><meshStandardMaterial color="#c8e49b" roughness={0.6} /></mesh>
          <mesh ref={glow} geometry={geo} position={[0, -0.03, -0.03]}><meshBasicMaterial color="#99e0a4" transparent opacity={0.06} side={DoubleSide} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        </group>
      </Anchored>
      <Defer><Pin nodeId="L03.leaf" position={[HERO_LEAF_AT[0] + 0.5, HERO_LEAF_AT[1] + 1.05, HERO_LEAF_AT[2]]} alwaysVisible /></Defer>
    </group>
  );
}

/* ------------------------------------------------------------------ fruit with starch accumulating */
export const FRUIT_AT: Vec3 = [-1.2, 0.6, 0.15];
export function Fruit({ quality }: { quality: QualityTier }) {
  const out = useSimOutputs();
  const hl = useHighlight('L03.fruit-storage');
  const inst = useRef<InstancedMesh>(null);
  const bar = useRef<HTMLDivElement>(null);
  const fill = useRef(0.15);
  const N = qpick(quality, 40, 70, 110);
  const dummy = useMemo(() => new Object3D(), []);
  const pts = useMemo(() => { const r = rng(31); return Array.from({ length: N }, () => { const v = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(0.19 * Math.cbrt(r())); return { v, s: 0.016 + r() * 0.012 }; }); }, [N]);
  const g = Math.min(1, out.grossRate / 24);
  const hold = useRef(0);
  useFrame((_, dt) => {
    if (!useLZ.getState().reducedMotion) {
      if (fill.current >= 1) { hold.current += dt; if (hold.current > 2.5) { fill.current = 0.1; hold.current = 0; } }
      else fill.current = Math.min(1, fill.current + dt * (0.01 + 0.06 * g));
    }
    const m = inst.current; if (!m) return;
    const vis = Math.floor(N * fill.current);
    m.count = Math.max(1, vis);
    for (let i = 0; i < vis; i++) { const p = pts[i]!; dummy.position.set(p.v.x, p.v.y, p.v.z); dummy.scale.setScalar(p.s * (1 + hl.current * 0.4)); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
    m.instanceMatrix.needsUpdate = true;
    if (bar.current) bar.current.style.width = `${Math.round(fill.current * 100)}%`;
  });
  const lang = useLZ((s) => s.lang);
  return (
    <group>
      <Anchored id="L03.fruit-storage" at={FRUIT_AT}>
        <group position={FRUIT_AT}>
          <mesh><sphereGeometry args={[0.27, 24, 18]} /><meshStandardMaterial color="#fb923c" transparent opacity={0.5} roughness={0.25} emissive="#9a3412" emissiveIntensity={0.25 + hl.current * 0.5} depthWrite={false} /></mesh>
          <instancedMesh ref={inst} args={[undefined, undefined, N]} frustumCulled={false}>
            <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#fff7d6" emissive="#f5e6a8" emissiveIntensity={0.4} />
          </instancedMesh>
          <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.012, 0.02, 0.1, 6]} /><meshStandardMaterial color="#58a83f" /></mesh>
        </group>
      </Anchored>
      <Pin nodeId="L03.fruit-storage" position={[FRUIT_AT[0], FRUIT_AT[1] - 0.55, FRUIT_AT[2]]} />
      <Defer>
        <Pin nodeId="L03.shoot-bud" position={[0, 3.6, 0]} />
      </Defer>
      <GroupHtml at={[FRUIT_AT[0], FRUIT_AT[1] - 0.4, FRUIT_AT[2] + 0.1]} lang={lang} barRef={bar} />
    </group>
  );
}
function GroupHtml({ at, lang, barRef }: { at: Vec3; lang: string; barRef: React.RefObject<HTMLDivElement | null> }) {
  const fk = useFitK(7.8, 6.9);
  return (
    <Defer>
      <Html position={at} center distanceFactor={10 * Math.max(0.6, fk)} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`${lang === 'ur' ? 'lz-ur' : ''} w-28 rounded-lg border border-amber-200/30 bg-slate-900/70 px-2 py-1 text-center text-[10px] text-amber-100 backdrop-blur`}>
          {lang === 'ur' ? 'ذخیرہ شدہ نشاستہ' : 'Starch stored'}
          <div className="mt-1 h-1 w-full overflow-hidden rounded bg-white/10"><div ref={barRef} className="h-full w-0 bg-amber-200" /></div>
        </div>
      </Html>
    </Defer>
  );
}

/* ------------------------------------------------------------------ flower & shoot bud */
export function Flower() {
  const hl = useHighlight('L03.flower');
  const g = useRef<Group>(null);
  const clock = useAnimClock();
  useFrame(() => { if (g.current) { g.current.rotation.z = Math.sin(clock.current * 1.3) * 0.08; g.current.scale.setScalar(1 + hl.current * 0.15); } });
  const at = BR_END('flower');
  return (
    <group>
      <Interactive id="L03.flower" position={at}>
        <group ref={g}>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} rotation={[0, 0, (i / 6) * 6.28]} position={[Math.cos((i / 6) * 6.28) * 0.11, Math.sin((i / 6) * 6.28) * 0.11, 0]} scale={[0.1, 0.07, 0.03]}>
              <sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#f472b6" emissive="#be185d" emissiveIntensity={0.3} />
            </mesh>
          ))}
          <mesh><sphereGeometry args={[0.065, 12, 10]} /><meshStandardMaterial color="#facc15" emissive="#a16207" emissiveIntensity={0.5} /></mesh>
          <mesh><sphereGeometry args={[0.3, 8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      </Interactive>
      <Pin nodeId="L03.flower" position={[at[0], at[1] + 0.45, at[2]]} />
    </group>
  );
}

export function ShootBud() {
  const hl = useHighlight('L03.shoot-bud');
  const m = useRef<Mesh>(null);
  const clock = useAnimClock();
  useFrame(() => { if (m.current) { const k = 1 + 0.08 * Math.sin(clock.current * 2.4) + hl.current * 0.2; m.current.scale.set(k, 1.5 * k, k); } });
  return (
    <Interactive id="L03.shoot-bud" position={[0, 3.0, 0]}>
      <mesh ref={m} scale={[1, 1.5, 1]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color="#bef264" emissive="#65a30d" emissiveIntensity={0.7} /></mesh>
      <mesh position={[0.08, -0.05, 0]} rotation={[0, 0, -0.9]} scale={0.18}><primitive object={useMemo(() => makeLeafGeometry(1, 0.5, 0.2, 0.1, 6, 4), [])} attach="geometry" /><meshStandardMaterial color="#86efac" side={DoubleSide} /></mesh>
      <mesh><sphereGeometry args={[0.2, 8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </Interactive>
  );
}
