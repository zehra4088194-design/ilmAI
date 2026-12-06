'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Object3D, type Group, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { Interactive, Pin, useLZ } from '../../../engine/kit';
import { T } from '../../../core/i18n';
import type { Vec3 } from '../../../core/types';
import { POS } from '../layout';
import { RT, clamp01 } from '../rt';
import { Molecule } from './Molecule';
import { Stream } from './Streams';
import { Tag } from './Tag';

const PX = POS.peroxisome, MT = POS.mito;
export const CO2_IN: Vec3[] = [[POS.co2Inlet[0], POS.co2Inlet[1], 0.2], [-1.2, 4.5, 0.3], [POS.site[0], POS.site[1], POS.site[2]]];
const O2_IN: Vec3[] = [[5.8, 5.3, 0.2], [3.6, 4.8, 0.3], [2.1, 4.0, 0.35]];
const PG_OUT: Vec3[] = [[1.6, 4.5, 0.1], [3.0, 5.1, 0.1], [5.2, 5.0, -0.2], [PX[0] - 0.3, PX[1] + 0.45, -0.5]];
const PX_MITO: Vec3[] = [[PX[0] + 0.45, PX[1] - 0.35, PX[2]], [7.9, 2.5, PX[2]], [MT[0] - 0.2, MT[1] + 0.6, MT[2]]];
const CO2_OUT: Vec3[] = [[MT[0] + 0.5, MT[1] + 0.3, MT[2]], [9.0, 2.0, MT[2]], [9.2, 3.3, MT[2]]];
const RETURN: Vec3[] = [[PX[0] - 0.4, PX[1] - 0.5, -0.9], [4.0, 4.6, -1.3], [1.0, 4.95, -1.5], [-1.2, 3.8, -0.8], [-1.8, 2.8, -0.2]];

/** CO₂ "cloud" around RuBisCO: dense in C4 / CAM-day (concentrating mechanisms), sparse in C3. */
export function Co2Cloud() {
  const ref = useRef<InstancedMesh>(null);
  const o = useRef(new Object3D()).current;
  const N = 18;
  useFrame((s) => {
    const m = ref.current;
    if (!m) return;
    const t = RT.reduced ? 0 : s.clock.elapsedTime;
    const strength = RT.type === 'c3' ? 0.25 * RT.S * clamp01(RT.T * 2) : clamp01(RT.T * 2.2);
    for (let i = 0; i < N; i++) {
      const a = i * 2.399 + t * (0.4 + (i % 3) * 0.25);
      const r = 1.15 + (i % 4) * 0.13;
      o.position.set(POS.rubisco[0] + Math.cos(a) * r, POS.rubisco[1] + Math.sin(a * 1.1) * r * 0.75, 0.45 + Math.sin(a * 0.7) * 0.4);
      o.scale.setScalar((i + 0.5) / N <= strength ? 0.075 : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#a78bfa" toneMapped={false} />
    </instancedMesh>
  );
}

/** CO₂ stream to RuBisCO + O₂ stream (competing substrate) */
export function GasStreams() {
  return (
    <group>
      <Stream points={CO2_IN} count={14} size={0.085} color="#a78bfa" rate={() => RT.co2} />
      <Stream points={O2_IN} count={8} size={0.085} color="#fb7185" rate={() => RT.v} />
    </group>
  );
}

/** Photorespiration detour: RuBisCO + O₂ → 3-PGA + 2-phosphoglycolate → peroxisome → mitochondrion → (CO₂ lost) → back as 3-PGA. */
export function Photorespiration() {
  const plant = useLZ((s) => s.sim.plantType);
  const pxMat = useRef<MeshStandardMaterial>(null);
  const mtMat = useRef<MeshStandardMaterial>(null);
  const pg = useRef<Group>(null);
  const spin = useRef<Group>(null);
  useFrame((_, dt) => {
    const e = 0.2 + 1.1 * RT.v;
    if (pxMat.current) pxMat.current.emissiveIntensity = MathUtils.damp(pxMat.current.emissiveIntensity, e, 4, dt);
    if (mtMat.current) mtMat.current.emissiveIntensity = MathUtils.damp(mtMat.current.emissiveIntensity, e, 4, dt);
    if (pg.current) pg.current.scale.setScalar(MathUtils.damp(pg.current.scale.x, 0.6 + 0.8 * RT.v, 4, dt));
    if (spin.current && !RT.reduced) spin.current.rotation.y += dt * 0.5;
  });
  return (
    <group>
      <Interactive id="L10.photorespiration" position={[4.2, 4.95, 0]}>
        <mesh><sphereGeometry args={[0.7, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <group ref={pg}><Molecule kind="pg2" scale={0.6} /></group>
      </Interactive>
      <Tag position={[4.2, 5.6, 0]} only="c3" tone="pink">RuBP + O₂ → 3-PGA + 2-PG (2C)</Tag>
      {plant === 'c3' && <Pin nodeId="L10.photorespiration" position={[4.2, 5.95, 0]} />}

      <Interactive id="L10.glycolate-salvage" position={[7.7, 2.3, PX[2]]}>
        <mesh><sphereGeometry args={[1.9, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <group position={[PX[0] - 7.7, PX[1] - 2.3, 0]} ref={spin}>
          <mesh><sphereGeometry args={[0.5, 20, 14]} /><meshStandardMaterial ref={pxMat} color="#818cf8" emissive="#6366f1" emissiveIntensity={0.3} roughness={0.5} /></mesh>
          <mesh><boxGeometry args={[0.28, 0.28, 0.28]} /><meshStandardMaterial color="#312e81" /></mesh>
        </group>
        <group position={[MT[0] - 7.7, MT[1] - 2.3, 0]} rotation={[0, 0, 1.0]}>
          <mesh><capsuleGeometry args={[0.36, 0.7, 6, 14]} /><meshStandardMaterial ref={mtMat} color="#fb7185" emissive="#e11d48" emissiveIntensity={0.3} roughness={0.5} /></mesh>
          <mesh scale={[0.6, 0.6, 0.6]}><capsuleGeometry args={[0.36, 0.7, 4, 10]} /><meshStandardMaterial color="#9f1239" /></mesh>
        </group>
      </Interactive>
      <Tag position={[PX[0], PX[1] + 0.85, PX[2]]} only="c3" tone="slate"><T v={{ en: 'Peroxisome', ur: 'پیراکسی سوم' }} /></Tag>
      <Tag position={[MT[0] + 0.2, MT[1] - 0.95, MT[2]]} only="c3" tone="slate"><T v={{ en: 'Mitochondrion', ur: 'مائٹوکانڈریا' }} /></Tag>
      <Tag position={[9.1, 3.9, MT[2]]} only="c3" tone="slate">CO₂ ↑ (lost)</Tag>
      {plant === 'c3' && <Pin nodeId="L10.glycolate-salvage" position={[7.7, 4.6, PX[2]]} />}

      <Stream points={PG_OUT} count={8} size={0.075} color="#fda4af" rate={() => RT.v} />
      <Stream points={PX_MITO} count={6} size={0.075} color="#fda4af" rate={() => RT.v} />
      <Stream points={CO2_OUT} count={6} size={0.08} color="#a78bfa" rate={() => RT.v * 0.8} />
      <Stream points={RETURN} count={8} size={0.075} color="#e2e8f0" rate={() => RT.v * 0.75} />
    </group>
  );
}
