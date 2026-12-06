'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Mesh } from 'three';
import { Interactive, Pin, useLZ } from '../../../engine/kit';
import type { Vec3 } from '../../../core/types';
import { useCycle } from '../cycleStore';
import { POS } from '../layout';
import { RT, clamp01 } from '../rt';
import { stepAt } from '../stoich';
import { Molecule } from './Molecule';
import { Stream } from './Streams';
import { Tag } from './Tag';

const G_STARCH: Vec3[] = [[POS.g3p[0] - 0.3, POS.g3p[1] - 0.65, 0], [-0.3, -4.1, 0], [POS.starch[0] + 0.7, POS.starch[1] + 0.1, 0]];
const G_GLU: Vec3[] = [[POS.g3p[0], POS.g3p[1] - 0.65, 0.1], [POS.glucose[0], POS.glucose[1] + 0.5, 0.1]];
const G_TPT: Vec3[] = [[POS.g3p[0] + 1.4, POS.g3p[1] - 0.45, 0], [3.2, -3.7, 0], [POS.tpt[0] - 0.3, POS.tpt[1] + 0.3, 0]];
const SUC_OUT: Vec3[] = [[POS.tpt[0], POS.tpt[1] - 0.3, 0], [POS.sucrose[0], POS.sucrose[1] + 0.5, 0]];

/** chloroplast double-membrane outline (decorative, scales with the whole chloroplast group) */
export function Envelope() {
  return (
    <group position={[0.5, -0.2, -0.4]}>
      {[0, 0.12].map((d) => (
        <mesh key={d} scale={[8.2 + d, 5 + d, 1]}>
          <torusGeometry args={[1, 0.0045, 6, 96]} />
          <meshBasicMaterial color="#4ade80" transparent opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

export function Outputs() {
  const glu = useRef<Group>(null);
  const starch = useRef<Group>(null);
  const tpt = useRef<Mesh>(null);
  useFrame((s, dt) => {
    const st = useCycle.getState();
    const step = stepAt(st.step);
    const showGlu = st.mode === 'live' || step.pools.glucose > 0;
    if (glu.current) {
      const t = showGlu ? 1 : 0;
      glu.current.scale.setScalar(MathUtils.damp(glu.current.scale.x, t, 4, dt));
      if (!RT.reduced) glu.current.rotation.z += dt * 0.25;
    }
    if (starch.current) starch.current.scale.setScalar(MathUtils.damp(starch.current.scale.x, 0.85 + 0.3 * clamp01(RT.T), 3, dt));
    if (tpt.current) tpt.current.scale.y = RT.reduced ? 1 : 1 + 0.15 * Math.sin(s.clock.elapsedTime * 3) * RT.T;
  });
  const plant = useLZ((s) => s.sim.plantType);
  return (
    <group>
      {/* glucose (hexose) */}
      <Interactive id="L10.glucose-synthesis" position={POS.glucose}>
        <mesh><sphereGeometry args={[0.6, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <group ref={glu} scale={0}><Molecule kind="glucose" scale={0.7} /></group>
      </Interactive>
      <Tag position={[POS.glucose[0] + 0.1, POS.glucose[1] - 0.75, 0]} only="c3">Glucose C₆H₁₂O₆ (6C)</Tag>

      {/* starch granule: layered shells, stays in the chloroplast */}
      <Interactive id="L10.starch-sucrose" position={POS.starch}>
        <mesh><sphereGeometry args={[0.8, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <group ref={starch}>
          {[[0.56, '#e7e5e4'], [0.42, '#d6d3d1'], [0.28, '#f5f5f4'], [0.14, '#a8a29e']].map(([r, c]) => (
            <mesh key={String(r)}><sphereGeometry args={[Number(r), 18, 12]} /><meshStandardMaterial color={String(c)} roughness={0.8} /></mesh>
          ))}
        </group>
      </Interactive>
      <Tag position={[POS.starch[0], POS.starch[1] - 0.85, 0]} only="c3">Starch (stays in chloroplast)</Tag>
      {plant === 'c3' && <Pin nodeId="L10.starch-sucrose" position={[POS.starch[0], POS.starch[1] + 0.9, 0]} />}

      {/* TPT in the envelope + sucrose outside */}
      <Interactive id="L10.tpt-export" position={POS.tpt}>
        <mesh ref={tpt} rotation={[0, 0, 0]}><capsuleGeometry args={[0.16, 0.35, 4, 10]} /><meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.7} /></mesh>
        <mesh><sphereGeometry args={[0.6, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Tag position={[POS.tpt[0] + 1.25, POS.tpt[1], 0]} only="c3" tone="teal">TPT (triose-P / Pᵢ)</Tag>
      <group position={POS.sucrose}><Molecule kind="sucrose" scale={0.62} /></group>
      <Tag position={[POS.sucrose[0] + 1.45, POS.sucrose[1], 0]} only="c3">Sucrose → phloem</Tag>
      {plant === 'c3' && <Pin nodeId="L10.tpt-export" position={[POS.tpt[0], POS.tpt[1] + 0.7, 0]} />}
      {plant === 'c3' && <Pin nodeId="L10.glucose-synthesis" position={[POS.glucose[0], POS.glucose[1] + 0.8, 0]} />}

      <Stream points={G_GLU} count={6} size={0.07} color="#e2e8f0" rate={() => RT.T} speed={0.12} />
      <Stream points={G_STARCH} count={8} size={0.07} color="#e2e8f0" rate={() => RT.T * 0.8} speed={0.12} />
      <Stream points={G_TPT} count={8} size={0.07} color="#e2e8f0" rate={() => RT.T} speed={0.12} />
      <Stream points={SUC_OUT} count={5} size={0.07} color="#fde68a" rate={() => RT.T} speed={0.1} />
    </group>
  );
}
