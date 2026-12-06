'use client';
import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CatmullRomCurve3, DoubleSide, MathUtils, Object3D, TubeGeometry, Vector3,
  type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial,
} from 'three';
import { Interactive, useLZ } from '../../../engine/kit';
import { T } from '../../../core/i18n';
import type { Bi, QualityTier, Vec3 } from '../../../core/types';
import { Overlay } from './Overlay';
import { Anchored, MC, makeCytosolTexture, pick, rng, segs, type Ref1 } from './shared';

const NOHIT = () => null;
const ZOOM_HINT: Bi = { en: 'Double-tap to zoom in', ur: 'اندر جانے کے لیے ڈبل ٹیپ کریں' };

/* ---------------- central vacuole + tonoplast ---------------- */
export function Vacuole({ s, q }: { s: Ref1; q: QualityTier }) {
  const body = useRef<Group>(null);
  const motes = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const reduced = useLZ((st) => st.reducedMotion);
  const n = segs(q);
  const seeds = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: pick(q, 16, 30, 48) }, () => ({ x: (r() - 0.5) * 1.5, y: (r() - 0.5) * 1.5, z: (r() - 0.5) * 1.4, f: 0.3 + r() * 0.6, p: r() * 6.28 }));
  }, [q]);

  useFrame(({ clock }) => {
    const k = 0.55 + 1.5 * (s.current - 0.7);
    body.current?.scale.set(2.3 * k, 1.15 * k, 0.85 * k);
    const m = motes.current;
    if (!m) return;
    const t = reduced ? 0 : clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const d = seeds[i]!;
      dummy.position.set(d.x * 0.85 + Math.sin(t * d.f + d.p) * 0.06, d.y * 0.6 + Math.cos(t * d.f * 0.8 + d.p) * 0.06, d.z * 0.5 + Math.sin(t * d.f * 0.7) * 0.05);
      dummy.scale.set(0.013, 0.026, 0.034);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <Anchored p={[-0.2, 0, 0]} s={s}>
      <group ref={body} scale={[2.3, 1.15, 0.85]}>
        <Interactive id="L06.central-vacuole">
          <mesh>
            <sphereGeometry args={[1, n, n]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0369a1" emissiveIntensity={0.25} transparent opacity={0.26} roughness={0.15} depthWrite={false} />
          </mesh>
          <instancedMesh ref={motes} args={[undefined, undefined, seeds.length]} raycast={NOHIT} frustumCulled={false}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color="#bae6fd" toneMapped={false} />
          </instancedMesh>
        </Interactive>
        {/* tonoplast: bright membrane outline where the vacuole meets the cut face */}
        <Interactive id="L06.tonoplast">
          <mesh position={[0, 0, 0.588]}>
            <torusGeometry args={[0.809, 0.022, 8, 72]} />
            <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.9} />
          </mesh>
        </Interactive>
      </group>
    </Anchored>
  );
}

/* ---------------- nucleus (+ nucleolus, nuclear pores) ---------------- */
export function Nucleus({ s, q }: { s: Ref1; q: QualityTier }) {
  const pores = useRef<InstancedMesh>(null);
  const spin = useRef<Group>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  const N = pick(q, 14, 22, 30);
  useEffect(() => {
    const m = pores.current;
    if (!m) return;
    const o = new Object3D();
    const z = new Vector3(0, 0, 1);
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      const v = new Vector3(Math.cos(th) * r, y, Math.sin(th) * r);
      o.position.copy(v).multiplyScalar(0.44);
      o.quaternion.setFromUnitVectors(z, v);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.count = N;
    m.instanceMatrix.needsUpdate = true;
  }, [N]);
  useFrame((_, dt) => { if (spin.current && !reduced) spin.current.rotation.y += dt * 0.06; });
  const n = segs(q);
  return (
    <Anchored p={[-1.7, 1.45, -0.1]} s={s}>
      <group ref={spin}>
        <Interactive id="L06.nucleus">
          <mesh raycast={NOHIT} scale={[1, 0.95, 0.95]}>
            <sphereGeometry args={[0.44, n, n]} />
            <meshStandardMaterial color="#9ba4e8" emissive="#4338ca" emissiveIntensity={0.16} transparent opacity={0.24} roughness={0.45} depthWrite={false} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.35, n, n]} />
            <meshStandardMaterial color="#6964cc" emissive="#3730a3" emissiveIntensity={0.2} roughness={0.5} />
          </mesh>
        </Interactive>
        <Interactive id="L06.nucleolus" position={[0, 0.05, 0.26]}>
          <mesh>
            <sphereGeometry args={[0.14, 16, 14]} />
            <meshStandardMaterial color="#eab7ef" emissive="#a42fb2" emissiveIntensity={0.22} roughness={0.45} />
          </mesh>
        </Interactive>
        <Interactive id="L06.nuclear-pore">
          <instancedMesh ref={pores} args={[undefined, undefined, 30]} frustumCulled={false}>
            <torusGeometry args={[0.05, 0.016, 6, 12]} />
            <meshStandardMaterial color="#c7d2fe" emissive="#818cf8" emissiveIntensity={0.9} />
          </instancedMesh>
        </Interactive>
      </group>
    </Anchored>
  );
}

