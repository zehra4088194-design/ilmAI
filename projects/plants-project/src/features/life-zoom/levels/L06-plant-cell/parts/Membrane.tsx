'use client';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Interactive } from '../../../engine/kit';
import { MC, type Ref1 } from './shared';

const T = 0.07;
const NOHIT = () => null;

/** Plasma membrane: glowing cut-edge outline (clickable) + back sheet. Shrinks away from the wall in plasmolysis. */
export function Membrane({ s }: { s: Ref1 }) {
  const g = useRef<Group>(null);
  useFrame(() => { g.current?.scale.setScalar(s.current); });
  const mat = <meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={0.7} transparent opacity={0.55} depthWrite={false} />;
  return (
    <group position={[MC, 0, 0]}>
      <group ref={g}>
        <Interactive id="L06.plasma-membrane">
          <mesh position={[-2.86 + T / 2, 0, 0.17]}><boxGeometry args={[T, 3.92, 2.86]} />{mat}</mesh>
          <mesh position={[2.86 - T / 2, 0, 0.17]}><boxGeometry args={[T, 3.92, 2.86]} />{mat}</mesh>
          <mesh position={[0, 1.96 - T / 2, 0.17]}><boxGeometry args={[5.72, T, 2.86]} />{mat}</mesh>
          <mesh position={[0, -1.96 + T / 2, 0.17]}><boxGeometry args={[5.72, T, 2.86]} />{mat}</mesh>
        </Interactive>
        <mesh position={[0, 0, -1.26 + T / 2]} raycast={NOHIT}>
          <boxGeometry args={[5.72, 3.92, T]} />
          {mat}
        </mesh>
      </group>
    </group>
  );
}
