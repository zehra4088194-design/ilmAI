'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, MathUtils, Object3D, Vector3, type Group, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { Interactive, Pin, useLZ } from '../../../engine/kit';
import type { Vec3 } from '../../../core/types';
import { useCycle } from '../cycleStore';
import { POS } from '../layout';
import { RT, clamp01 } from '../rt';
import { stepAt, type StepDef } from '../stoich';
import { Stream } from './Streams';
import { Tag } from './Tag';

const v3 = (a: Vec3) => new Vector3(a[0], a[1], a[2]);
const TH = POS.thylakoid;
const ATP_IN: Vec3[] = [[TH[0] + 1.3, 1.0, 0.25], [-3.4, 0.9, 0.3], [POS.atpUse[0] - 0.2, POS.atpUse[1] + 0.1, 0.15]];
const ADP_OUT: Vec3[] = [[POS.atpUse[0] - 0.1, POS.atpUse[1] - 0.2, 0.35], [-3.3, 0.1, 0.4], [TH[0] + 1.3, 0.3, 0.3]];
const NADPH_IN: Vec3[] = [[TH[0] + 1.3, -0.1, 0.25], [-4.0, -2.4, 0.3], [-1.6, -2.55, 0.3], [POS.nadphUse[0] - 0.2, POS.nadphUse[1] - 0.15, 0.15]];
const NADP_OUT: Vec3[] = [[POS.nadphUse[0], POS.nadphUse[1] - 0.3, 0.35], [-1.7, -2.9, 0.4], [-4.1, -2.8, 0.4], [TH[0] + 1.2, -0.5, 0.3]];
const ATPR_IN: Vec3[] = [[TH[0] + 1.2, -0.6, -0.9], [-1.5, -0.3, -1.4], [1.6, 0.0, -1.4], [POS.regen[0] - 0.4, POS.regen[1] + 0.2, -0.2]];
const ADPR_OUT: Vec3[] = [[POS.regen[0] - 0.3, POS.regen[1] - 0.2, -0.3], [1.6, -0.6, -1.5], [-1.5, -0.8, -1.5], [TH[0] + 1.2, -0.9, -0.9]];

export const PATHS = { ATP_IN, ADP_OUT, NADPH_IN, NADP_OUT, ATPR_IN, ADPR_OUT };

/** Light reactions ↔ Calvin cycle: ATP / NADPH stream in, ADP / NADP⁺ stream back. Rate ∝ lightReactionActivity. */
export function EnergyStreams() {
  const L = () => RT.L;
  return (
    <group>
      <Stream points={ATP_IN} count={12} size={0.1} color="#fbbf24" rate={L} />
      <Stream points={ADP_OUT} count={12} size={0.07} color="#a16207" rate={() => RT.L * 0.9} />
      <Stream points={NADPH_IN} count={10} size={0.1} color="#e879f9" shape="octa" rate={L} />
      <Stream points={NADP_OUT} count={10} size={0.07} color="#86198f" shape="octa" rate={() => RT.L * 0.9} />
      <Stream points={ATPR_IN} count={8} size={0.1} color="#fbbf24" rate={() => RT.L * 0.8} />
      <Stream points={ADPR_OUT} count={8} size={0.07} color="#a16207" rate={() => RT.L * 0.7} />
    </group>
  );
}