/* ---------------- mitochondria ---------------- */
function Mito({ rot }: { rot: number }) {
  const g = useRef<Group>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  useFrame(({ clock }) => {
    if (!g.current || reduced) return;
    const k = 1 + Math.sin(clock.elapsedTime * 2.2 + rot * 5) * 0.025;
    g.current.scale.set(k, 1 / Math.sqrt(k), 1 / Math.sqrt(k));
  });
  return (
    <Interactive id="L06.mitochondrion" rotation={[0, 0, rot]}>
      <group ref={g}>
        <mesh scale={[0.36, 0.18, 0.18]}>
          <sphereGeometry args={[1, 18, 14]} />
          <meshStandardMaterial color="#dc875a" emissive="#9a3412" emissiveIntensity={0.14} transparent opacity={0.4} roughness={0.48} depthWrite={false} />
        </mesh>
        <mesh scale={[0.31, 0.14, 0.14]}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial color="#f4ae72" emissive="#a65627" emissiveIntensity={0.13} transparent opacity={0.42} roughness={0.5} depthWrite={false} />
        </mesh>
        {[-0.22, -0.13, -0.04, 0.05, 0.14, 0.23].map((x, i) => (
          <mesh key={i} position={[x, i % 2 ? 0.05 : -0.05, 0]} scale={[0.012, 0.085, 0.09]}>
            <sphereGeometry args={[1, 8, 8]} />
            <meshStandardMaterial color="#ffe0b1" emissive="#a66129" emissiveIntensity={0.18} roughness={0.48} />
          </mesh>
        ))}
      </group>
    </Interactive>
  );
}

export function Mitochondria({ s }: { s: Ref1 }) {
  return (
    <>
      <Anchored p={[1.55, 1.5, 0.5]} s={s}><Mito rot={0.3} /></Anchored>
      <Anchored p={[-1.0, -1.55, 0.7]} s={s}><Mito rot={-0.2} /></Anchored>
      <Anchored p={[0.6, -1.6, 0.65]} s={s}><Mito rot={0.15} /></Anchored>
    </>
  );
}

/* ---------------- ER + Golgi ---------------- */
const ER_CURVES: Vec3[][] = [
  [[-0.8, -0.1, -0.4], [-0.55, 0.15, -0.2], [-0.3, -0.1, 0.0], [0.0, 0.1, 0.1], [0.3, -0.05, 0.15]],
  [[-0.85, 0.1, -0.45], [-0.6, 0.3, -0.1], [-0.35, 0.18, 0.15], [0.05, 0.3, 0.1]],
  [[-0.82, -0.25, -0.35], [-0.6, -0.35, -0.05], [-0.3, -0.3, 0.1]],
];

