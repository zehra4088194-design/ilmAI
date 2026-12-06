'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CatmullRomCurve3, Color, DoubleSide, Euler, MathUtils, Object3D, Quaternion, TubeGeometry, Vector3, type Group, type InstancedMesh, type Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Interactive, Pin, useLZ, useSimOutputs } from '../../engine/kit';
import type { QualityTier, Vec3 } from '../../core/types';
import { Anchored, Defer, Field, makeLeafGeometry, qpick, rng, useAnimClock, useHighlight } from '../L01-sun-earth/shared';
import { BLOCK, CANOPY_POINTS, RAIN_CLOUD, RIVER_PTS } from './landscape';
import { sunInfo } from './sky';

export const PLANT_AT: Vec3 = [1.1, 0, 1.75];
const Y = new Vector3(0, 1, 0);

/* ------------------------------------------------------------------ roots drawn on the cutaway face */
function buildRoots(quality: QualityTier) {
  const r = rng(12);
  const geos: TubeGeometry[] = [];
  const seg = qpick(quality, 10, 14, 18);
  const tube = (pts: Vector3[], rad: number) => geos.push(new TubeGeometry(new CatmullRomCurve3(pts), seg, rad, 5, false));
  tube([new Vector3(0, 0, 0), new Vector3(0.03, -0.5, 0), new Vector3(-0.04, -1.1, 0), new Vector3(0.02, -1.75, 0)], 0.03);
  const tips: Vector3[] = [];
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 6; i++) {
    const y0 = -0.2 - i * 0.24, len = 0.55 + r() * 0.5;
    const a = new Vector3(0, y0, 0), b = new Vector3(side * len * 0.55, y0 - 0.1 - r() * 0.05, 0), c = new Vector3(side * len, y0 - 0.3 - r() * 0.25, 0);
    tube([a, b, c], 0.014);
    tips.push(c);
    for (let k = 0; k < 2; k++) { const t = 0.5 + 0.4 * k; const p = new Vector3().lerpVectors(b, c, t); tube([p, p.clone().add(new Vector3(side * 0.12, -0.18, 0)), p.clone().add(new Vector3(side * 0.2 + (r() - 0.5) * 0.1, -0.34, 0))], 0.007); }
  }
  const g = mergeGeometries(geos)!;
  geos.forEach((x) => x.dispose());
  return { geo: g, tips };
}