/** A thylakoid stack seen edge-on: the source of ATP (amber ATP synthase) and NADPH (magenta FNR). */
export function Thylakoids() {
  const quality = useLZ((s) => s.quality);
  const mats = useRef<(MeshStandardMaterial | null)[]>([]);
  const g = useRef<Group>(null);
  const discs = [-2, -1, 0, 1, 2];
  useFrame((s, dt) => {
    const e = 0.15 + 0.9 * RT.L;
    mats.current.forEach((m) => { if (m) m.emissiveIntensity = MathUtils.damp(m.emissiveIntensity, e, 4, dt); });
    if (g.current && !RT.reduced) g.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.25) * 0.18;
  });
  return (
    <>
      <Interactive id="L10.light-link" position={TH}>
        <mesh><boxGeometry args={[3, 2.2, 1.6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <group ref={g}>
          {discs.map((d, i) => (
            <group key={d} position={[0, d * 0.36, 0]}>
              <mesh><cylinderGeometry args={[1.15, 1.15, 0.14, quality === 'low' ? 16 : 32]} /><meshStandardMaterial ref={(m) => { mats.current[i] = m; }} color="#15803d" emissive="#22c55e" emissiveIntensity={0.3} roughness={0.55} /></mesh>
              <mesh position={[1.2, 0, 0]}><sphereGeometry args={[0.1, 8, 6]} /><meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.6} /></mesh>
              <mesh position={[0, 0, 1.1]}><octahedronGeometry args={[0.1, 0]} /><meshStandardMaterial color="#e879f9" emissive="#e879f9" emissiveIntensity={0.6} /></mesh>
            </group>
          ))}
        </group>
      </Interactive>
      <Tag position={[TH[0], TH[1] - 1.55, 0]} only="c3" tone="teal">Thylakoids → ATP + NADPH</Tag>
      <ThylPin />
    </>
  );
}
function ThylPin() {
  const plant = useLZ((s) => s.sim.plantType);
  if (plant !== 'c3') return null;
  return <Pin nodeId="L10.light-link" position={[TH[0], TH[1] + 1.6, 0]} />;
}

/* ---------- step-linked carriers: ATP → ADP (and NADPH → NADP⁺) visibly used up at the right moment ---------- */
interface CarrierProps {
  out: Vec3[];
  back: Vec3[];
  count: (s: StepDef) => number;
  colorOut: string;
  colorBack: string;
  shape: 'sphere' | 'octa';
  size: number;
}
function Carrier({ out, back, count, colorOut, colorBack, shape, size }: CarrierProps) {
  const A = useRef<InstancedMesh>(null);
  const B = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  const cOut = useMemo(() => new CatmullRomCurve3(out.map(v3)), [out]);
  const cBack = useMemo(() => new CatmullRomCurve3(back.map(v3)), [back]);
  useFrame(() => {
    const st = useCycle.getState();
    const step = stepAt(st.step);
    const n = Math.min(3, count(step));
    const u = RT.reduced ? 0.5 : clamp01((performance.now() - st.changedAt) / 2000);
    for (let i = 0; i < 3; i++) {
      const lag = i * 0.07;
      const f = clamp01((u - lag) / 0.45);
      const b = clamp01((u - 0.55 - lag) / 0.4);
      const showOut = i < n && u - lag > 0 && b <= 0;
      const showBack = i < n && b > 0 && b < 1;
      cOut.getPoint(f, tmp); o.position.copy(tmp); o.scale.setScalar(showOut ? size : 0); o.updateMatrix(); A.current?.setMatrixAt(i, o.matrix);
      cBack.getPoint(b, tmp); o.position.copy(tmp); o.scale.setScalar(showBack ? size * 0.8 : 0); o.updateMatrix(); B.current?.setMatrixAt(i, o.matrix);
    }
    if (A.current) A.current.instanceMatrix.needsUpdate = true;
    if (B.current) B.current.instanceMatrix.needsUpdate = true;
  });
  const geo = shape === 'sphere' ? <sphereGeometry args={[1, 10, 8]} /> : <octahedronGeometry args={[1.25, 0]} />;
  return (
    <>
      <instancedMesh ref={A} args={[undefined, undefined, 3]} frustumCulled={false}>{geo}<meshBasicMaterial color={colorOut} toneMapped={false} /></instancedMesh>
      <instancedMesh ref={B} args={[undefined, undefined, 3]} frustumCulled={false}>{geo}<meshBasicMaterial color={colorBack} toneMapped={false} /></instancedMesh>
    </>
  );
}

export function StepCarriers() {
  return (
    <group>
      <Carrier out={ATP_IN} back={ADP_OUT} count={(s) => (s.kind === 'phos' ? s.atpNow : 0)} colorOut="#fbbf24" colorBack="#a16207" shape="sphere" size={0.2} />
      <Carrier out={NADPH_IN} back={NADP_OUT} count={(s) => (s.kind === 'reduce' ? s.nadphNow : 0)} colorOut="#e879f9" colorBack="#86198f" shape="octa" size={0.2} />
      <Carrier out={ATPR_IN} back={ADPR_OUT} count={(s) => (s.kind === 'regen' ? s.atpNow : 0)} colorOut="#fbbf24" colorBack="#a16207" shape="sphere" size={0.2} />
    </group>
  );
}