export function ErGolgi({ s, q }: { s: Ref1; q: QualityTier }) {
  const tubes = useMemo(() => ER_CURVES.map((pts) => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), 36, 0.03, 6, false)), []);
  useEffect(() => () => tubes.forEach((t) => t.dispose()), [tubes]);
  const dots = useMemo(() => {
    const c = new CatmullRomCurve3(ER_CURVES[0]!.map((p) => new Vector3(...p)));
    return Array.from({ length: pick(q, 8, 14, 20) }, (_, i) => c.getPoint((i + 0.5) / pick(q, 8, 14, 20)));
  }, [q]);
  const golgi = useRef<Group>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  useFrame(({ clock }) => {
    if (golgi.current && !reduced) golgi.current.rotation.y = Math.sin(clock.elapsedTime * 0.4) * 0.25;
  });
  return (
    <Anchored p={[-0.5, 1.55, 0.45]} s={s}>
      <Interactive id="L06.er-golgi">
        {tubes.map((geo, i) => (
          <mesh key={i} geometry={geo}>
            <meshStandardMaterial color="#f9a8d4" emissive="#be185d" emissiveIntensity={0.35} roughness={0.5} />
          </mesh>
        ))}
        {dots.map((d, i) => (
          <mesh key={i} position={[d.x, d.y + 0.035, d.z + 0.02]}>
            <sphereGeometry args={[0.014, 6, 6]} />
            <meshBasicMaterial color="#fde68a" toneMapped={false} />
          </mesh>
        ))}
        <group ref={golgi} position={[0.62, 0, 0.1]} rotation={[0, 0, 0.12]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[0, (i - 2) * 0.07, 0]} scale={1 - Math.abs(i - 2) * 0.1} rotation={[Math.PI, 0, 0]}>
              <sphereGeometry args={[0.3, 18, 5, 0, Math.PI * 2, 0, 0.7]} />
              <meshStandardMaterial color="#fdba74" emissive="#c2410c" emissiveIntensity={0.35} side={DoubleSide} roughness={0.55} />
            </mesh>
          ))}
          {([[0.34, 0.0, 0.05], [-0.33, 0.1, 0.0], [0.28, -0.14, 0.12], [-0.28, -0.12, 0.1]] as Vec3[]).map((p, i) => (
            <mesh key={i} position={p}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshStandardMaterial color="#fed7aa" emissive="#f97316" emissiveIntensity={0.5} />
            </mesh>
          ))}
        </group>
      </Interactive>
    </Anchored>
  );
}

/* ---------------- peroxisome ---------------- */
export function Peroxisome({ s }: { s: Ref1 }) {
  const core = useRef<Mesh>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  useFrame((_, dt) => { if (core.current && !reduced) core.current.rotation.y += dt * 0.5; });
  return (
    <Anchored p={[-2.2, -1.5, 0.6]} s={s}>
      <Interactive id="L06.peroxisome">
        <mesh>
          <sphereGeometry args={[0.18, 18, 16]} />
          <meshStandardMaterial color="#bef264" emissive="#4d7c0f" emissiveIntensity={0.5} transparent opacity={0.6} depthWrite={false} />
        </mesh>
        <mesh ref={core}>
          <boxGeometry args={[0.11, 0.11, 0.11]} />
          <meshStandardMaterial color="#365314" emissive="#65a30d" emissiveIntensity={0.5} />
        </mesh>
      </Interactive>
    </Anchored>
  );
}

/* ---------------- chloroplast lens (hero + streaming) ---------------- */
const HERO_STACKS: Array<[number, number, number]> = [[-0.09, -0.2, 0.04], [0.08, 0.02, -0.05], [-0.03, 0.24, 0.08]];