export function HeroPlant({ quality }: { quality: QualityTier }) {
  const out = useSimOutputs();
  const hl = useHighlight('L02.plant');
  const clock = useAnimClock();
  const leaves = useRef<InstancedMesh>(null);
  const ring = useRef<Mesh>(null);
  const arrow = useRef<Group>(null);
  const column = useRef<Mesh>(null);
  const roots = useMemo(() => buildRoots(quality), [quality]);
  useEffect(() => () => roots.geo.dispose(), [roots]);
  const leafGeo = useMemo(() => makeLeafGeometry(1, 0.55, 0.3, 0.12), []);
  const stem = useMemo(() => new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.05, 0.5, 0.02), new Vector3(-0.03, 1.0, 0), new Vector3(0.02, 1.4, 0)]), 16, 0.035, 6, false), []);
  const L = 9;
  const dummy = useMemo(() => new Object3D(), []);
  const rootPairs = useMemo<[Vec3, Vec3][]>(() => roots.tips.map((t) => [[PLANT_AT[0] + t.x, t.y, BLOCK.z1 + 0.02], [PLANT_AT[0], -0.05, BLOCK.z1 + 0.02]]), [roots]);
  useEffect(() => {
    const m = leaves.current; if (!m) return;
    const c = new Color();
    for (let i = 0; i < L; i++) { c.setHSL(0.28 + (i % 3) * 0.01, 0.6, 0.55 + (i % 2) * 0.05); m.setColorAt(i, c); }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  useFrame(() => {
    const t = clock.current;
    const m = leaves.current;
    if (m) for (let i = 0; i < L; i++) {
      const f = i / (L - 1), y = 0.2 + f * 1.15;
      const yaw = i * 2.4 + 0.3, pit = (0.95 - 0.35 * f) + Math.sin(t * 1.2 + i) * 0.03;
      dummy.position.set(Math.sin(f * 3) * 0.04, y, 0);
      dummy.quaternion.setFromEuler(new Euler(-pit, yaw, 0, 'YXZ'));
      dummy.scale.setScalar(0.62 * (1 - 0.5 * f) + 0.08);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    if (m) m.instanceMatrix.needsUpdate = true;
    const p = (t * 0.5) % 1;
    if (ring.current) { ring.current.scale.setScalar(1 + p * 0.5); (ring.current.material as { opacity: number }).opacity = (1 - p) * (0.55 + hl.current * 0.4); }
    if (arrow.current) arrow.current.position.y = 2.0 + Math.sin(t * 2.2) * 0.1;
    if (column.current) (column.current.material as { opacity: number }).opacity = 0.05 + 0.03 * Math.sin(t * 2) + hl.current * 0.1;
  });
  const wSpeed = 0.03 + 0.2 * out.stomatalOpenness;
  return (
    <group>
      <Anchored id="L02.plant" at={[PLANT_AT[0], 0.7, PLANT_AT[2]]}>
        <group position={PLANT_AT} scale={1.3}>
          <mesh geometry={stem}><meshStandardMaterial color="#4f9d3a" roughness={0.8} /></mesh>
          <instancedMesh ref={leaves} args={[leafGeo, undefined, L]} frustumCulled={false}>
            <meshStandardMaterial vertexColors side={DoubleSide} roughness={0.65} emissive="#0a3d12" emissiveIntensity={0.25} />
          </instancedMesh>
          <mesh position={[0.02, 1.47, 0]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color="#facc15" emissive="#b45309" emissiveIntensity={0.5} /></mesh>
          <mesh ref={ring} userData={{ lzIgnorePick: true }} raycast={() => undefined} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.36, 0.42, 40]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.6} side={DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
          <mesh ref={column} userData={{ lzIgnorePick: true }} raycast={() => undefined} position={[0, 0.9, 0]}><cylinderGeometry args={[0.34, 0.34, 1.9, 20, 1, true]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.06} blending={AdditiveBlending} side={DoubleSide} depthWrite={false} toneMapped={false} /></mesh>
          <group ref={arrow} userData={{ lzIgnorePick: true }} position={[0, 2.0, 0]}><mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.13, 0.28, 10]} /><meshBasicMaterial color="#fbbf24" toneMapped={false} /></mesh></group>
          <mesh position={[0, 0.8, 0]} userData={{ lzIgnorePick: true }} raycast={() => undefined}><cylinderGeometry args={[0.6, 0.6, 1.8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
        {/* roots on the cutaway face */}
        <mesh geometry={roots.geo} position={[PLANT_AT[0], 0, BLOCK.z1 + 0.015]}><meshStandardMaterial color="#e8d9b5" roughness={0.9} /></mesh>
      </Anchored>
      <Field pairs={rootPairs} count={qpick(quality, 16, 26, 40)} color="#60a5fa" size={0.028} speed={wSpeed} seed={3} spread={0.01} wobble={0.01} />
      <Defer><Pin nodeId="L02.plant" position={[PLANT_AT[0], 2.9, PLANT_AT[2]]} alwaysVisible /></Defer>
    </group>
  );
}

/* ------------------------------------------------------------------ herbivore (goat/deer-like, grazing) */
export const HERB_AT: Vec3 = [-0.95, 0, 1.25];
export function Herbivore() {
  const hl = useHighlight('L02.herbivore');
  const clock = useAnimClock();
  const head = useRef<Group>(null);
  const body = useRef<Group>(null);
  const legs = useRef<Group[]>([]);
  useFrame(() => {
    const t = clock.current;
    const cyc = (t % 9) / 9;
    const down = MathUtils.smoothstep(cyc, 0.05, 0.2) * (1 - MathUtils.smoothstep(cyc, 0.7, 0.85));
    if (head.current) head.current.rotation.z = -0.15 - down * 0.95 + Math.sin(t * 5) * 0.03 * down;
    if (body.current) body.current.position.y = Math.sin(t * 1.5) * 0.008;
    legs.current.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.2 + i * 1.6) * 0.06 * (1 - down) + down * (i < 2 ? 0.1 : 0); });
  });
  const coat = '#a97c50', belly = '#d6bd99', dark = '#5d4330';
  return (
    <group>
      <Anchored id="L02.herbivore" at={[HERB_AT[0], 0.55, HERB_AT[2]]}>
        <group position={HERB_AT} scale={1.05}>
          <group ref={body}>
            <mesh position={[0, 0.52, 0]} scale={[0.48, 0.25, 0.23]}><sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color={coat} roughness={0.9} /></mesh>
            <mesh position={[0.02, 0.43, 0]} scale={[0.4, 0.15, 0.2]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={belly} roughness={0.9} /></mesh>
            <mesh position={[-0.47, 0.6, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color={belly} /></mesh>
            {[[0.3, 0.1], [0.3, -0.1], [-0.3, 0.1], [-0.3, -0.1]].map(([x, z], i) => (
              <group key={i} position={[x, 0.45, z]} ref={(g) => { if (g) legs.current[i] = g; }}>
                <mesh position={[0, -0.2, 0]}><cylinderGeometry args={[0.028, 0.02, 0.4, 6]} /><meshStandardMaterial color={dark} /></mesh>
              </group>
            ))}
            <group position={[0.42, 0.62, 0]} ref={head}>
              <mesh position={[0.12, 0.1, 0]} rotation={[0, 0, 0.7]}><cylinderGeometry args={[0.05, 0.07, 0.3, 8]} /><meshStandardMaterial color={coat} /></mesh>
              <mesh position={[0.28, 0.2, 0]} scale={[0.16, 0.085, 0.085]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={coat} /></mesh>
              <mesh position={[0.4, 0.19, 0]} scale={[0.05, 0.05, 0.05]}><sphereGeometry args={[1, 8, 8]} /><meshStandardMaterial color="#2b1d12" /></mesh>
              {[0.06, -0.06].map((z, i) => (
                <group key={i}>
                  <mesh position={[0.22, 0.29, z * 1.3]} rotation={[z > 0 ? 0.6 : -0.6, 0, 0.3]}><coneGeometry args={[0.03, 0.12, 6]} /><meshStandardMaterial color={dark} /></mesh>
                  <mesh position={[0.23, 0.26, z]} scale={[1, 1, 0.4]}><sphereGeometry args={[0.028, 6, 6]} /><meshStandardMaterial color="#111" /></mesh>
                </group>
              ))}
            </group>
          </group>
          <mesh position={[0, 0.5, 0]} userData={{ lzIgnorePick: true }} raycast={() => undefined}><boxGeometry args={[1.0, 0.8, 0.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      </Anchored>
      <Pin nodeId="L02.herbivore" position={[HERB_AT[0], 1.25, HERB_AT[2]]} />
      <mesh visible={hl.current > 2}><sphereGeometry args={[0.01]} /></mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ energy-flow arrow plant → herbivore */
const E_CURVE = new CatmullRomCurve3([new Vector3(0.75, 0.6, 1.75), new Vector3(0.2, 1.15, 1.6), new Vector3(-0.35, 0.95, 1.45), new Vector3(-0.55, 0.45, 1.3)]);
export function EnergyFlow() {
  const hl = useHighlight('L02.energy-flow');
  const clock = useAnimClock();
  const inst = useRef<InstancedMesh>(null);
  const N = 8;
  const dummy = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  const tan = useMemo(() => new Vector3(), []);
  const tube = useMemo(() => new TubeGeometry(E_CURVE, 24, 0.012, 5, false), []);
  const hit = useMemo(() => new TubeGeometry(E_CURVE, 16, 0.16, 6, false), []);
  const mid = E_CURVE.getPoint(0.5);
  useFrame(() => {
    const m = inst.current; if (!m) return;
    for (let i = 0; i < N; i++) {
      const u = (i / N + clock.current * 0.12) % 1;
      E_CURVE.getPointAt(u, tmp); E_CURVE.getTangentAt(u, tan);
      dummy.position.copy(tmp); dummy.quaternion.setFromUnitVectors(Y, tan);
      dummy.scale.setScalar((0.8 + hl.current * 0.5) * Math.sin(Math.PI * u) + 0.05);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh geometry={tube}><meshBasicMaterial color="#fbbf24" transparent opacity={0.45} toneMapped={false} /></mesh>
      <instancedMesh ref={inst} args={[undefined, undefined, N]} frustumCulled={false}>
        <coneGeometry args={[0.07, 0.2, 8]} /><meshBasicMaterial color="#fcd34d" toneMapped={false} />
      </instancedMesh>
      <Interactive id="L02.energy-flow" position={[mid.x, mid.y, mid.z]}>
        <mesh geometry={hit} position={[-mid.x, -mid.y, -mid.z]}><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Pin nodeId="L02.energy-flow" position={[mid.x, mid.y + 0.5, mid.z]} />
    </group>
  );
}

/* ------------------------------------------------------------------ gas / vapour particle fields (speeds follow useSimOutputs) */
const HERO_LEAF: Vec3 = [PLANT_AT[0], 1.0, PLANT_AT[2]];
const TARGETS: Vec3[] = [...CANOPY_POINTS, HERO_LEAF, HERO_LEAF, HERO_LEAF];
const CO2_PAIRS: [Vec3, Vec3][] = TARGETS.map((t) => [[t[0] - 1.2, t[1] + 2.4, t[2] + 0.9], t]);
const O2_PAIRS: [Vec3, Vec3][] = TARGETS.map((t) => [t, [t[0] + 0.8, 3.4, t[2] - 0.7]]);
const VAP_PAIRS: [Vec3, Vec3][] = TARGETS.map((t) => [[t[0], t[1] + 0.2, t[2]], [t[0] - 0.4, RAIN_CLOUD[1], RAIN_CLOUD[2] + 0.4]]);
const EVAP_PAIRS: [Vec3, Vec3][] = RIVER_PTS.map((p) => [[p[0], 0.05, p[2]], [RAIN_CLOUD[0] + (p[0] + 3.5) * 0.4, RAIN_CLOUD[1] - 0.3, RAIN_CLOUD[2] + 0.3]]);

export function Flows({ quality }: { quality: QualityTier }) {
  const out = useSimOutputs();
  const light = useLZ((s) => s.sim.lightPct) / 100;
  const g = Math.min(1, out.grossRate / 24);
  const base = 0.04 + 0.3 * g;
  return (
    <group>
      <Field pairs={CO2_PAIRS} count={qpick(quality, 36, 60, 100)} color="#a99bd6" size={0.05} speed={base} seed={21} spread={0.35} wobble={0.05} />
      <Field pairs={O2_PAIRS} count={qpick(quality, 30, 50, 84)} color="#fb6f8a" size={0.05} speed={0.03 + 0.3 * out.o2Evolution} seed={22} spread={0.3} wobble={0.05} />
      <Field pairs={VAP_PAIRS} count={qpick(quality, 14, 24, 40)} color="#bfdbfe" size={0.04} speed={0.02 + 0.09 * out.stomatalOpenness} seed={23} spread={0.3} wobble={0.08} opacity={0.75} />
      <Field pairs={EVAP_PAIRS} count={qpick(quality, 12, 20, 32)} color="#93c5fd" size={0.04} speed={0.02 + 0.07 * light} seed={24} spread={0.25} wobble={0.06} opacity={0.7} />
    </group>
  );
}

/** faint, pulsing markers for the two gas reservoirs (also their touch targets) */
export function GasMarkers() {
  const clock = useAnimClock();
  const a = useRef<Mesh>(null), b = useRef<Mesh>(null);
  const ha = useHighlight('L02.atmosphere-co2'), hb = useHighlight('L02.oxygen-release');
  useFrame(() => {
    const t = clock.current;
    if (a.current) { a.current.scale.setScalar(1 + 0.05 * Math.sin(t * 1.4) + ha.current * 0.2); (a.current.material as { opacity: number }).opacity = 0.07 + 0.08 * ha.current; }
    if (b.current) { b.current.scale.setScalar(1 + 0.05 * Math.sin(t * 1.4 + 2) + hb.current * 0.2); (b.current.material as { opacity: number }).opacity = 0.07 + 0.08 * hb.current; }
  });
  return (
    <group>
      <Interactive id="L02.atmosphere-co2" position={[-0.6, 3.5, 0.8]}>
        <mesh ref={a}><sphereGeometry args={[0.95, 20, 16]} /><meshBasicMaterial color="#a99bd6" transparent opacity={0.08} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </Interactive>
      <Interactive id="L02.oxygen-release" position={[3.0, 3.3, -0.6]}>
        <mesh ref={b}><sphereGeometry args={[0.95, 20, 16]} /><meshBasicMaterial color="#fb6f8a" transparent opacity={0.08} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </Interactive>
      <Pin nodeId="L02.atmosphere-co2" position={[-0.6, 4.4, 0.8]} />
      <Pin nodeId="L02.oxygen-release" position={[3.0, 4.2, -0.6]} />
    </group>
  );
}

/** Meadow highlight only; real grass instances now own picking on every visible blade. */
export function GrassHit() {
  const hl = useHighlight('L02.grass');
  const m = useRef<Mesh>(null);
  useFrame(() => { if (m.current) (m.current.material as { opacity: number }).opacity = 0.18 * hl.current; });
  return (
    <group>
      <Interactive id="L02.grass" position={[-1.6, 0.05, 0.4]}>
        <mesh ref={m} userData={{ lzIgnorePick: true }} raycast={() => undefined} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[2.6, 2.2]} /><meshBasicMaterial color="#86efac" transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Pin nodeId="L02.grass" position={[-1.6, 0.7, 0.4]} />
    </group>
  );
}

export { sunInfo, Quaternion };
