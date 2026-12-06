'use client';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, CylinderGeometry, Object3D, TubeGeometry, Vector3, type InstancedMesh, type Mesh } from 'three';
import { Interactive, useLZ } from '../../../engine/kit';
import type { QualityTier, Vec3 } from '../../../core/types';
import { NOHIT, pick, rng, type Mats } from './shared';

export interface StackDef { pos: Vec3; n: number; R: number; tilt: Vec3 }
export const STACKS: StackDef[] = [
  { pos: [-0.9, 0.2, 0.45], n: 12, R: 0.34, tilt: [0, 0, 0] },
  { pos: [-1.95, -0.35, -0.05], n: 9, R: 0.28, tilt: [0.1, 0, 0.12] },
  { pos: [-1.65, 0.65, -0.55], n: 10, R: 0.28, tilt: [-0.1, 0, -0.1] },
  { pos: [-0.05, 0.75, -0.35], n: 8, R: 0.27, tilt: [0.08, 0, 0.1] },
  { pos: [-0.25, -0.55, 0.0], n: 10, R: 0.29, tilt: [-0.08, 0, 0.06] },
  { pos: [0.7, 0.45, -0.6], n: 7, R: 0.26, tilt: [0, 0, -0.14] },
];
const STEP = 0.075;
const A0 = Math.PI / 3;

function ClosedStack({ def, mats }: { def: StackDef; mats: Mats }) {
  const ref = useRef<InstancedMesh>(null);
  const geo = useMemo(() => new CylinderGeometry(def.R, def.R, 0.05, 24), [def.R]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    for (let k = 0; k < def.n; k++) {
      o.position.set(0, (k - (def.n - 1) / 2) * STEP, 0);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    return () => geo.dispose();
  }, [def, geo]);
  return (
    <Interactive id="L07.granum" position={def.pos} rotation={def.tilt}>
      <instancedMesh ref={ref} args={[geo, mats.thy, def.n]} frustumCulled={false} />
    </Interactive>
  );
}

/** The front (hero) granum is cut open: thylakoid "coins" with a wedge removed so the glowing lumen shows. */
function HeroStack({ def, mats, glow, q }: { def: StackDef; mats: Mats; glow: MutableRefObject<number>; q: QualityTier }) {
  const shells = useRef<InstancedMesh>(null);
  const lumens = useRef<InstancedMesh>(null);
  const motes = useRef<InstancedMesh>(null);
  const ring = useRef<Mesh>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  const geos = useMemo(() => ({
    shell: new CylinderGeometry(def.R, def.R, 0.055, 28, 1, false, A0, Math.PI * 2 - 2 * A0),
    lumen: new CylinderGeometry(def.R - 0.025, def.R - 0.025, 0.04, 28, 1, true, A0, Math.PI * 2 - 2 * A0),
  }), [def.R]);
  const dummy = useMemo(() => new Object3D(), []);
  const seeds = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: pick(q, 14, 24, 36) }, () => ({ k: Math.floor(r() * def.n), a: r() * 6.28, rad: 0.05 + r() * (def.R - 0.1), f: 0.6 + r(), p: r() * 6.28 }));
  }, [q, def]);
  useEffect(() => {
    for (const m of [shells.current, lumens.current]) {
      if (!m) continue;
      const o = new Object3D();
      for (let k = 0; k < def.n; k++) {
        o.position.set(0, (k - (def.n - 1) / 2) * STEP, 0);
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    return () => { geos.shell.dispose(); geos.lumen.dispose(); };
  }, [def, geos]);
  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime;
    const m = motes.current;
    if (m) {
      const vis = Math.min(1, glow.current * 1.4 + 0.1);
      seeds.forEach((d, i) => {
        const a = d.a + t * 0.3 * d.f;
        dummy.position.set(Math.sin(a) * d.rad, (d.k - (def.n - 1) / 2) * STEP + Math.sin(t * d.f * 3 + d.p) * 0.006, Math.cos(a) * d.rad);
        dummy.scale.setScalar(0.017 * vis);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    if (ring.current) {
      const k = reduced ? 1 : 1 + 0.1 * Math.sin(t * 3);
      ring.current.scale.set(k, k, k);
    }
  });
  return (
    <>
      <Interactive id="L07.granum" position={def.pos}>
        <instancedMesh ref={shells} args={[geos.shell, mats.thy, def.n]} frustumCulled={false} />
        <mesh ref={ring} raycast={NOHIT} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[def.R + 0.14, 0.014, 8, 56]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.85} toneMapped={false} />
        </mesh>
      </Interactive>
      <Interactive id="L07.thylakoid-lumen" position={def.pos}>
        <instancedMesh ref={lumens} args={[geos.lumen, mats.lumen, def.n]} frustumCulled={false} />
        <instancedMesh ref={motes} args={[undefined, undefined, seeds.length]} raycast={NOHIT} frustumCulled={false}>
          <sphereGeometry args={[1, 6, 6]} />
          <meshBasicMaterial color="#fb923c" toneMapped={false} />
        </instancedMesh>
      </Interactive>
    </>
  );
}

const PAIRS: Array<[number, number, number, number]> = [[0, 3, 1, 5], [0, 8, 4, 2], [0, 6, 3, 3], [3, 5, 2, 4], [4, 6, 1, 6], [3, 4, 5, 3], [4, 3, 5, 6], [2, 7, 1, 2]];
const FL = 0.35;
const LC: Vec3 = [-0.8, 0.1, 0.1];

function Lamellae({ mats }: { mats: Mats }) {
  const geos = useMemo(() => PAIRS.map(([ai, ka, bi, kb]) => {
    const a = STACKS[ai]!, b = STACKS[bi]!;
    const pa = new Vector3(...a.pos), pb = new Vector3(...b.pos);
    const dir = pb.clone().sub(pa).setY(0).normalize();
    const ya = (ka - (a.n - 1) / 2) * STEP, yb = (kb - (b.n - 1) / 2) * STEP;
    const s = new Vector3(pa.x + dir.x * a.R * 0.95, pa.y + ya, pa.z + dir.z * a.R * 0.95);
    const e = new Vector3(pb.x - dir.x * b.R * 0.95, pb.y + yb, pb.z - dir.z * b.R * 0.95);
    const mid = s.clone().lerp(e, 0.5).add(new Vector3(0, 0.07, 0.1));
    const pts = [s, s.clone().lerp(mid, 0.5), mid, mid.clone().lerp(e, 0.5), e].map((p) => new Vector3(p.x - LC[0], (p.y - LC[1]) / FL, p.z - LC[2]));
    return new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.05, 6, false);
  }), []);
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return (
    <Interactive id="L07.stroma-lamella" position={LC}>
      <group scale={[1, FL, 1]}>
        {geos.map((g, i) => <mesh key={i} geometry={g} material={mats.lamella} />)}
      </group>
    </Interactive>
  );
}

export function Thylakoids({ mats, glow, q }: { mats: Mats; glow: MutableRefObject<number>; q: QualityTier }) {
  return (
    <group>
      <HeroStack def={STACKS[0]!} mats={mats} glow={glow} q={q} />
      {STACKS.slice(1).map((d, i) => <ClosedStack key={i} def={d} mats={mats} />)}
      <Lamellae mats={mats} />
    </group>
  );
}