function HeroLens({ q, glow }: { q: QualityTier; glow: MutableRefObject<number> }) {
  const n = segs(q);
  const shell = useRef<MeshStandardMaterial>(null);
  const gran = useRef<MeshStandardMaterial>(null);
  const discs = useRef<InstancedMesh>(null);
  useEffect(() => {
    const m = discs.current;
    if (!m) return;
    const o = new Object3D();
    let i = 0;
    for (const [x, y, z] of HERO_STACKS) for (let k = 0; k < 5; k++) {
      o.position.set(x, y + (k - 2) * 0.034, z);
      o.updateMatrix();
      m.setMatrixAt(i++, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(() => {
    if (shell.current) shell.current.emissiveIntensity = 0.12 + 0.55 * glow.current;
    if (gran.current) gran.current.emissiveIntensity = 0.2 + 0.9 * glow.current;
  });
  return (
    <group>
      <mesh scale={[0.34, 0.56, 0.34]}>
        <sphereGeometry args={[1, n, n]} />
        <meshStandardMaterial ref={shell} color="#4ade80" emissive="#22c55e" transparent opacity={0.38} roughness={0.35} depthWrite={false} />
      </mesh>
      <mesh scale={[0.3, 0.5, 0.3]}>
        <sphereGeometry args={[1, n, n]} />
        <meshStandardMaterial color="#286b45" emissive="#14532d" emissiveIntensity={0.18} transparent opacity={0.28} roughness={0.55} depthWrite={false} />
      </mesh>
      <instancedMesh ref={discs} args={[undefined, undefined, 15]} frustumCulled={false}>
        <cylinderGeometry args={[0.1, 0.1, 0.022, 16]} />
        <meshStandardMaterial ref={gran} color="#22c55e" emissive="#86efac" />
      </instancedMesh>
      <mesh position={[0.1, -0.3, 0.05]}>
        <sphereGeometry args={[0.05, 12, 10]} />
        <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

export function HeroChloroplast({ s, q, glow }: { s: Ref1; q: QualityTier; glow: MutableRefObject<number> }) {
  const ring = useRef<Mesh>(null);
  const reduced = useLZ((st) => st.reducedMotion);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const k = reduced ? 1 : 1 + 0.12 * Math.sin(clock.elapsedTime * 3);
    ring.current.scale.set(k, k, k);
  });
  return (
    <Anchored p={[-2.65, -0.45, 0.7]} s={s}>
      <Interactive id="L06.chloroplast" scale={1.15}>
        <HeroLens q={q} glow={glow} />
        {/* gold pulse ring = "zoom in here" */}
        <mesh ref={ring} raycast={NOHIT} rotation={[Math.PI / 2, 0, 0]} scale={1}>
          <torusGeometry args={[0.46, 0.012, 8, 48]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.8} toneMapped={false} />
        </mesh>
        <Overlay position={[0, -0.78, 0]}>
          <div className="whitespace-nowrap rounded-full border border-amber-300/60 bg-amber-950/80 px-2.5 py-1 text-xs text-amber-100 backdrop-blur">
            🔍 <T v={ZOOM_HINT} />
          </div>
        </Overlay>
      </Interactive>
    </Anchored>
  );
}

/* ---------------- cytoplasmic streaming ---------------- */
export const LOOP_Z = 1.15;
function loopPoints(): Vector3[] {
  const pts: Vector3[] = [];
  const N = 28;
  const a = 2.6, b = 1.75, p = 4;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const c = Math.cos(t), sn = Math.sin(t);
    pts.push(new Vector3(MC + a * Math.sign(c) * Math.abs(c) ** (2 / p), b * Math.sign(sn) * Math.abs(sn) ** (2 / p), LOOP_Z));
  }
  return pts;
}

export function StreamingChloroplasts({ s, q, glow }: { s: Ref1; q: QualityTier; glow: MutableRefObject<number> }) {
  const n = pick(q, 6, 10, 16);
  const mesh = useRef<InstancedMesh>(null);
  const mat = useRef<MeshStandardMaterial>(null);
  const curve = useMemo(() => new CatmullRomCurve3(loopPoints(), true), []);
  const phases = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: n }, (_, i) => ({ u: i / n + (r() - 0.5) * 0.03, sc: 0.75 + r() * 0.5 }));
  }, [n]);
  const dummy = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  const tan = useMemo(() => new Vector3(), []);
  const prog = useRef(0);
  const reduced = useLZ((st) => st.reducedMotion);

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const temp = useLZ.getState().sim.tempC;
    const speed = reduced ? 0 : 0.012 + 0.03 * MathUtils.clamp((temp - 5) / 45, 0, 1);
    prog.current = (prog.current + dt * speed) % 1;
    const k = s.current;
    for (let i = 0; i < n; i++) {
      const ph = phases[i]!;
      const u = (ph.u + prog.current + 1) % 1;
      curve.getPointAt(u, tmp);
      curve.getTangentAt(u, tan);
      dummy.position.set(MC + (tmp.x - MC) * k, tmp.y * k, tmp.z * k);
      dummy.rotation.set(0, 0, Math.atan2(tan.y, tan.x));
      dummy.scale.set(0.2 * ph.sc, 0.12 * ph.sc, 0.12 * ph.sc);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (mat.current) mat.current.emissiveIntensity = 0.15 + 0.7 * glow.current;
  });

  return (
    <Interactive id="L06.chloroplast" scaleOnHover={false}>
      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, 16]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial ref={mat} color="#3fae4f" emissive="#22c55e" roughness={0.45} />
      </instancedMesh>
    </Interactive>
  );
}

/* ---------------- cytoplasm: speckled cytosol layer + streaming track ---------------- */
export function Cytoplasm({ s }: { s: Ref1 }) {
  const g = useRef<Group>(null);
  const tex = useMemo(() => makeCytosolTexture(), []);
  const track = useMemo(() => new TubeGeometry(new CatmullRomCurve3(loopPoints().map((v) => v.clone().setX(v.x - MC).setZ(v.z)), true), 140, 0.05, 6, true), []);
  useEffect(() => () => { tex.dispose(); track.dispose(); }, [tex, track]);
  useFrame(() => { g.current?.scale.setScalar(s.current); });
  return (
    <group position={[MC, 0, 0]}>
      <group ref={g}>
        <Interactive id="L06.cytoplasm">
          <mesh position={[0, 0, -1.2]}>
            <planeGeometry args={[5.7, 3.85]} />
            <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh geometry={track}>
            <meshBasicMaterial color="#99f6e4" transparent opacity={0.22} depthWrite={false} toneMapped={false} />
          </mesh>
        </Interactive>
      </group>
    </group>
  );
}
