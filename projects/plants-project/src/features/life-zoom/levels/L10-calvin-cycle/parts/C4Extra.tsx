'use client';
import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D, type Group, type InstancedMesh } from 'three';
import { Interactive, Pin, useLZ } from '../../../engine/kit';
import { T } from '../../../core/i18n';
import type { Vec3 } from '../../../core/types';
import { toWorld } from '../layout';
import { MODE, RT, clamp01, smooth } from '../rt';
import { Molecule } from './Molecule';
import { Stream } from './Streams';
import { Tag } from './Tag';

/** translucent cell with a bright rim (non-uniform scale lives on the inner group only) */
export function CellShell({ pos, a, b, color, z = -0.8 }: { pos: Vec3; a: number; b: number; color: string; z?: number }) {
  return (
    <group position={[pos[0], pos[1], z]} scale={[a, b, 1]}>
      <mesh><sphereGeometry args={[1, 28, 18]} /><meshStandardMaterial color={color} transparent opacity={0.09} depthWrite={false} side={2} /></mesh>
      <mesh><torusGeometry args={[1, 0.011, 6, 80]} /><meshBasicMaterial color={color} transparent opacity={0.8} /></mesh>
    </group>
  );
}

/** Uniform "grow from nothing" wrapper (smooth transition when plantType changes) */
export function Grow({ weight, children }: { weight: () => number; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(() => {
    const s = smooth(weight());
    if (g.current) { g.current.scale.setScalar(Math.max(0.0001, s)); g.current.visible = s > 0.01; }
  });
  return <group ref={g} scale={0.0001}>{children}</group>;
}

const ME = toWorld('c4', [-3.4, 5.0, 0.2]); // malic enzyme sits exactly where the chloroplast's CO₂ inlet lands in C4 mode
const P = {
  pepc: [-6.0, 0.1, 0] as Vec3,
  pep: [-5.29, -1.3, 0] as Vec3,
  oaa: [-5.1, 1.7, 0] as Vec3,
  mal: [-3.3, 1.7, 0] as Vec3,
  pyr: [-3.3, -1.5, 0] as Vec3,
};
const S_CO2: Vec3[] = [[-8.3, -0.7, 0], [-7.0, 0.1, 0], [P.pepc[0] - 0.3, P.pepc[1], 0]];
const S_PEP: Vec3[] = [[P.pep[0] - 0.2, P.pep[1] + 0.3, 0], [-5.9, -0.5, 0], [P.pepc[0], P.pepc[1] - 0.3, 0]];
const S_OAA: Vec3[] = [[P.pepc[0], P.pepc[1] + 0.3, 0], [-5.8, 1.0, 0], [P.oaa[0] - 0.3, P.oaa[1] - 0.2, 0]];
const S_MAL: Vec3[] = [[P.oaa[0] + 0.5, P.oaa[1] + 0.2, 0], [-4.2, 2.0, 0], [P.mal[0] - 0.5, P.mal[1] + 0.1, 0]];
const S_CROSS: Vec3[] = [[P.mal[0] + 0.5, P.mal[1] + 0.15, 0], [-0.7, 1.95, 0], [1.2, 2.9, 0], [ME[0] - 0.3, ME[1], ME[2]]];
const S_BACK: Vec3[] = [[ME[0] - 0.1, ME[1] - 0.3, -0.7], [1.3, 1.6, -1], [-0.7, 0.5, -0.9], [P.pyr[0] + 0.5, P.pyr[1] + 0.2, 0]];
const S_PYR: Vec3[] = [[P.pyr[0] - 0.4, P.pyr[1] - 0.2, 0], [-4.2, -1.95, 0], [P.pep[0] + 0.4, P.pep[1] - 0.2, 0]];

const WALL_X = -0.7;

/** C4 plant: mesophyll cell (PEP carboxylase pre-fixation) → malate → bundle-sheath cell (Calvin cycle around concentrated CO₂). */
export function C4Extra() {
  const plant = useLZ((s) => s.sim.plantType);
  const wreath1 = useRef<InstancedMesh>(null);
  const wreath2 = useRef<InstancedMesh>(null);
  const wr = useRef<Group>(null);
  const bob = useRef<Group>(null);
  const o = useRef(new Object3D()).current;
  useFrame((s, dt) => {
    const place = (m: InstancedMesh | null, n: number, r: number, sc: number) => {
      if (!m) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        o.scale.setScalar(sc);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    };
    if (MODE.c4 > 0.01) { place(wreath1.current, 10, 1.45, 0.34); place(wreath2.current, 6, 0.82, 0.3); }
    if (wr.current && !RT.reduced) wr.current.rotation.z += dt * 0.15;
    if (bob.current) bob.current.position.y = RT.reduced ? 0 : Math.sin(s.clock.elapsedTime * 1.3) * 0.05 * RT.T;
  });
  const t = () => RT.T;
  const e = () => clamp01(RT.T * 1.6);
  return (
    <Grow weight={() => MODE.c4}>
      <CellShell pos={[-4.6, 0.2, 0]} a={3.75} b={3.55} color="#2dd4bf" />
      <CellShell pos={[4.0, 0.1, 0]} a={4.4} b={3.5} color="#4ade80" z={-1.4} />
      <Interactive id="L10.c4-bundle-sheath" position={[4.0, 0.1, -1.6]}>
        <mesh scale={[4.2, 3.3, 0.2]}><sphereGeometry args={[1, 18, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      {plant === 'c4' && <Pin nodeId="L10.c4-bundle-sheath" position={[4.0, -3.15, 0]} />}
      <Tag position={[-4.6, 3.95, 0]} only="c4" tone="teal"><T v={{ en: 'Mesophyll cell (CO₂ pre-fixation)', ur: 'میزوفل خلیہ (CO₂ کی ابتدائی تثبیت)' }} /></Tag>
      <Tag position={[4.0, -3.95, 0]} only="c4" tone="teal"><T v={{ en: 'Bundle-sheath cell (Calvin cycle)', ur: 'بنڈل شیتھ خلیہ (کیلون سائیکل)' }} /></Tag>

      {/* wall with plasmodesmata */}
      <mesh position={[WALL_X, 0.1, -0.5]}><boxGeometry args={[0.12, 6.2, 0.2]} /><meshStandardMaterial color="#94a3b8" transparent opacity={0.55} /></mesh>
      {[1.95, 0.45].map((y) => (
        <mesh key={y} position={[WALL_X, y, -0.5]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 0.45, 10]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.4} /></mesh>
      ))}
      <Tag position={[WALL_X, 2.55, 0]} only="c4"><T v={{ en: 'plasmodesmata', ur: 'پلازموڈزماٹا' }} /></Tag>

      <group ref={bob}>
        <Interactive id="L10.pep-carboxylase" position={P.pepc}>
          <mesh><icosahedronGeometry args={[0.5, 1]} /><meshStandardMaterial color="#84cc16" emissive="#65a30d" emissiveIntensity={0.5} roughness={0.5} /></mesh>
          <mesh position={[0.45, 0.35, 0.1]}><icosahedronGeometry args={[0.24, 1]} /><meshStandardMaterial color="#bef264" emissive="#84cc16" emissiveIntensity={0.4} /></mesh>
          <mesh><sphereGeometry args={[0.8, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </Interactive>
        {plant === 'c4' && <Pin nodeId="L10.pep-carboxylase" position={[P.pepc[0], P.pepc[1] - 0.95, 0]} />}
        <Tag position={[P.pepc[0] - 0.1, P.pepc[1] + 0.8, 0]} only="c4" tone="amber">PEP carboxylase</Tag>
        <group position={P.pep}><Molecule kind="pep" scale={0.55} /></group>
        <Tag position={[P.pep[0], P.pep[1] - 0.6, 0]} only="c4">PEP · 3C</Tag>
        <group position={P.oaa}><Molecule kind="oaa" scale={0.55} /></group>
        <Tag position={[P.oaa[0], P.oaa[1] + 0.6, 0]} only="c4">oxaloacetate · 4C</Tag>
        <group position={P.mal}><Molecule kind="malate" scale={0.55} /></group>
        <Tag position={[P.mal[0] + 0.3, P.mal[1] + 0.6, 0]} only="c4">malate · 4C</Tag>
        <group position={P.pyr}><Molecule kind="pyruvate" scale={0.55} /></group>
        <Tag position={[P.pyr[0], P.pyr[1] - 0.55, 0]} only="c4">pyruvate · 3C</Tag>
      </group>

      {/* malic enzyme: malate → CO₂ + pyruvate, right beside RuBisCO */}
      <group position={ME}>
        <mesh><icosahedronGeometry args={[0.3, 1]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} /></mesh>
      </group>
      <Tag position={[ME[0] - 0.2, ME[1] + 0.55, 0]} only="c4" tone="amber"><T v={{ en: 'malate → CO₂ (malic enzyme)', ur: 'میلیٹ ← CO₂ (میلک اینزائم)' }} /></Tag>
      <Tag position={[-6.7, -0.8, 0]} only="c4" tone="slate">CO₂</Tag>

      <Stream points={S_CO2} count={8} size={0.085} color="#a78bfa" rate={() => RT.S * e()} />
      <Stream points={S_PEP} count={5} size={0.07} color="#e2e8f0" rate={e} />
      <Stream points={S_OAA} count={5} size={0.07} color="#e2e8f0" rate={e} />
      <Stream points={S_MAL} count={5} size={0.07} color="#e2e8f0" rate={e} />
      <Stream points={S_CROSS} count={9} size={0.07} color="#fde68a" rate={e} speed={0.12} />
      <Stream points={S_BACK} count={7} size={0.07} color="#e2e8f0" rate={e} speed={0.12} />
      <Stream points={S_PYR} count={5} size={0.07} color="#e2e8f0" rate={t} />

      {/* Kranz (wreath) anatomy inset */}
      <group position={[8.0, 4.0, 0]} scale={0.42} ref={wr}>
        <instancedMesh ref={wreath1} args={[undefined, undefined, 10]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#2dd4bf" roughness={0.5} /></instancedMesh>
        <instancedMesh ref={wreath2} args={[undefined, undefined, 6]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#4ade80" roughness={0.5} /></instancedMesh>
        <mesh><cylinderGeometry args={[0.32, 0.32, 0.3, 16]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} /></mesh>
      </group>
      <Tag position={[8.0, 2.85, 0]} only="c4" tone="teal"><T v={{ en: 'Kranz (wreath) anatomy', ur: 'کرانز (حلقہ نما) ساخت' }} /></Tag>
    </Grow>
  );
}
