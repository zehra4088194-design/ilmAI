'use client';
import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial } from 'three';
import { FlowParticles, Interactive } from '../../../engine/kit';
import type { QualityTier, Vec3 } from '../../../core/types';
import { makeCelluloseTexture, pick, segs } from './shared';

/** Outer cell box centre. Cell is open at the front (z = +1.6) for the cutaway. */
export const CX = -0.2;

function Slab({ size, pos, mat }: { size: Vec3; pos: Vec3; mat: MeshStandardMaterial }) {
  return (
    <mesh position={pos} material={mat}>
      <boxGeometry args={size} />
    </mesh>
  );
}

const PORE_Y = [-1.5, -0.75, 0, 0.75, 1.5];
const SUGAR_A: Vec3[] = [[2.0, 0.75, 1.64], [2.85, 0.75, 1.64], [3.8, 0.75, 1.64]];
const SUGAR_B: Vec3[] = [[3.8, -0.75, 1.64], [2.85, -0.75, 1.64], [2.0, -0.75, 1.64]];

export function Walls({ quality }: { quality: QualityTier }) {
  const tex = useMemo(() => makeCelluloseTexture(), []);
  const mat = useMemo(
    () => new MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.12, color: '#f2e4bb', roughness: 0.8, metalness: 0 }),
    [tex],
  );
  useEffect(() => () => { tex.dispose(); mat.dispose(); }, [tex, mat]);
  const n = segs(quality);

  return (
    <group>
      {/* the cell's own wall: left, top, bottom, back + the shared (common) wall on the right */}
      <Interactive id="L06.cell-wall" position={[CX, 0, 0]}>
        <Slab mat={mat} size={[0.3, 4.6, 3.2]} pos={[-3.35, 0, 0]} />
        <Slab mat={mat} size={[0.5, 4.6, 3.2]} pos={[3.05, 0, 0]} />
        <Slab mat={mat} size={[6.6, 0.3, 3.2]} pos={[0, 2.15, 0]} />
        <Slab mat={mat} size={[6.6, 0.3, 3.2]} pos={[0, -2.15, 0]} />
        <Slab mat={mat} size={[6.6, 4.6, 0.3]} pos={[0, 0, -1.45]} />
        {/* middle lamella (pectin glue) running down the middle of the shared wall */}
        <mesh position={[3.05, 0, 0]}>
          <boxGeometry args={[0.05, 4.62, 3.22]} />
          <meshStandardMaterial color="#f6dfb4" emissive="#b08a4a" emissiveIntensity={0.35} roughness={0.8} />
        </mesh>
      </Interactive>

      {/* neighbouring cell (partial) */}
      <group raycast={() => null}>
        <Slab mat={mat} size={[1.9, 0.3, 3.2]} pos={[4.05, 2.15, 0]} />
        <Slab mat={mat} size={[1.9, 0.3, 3.2]} pos={[4.05, -2.15, 0]} />
        <Slab mat={mat} size={[1.9, 4.6, 0.3]} pos={[4.05, 0, -1.45]} />
        <Slab mat={mat} size={[0.3, 4.6, 3.2]} pos={[4.85, 0, 0]} />
        <mesh position={[4.0, 0, 0.1]} scale={[0.7, 1.25, 0.8]} raycast={() => null}>
          <sphereGeometry args={[1, n, n]} />
          <meshStandardMaterial color="#38bdf8" transparent opacity={0.22} roughness={0.2} depthWrite={false} />
        </mesh>
        {([[3.55, -1.4, 0.9], [4.35, 1.45, 0.7]] as Vec3[]).map((p, i) => (
          <mesh key={i} position={p} scale={[0.2, 0.13, 0.13]} rotation={[0, 0, i ? 0.5 : -0.4]} raycast={() => null}>
            <sphereGeometry args={[1, 12, 10]} />
            <meshStandardMaterial color="#3fae4f" emissive="#166534" emissiveIntensity={0.5} />
          </mesh>
        ))}
      </group>

      {/* plasmodesmata: channels cut open on the front face of the shared wall */}
      <Interactive id="L06.plasmodesmata" position={[2.85, 0, 1.6]}>
        {PORE_Y.map((y) => (
          <group key={y} position={[0, y, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.5, 12]} />
              <meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={0.9} transparent opacity={0.9} />
            </mesh>
            <mesh position={[-0.27, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.19, 0.085, 0.12, 12]} />
              <meshStandardMaterial color="#99f6e4" emissive="#14b8a6" emissiveIntensity={0.7} />
            </mesh>
            <mesh position={[0.27, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <cylinderGeometry args={[0.19, 0.085, 0.12, 12]} />
              <meshStandardMaterial color="#99f6e4" emissive="#14b8a6" emissiveIntensity={0.7} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 0.78, 8]} />
              <meshStandardMaterial color="#f9a8d4" emissive="#ec4899" emissiveIntensity={0.5} />
            </mesh>
          </group>
        ))}
      </Interactive>
      <FlowParticles points={SUGAR_A} count={pick(quality, 4, 7, 10)} speed={0.09} size={0.035} color="#d9f99d" />
      <FlowParticles points={SUGAR_B} count={pick(quality, 3, 5, 8)} speed={0.07} size={0.03} color="#d9f99d" />
    </group>
  );
}
