'use client';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, MathUtils, Object3D, TubeGeometry, Vector3, type Group, type InstancedMesh, type Mesh } from 'three';
import { Interactive, useLZ } from '../../../engine/kit';
import type { QualityTier, Vec3 } from '../../../core/types';
import { NOHIT, pick, rng } from './shared';
import { STACKS } from './Thylakoids';

export const P_ATP: Vec3[] = [[-0.75, 0.35, 0.75], [0.0, 0.8, 0.75], [0.9, 0.55, 0.75], [1.45, 0.15, 0.7]];
export const P_NADPH: Vec3[] = [[-0.8, 0.1, 0.8], [0.1, 0.45, 0.85], [0.9, 0.2, 0.8], [1.4, -0.1, 0.75]];
export const P_G3P: Vec3[] = [[1.8, -0.15, 0.6], [2.6, -0.6, 0.7], [3.4, -1.2, 0.9], [4.4, -1.9, 1.0]];
const RC: Vec3 = [1.2, 0, 0.3];

/* ---------- 70S ribosomes ---------- */
function Ribosomes({ q }: { q: QualityTier }) {
  const ref = useRef<InstancedMesh>(null);
  const N = pick(q, 50, 90, 140);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng(17);
    const o = new Object3D();
    let i = 0, guard = 0;
    while (i < N && guard++ < 5000) {
      const x = (r() * 2 - 1) * 2.6, y = (r() * 2 - 1) * 1.3, z = (r() * 2 - 1) * 1.2;
      if ((x / 2.6) ** 2 + (y / 1.3) ** 2 + (z / 1.2) ** 2 > 0.8) continue;
      if (STACKS.some((s) => Math.hypot(x - s.pos[0], z - s.pos[2]) < s.R + 0.12 && Math.abs(y - s.pos[1]) < (s.n * 0.075) / 2 + 0.12)) continue;
      o.position.set(x - RC[0], y - RC[1], z - RC[2]);
      o.scale.setScalar(0.9 + r() * 0.4);
      o.updateMatrix();
      m.setMatrixAt(i++, o.matrix);
    }
    m.count = i;
    m.instanceMatrix.needsUpdate = true;
  }, [N]);
  return (
    <Interactive id="L07.ribosomes" position={RC}>
      <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
        <sphereGeometry args={[0.036, 8, 8]} />
        <meshStandardMaterial color="#b9815a" emissive="#7c3f1d" emissiveIntensity={0.35} />
      </instancedMesh>
    </Interactive>
  );
}

/* ---------- circular chloroplast DNA (nucleoids) ---------- */
function Dna() {
  const a = useRef<Group>(null);
  const b = useRef<Group>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  useFrame((_, dt) => {
    if (reduced) return;
    if (a.current) a.current.rotation.y += dt * 0.25;
    if (b.current) b.current.rotation.x += dt * 0.2;
  });
  return (
    <>
      <Interactive id="L07.chloroplast-dna" position={[2.05, 0.55, 0.4]}>
        <group ref={a} rotation={[0.6, 0, 0.3]}>
          <mesh><torusKnotGeometry args={[0.2, 0.02, 90, 6, 2, 3]} /><meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={0.7} /></mesh>
        </group>
      </Interactive>
      <Interactive id="L07.chloroplast-dna" position={[2.35, -0.25, 0.1]}>
        <group ref={b} rotation={[0.2, 0.5, 0.9]}>
          <mesh><torusKnotGeometry args={[0.14, 0.017, 80, 6, 2, 3]} /><meshStandardMaterial color="#d8b4fe" emissive="#a855f7" emissiveIntensity={0.7} /></mesh>
        </group>
      </Interactive>
    </>
  );
}

/* ---------- starch granules that grow with Calvin turnover ---------- */
function Starch({ pos, base, turn }: { pos: Vec3; base: number; turn: MutableRefObject<number> }) {
  const g = useRef<Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = base * (0.55 + 0.6 * turn.current);
    g.current.scale.setScalar(MathUtils.damp(g.current.scale.x, target, 1.5, dt));
  });
  return (
    <Interactive id="L07.starch-granule" position={pos}>
      <group ref={g} scale={base * 0.7}>
        <mesh scale={[1, 0.85, 0.9]}>
          <sphereGeometry args={[1, 20, 16]} />
          <meshStandardMaterial color="#fffbeb" emissive="#fde68a" emissiveIntensity={0.25} roughness={0.6} />
        </mesh>
        <mesh scale={[0.72, 0.6, 0.65]}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={0.2} transparent opacity={0.8} />
        </mesh>
      </group>
    </Interactive>
  );
}

/* ---------- Calvin-cycle glyph (rotating ring) ---------- */
function CalvinGlyph({ turn, ring }: { turn: MutableRefObject<number>; ring: boolean }) {
  const spin = useRef<Group>(null);
  const pulse = useRef<Mesh>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  useFrame(({ clock }, dt) => {
    if (spin.current && !reduced) spin.current.rotation.z += dt * (0.15 + 1.2 * turn.current);
    if (pulse.current) {
      const k = reduced ? 1 : 1 + 0.1 * Math.sin(clock.elapsedTime * 3);
      pulse.current.scale.set(k, k, k);
    }
  });
  return (
    <Interactive id="L07.stroma" position={[1.5, 0, 0.7]}>
      <group ref={spin}>
        <mesh><torusGeometry args={[0.5, 0.02, 8, 48]} /><meshBasicMaterial color="#fbbf24" toneMapped={false} /></mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]}>
            <mesh position={[0.5, 0, 0]}><coneGeometry args={[0.07, 0.18, 10]} /><meshBasicMaterial color="#fde68a" toneMapped={false} /></mesh>
          </group>
        ))}
      </group>
      {ring && (
        <mesh ref={pulse} raycast={NOHIT}>
          <torusGeometry args={[0.72, 0.012, 8, 56]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.75} toneMapped={false} />
        </mesh>
      )}
    </Interactive>
  );
}

/* ---------- clickable lanes ---------- */
function Lane({ id, c, pts, color }: { id: string; c: Vec3; pts: Vec3[]; color: string }) {
  const geo = useMemo(() => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(p[0] - c[0], p[1] - c[1], p[2] - c[2]))), 40, 0.06, 6, false), [pts, c]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <Interactive id={id} position={c}>
      <mesh geometry={geo}><meshBasicMaterial color={color} transparent opacity={0.18} depthWrite={false} toneMapped={false} /></mesh>
    </Interactive>
  );
}

export function StromaContents({ q, turn, overlay }: { q: QualityTier; turn: MutableRefObject<number>; overlay: boolean }) {
  return (
    <group>
      <Ribosomes q={q} />
      <Dna />
      <Starch pos={[0.95, -0.85, 0.55]} base={0.3} turn={turn} />
      <Starch pos={[1.95, -0.9, -0.2]} base={0.22} turn={turn} />
      <CalvinGlyph turn={turn} ring={true} />
      <Lane id="L07.atp-nadph-shuttle" c={[0.1, 0.85, 0.8]} pts={P_ATP} color="#fbbf24" />
      <Lane id="L07.g3p-export" c={[2.9, -0.85, 0.8]} pts={P_G3P} color="#d9f99d" />
      {overlay && (
        <mesh position={[1.7, -0.1, 0.3]} scale={[1.2, 1.0, 0.9]} raycast={NOHIT}>
          <sphereGeometry args={[1, 20, 16]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.1} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
