'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { AdditiveBlending, DoubleSide, type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial, type MeshBasicMaterial, Plane, Vector3 } from 'three';
import { Interactive, Pin, useLZ, useSimOutputs } from '../../engine/kit';
import type { SceneProps, Vec3 } from '../../core/types';
import { nodes } from './data';
import { R, Swarm, TMP, route } from './swarm';
import { DomOverlay, L04Overlay, useL04 } from './ui';
import { QSCALE, clamp, damp, effectiveLight, lerp, leafAbsorbance, putAlongZ, putTRS, putTS, rng, wavelengthHex } from './util';

/* ---------- layout constants (scene units; whole leaf ≈ 0.3 mm) ---------- */
const W = 8.4, D = 2.4, HZ = D / 2;
const Y = { cuT: 2.13, cuB: 2.01, ueB: 1.53, paB: -0.02, spB: -1.62, leB: -2.07 };
const OFF = { cuticle: 1.9, upper: 1.1, pali: 0.45, spongy: -0.45, lower: -1.1 } as const;
type LayerName = keyof typeof OFF;
const VEIN_X = -2.1;
const STOMATA = [{ x: 0.9, z: 0.7 }, { x: 2.8, z: -0.4 }, { x: -0.5, z: -0.5 }];
const Y_LE = (Y.spB + Y.leB) / 2;
const XYLEM: [number, number][] = [[-0.26, 0.3], [0.06, 0.36], [0.36, 0.22]];
const SIEVE: [number, number][] = [[-0.2, -0.3], [0.14, -0.32]];
const COMP: [number, number][] = [[-0.4, -0.12], [0.36, -0.12]];

const LAYER_OF: Record<string, LayerName | null> = {
  'L04.cuticle': 'cuticle', 'L04.upper-epidermis': 'upper', 'L04.palisade-mesophyll': 'pali', 'L04.chloroplasts': 'pali', 'L04.light-absorption': 'pali',
  'L04.spongy-mesophyll': 'spongy', 'L04.air-space': 'spongy', 'L04.lower-epidermis': 'lower', 'L04.stoma': 'lower', 'L04.gas-exchange': 'lower',
  'L04.vein': null, 'L04.xylem': null, 'L04.phloem': null, 'L04.bundle-sheath': null,
};

interface Shared { ex: number; open: number; light: number; o2: number; calvin: number; water: number; temp: number; co2: number; wl: number | null }
type SRef = RefObject<Shared>;
const useHot = (id: string) => useLZ((s) => s.hoveredNode === id || s.focusedNode === id);

/* ---------- layer wrapper (moves vertically for “exploded layers”) ---------- */
function Layer({ name, st, children }: { name: LayerName; st: SRef; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(() => { if (g.current) g.current.position.y = OFF[name] * st.current.ex; });
  const labels = useL04((s) => s.labels);
  return (
    <group ref={g}>
      {children}
      {nodes.filter((n) => LAYER_OF[n.id] === name).map((n) => (
        <Pin key={n.id} nodeId={n.id} position={[n.position[0], n.position[1] + 0.5, n.position[2] + 0.5]} alwaysVisible={labels} forceVisible={labels} />
      ))}
    </group>
  );
}
/** Interactive whose children are authored in layer-absolute coordinates but scale about the tissue centre */
function Tissue({ id, yc, children }: { id: string; yc: number; children: ReactNode }) {
  return (
    <Interactive id={id} position={[0, yc, 0]}>
      <group position={[0, -yc, 0]}>{children}</group>
    </Interactive>
  );
}
function useMatrices(ref: RefObject<InstancedMesh | null>, arr: Float32Array) {
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    (m.instanceMatrix.array as Float32Array).set(arr);
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [arr, ref]);
}

/* ---------- glowing tap target for concept nodes ---------- */
function Beacon({ id, position, color = '#fde68a' }: { id: string; position: Vec3; color?: string }) {
  const ring = useRef<Mesh>(null);
  const focused = useLZ((s) => s.focusedNode === id);
  useFrame(({ clock }) => { ring.current?.scale.setScalar((focused ? 1.7 : 1) * (useLZ.getState().reducedMotion ? 1 : 1 + 0.2 * Math.sin(clock.elapsedTime * 2.4 + position[0]))); });
  return (
    <Interactive id={id} position={position}>
      <mesh><sphereGeometry args={[0.32, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Billboard>
        <mesh ref={ring} renderOrder={20}><ringGeometry args={[0.1, 0.14, 28]} /><meshBasicMaterial color={color} transparent opacity={0.9} side={DoubleSide} depthTest={false} toneMapped={false} /></mesh>
        <mesh renderOrder={20}><circleGeometry args={[0.05, 14]} /><meshBasicMaterial color={color} depthTest={false} toneMapped={false} /></mesh>
      </Billboard>
    </Interactive>
  );
}

/* ---------- tissues ---------- */
function Cuticle({ planes }: { planes: Plane[] }) {
  const hot = useHot('L04.cuticle');
  return (
    <Interactive id="L04.cuticle" position={[0, (Y.cuT + Y.cuB) / 2, 0]}>
      <mesh>
        <boxGeometry args={[W, Y.cuT - Y.cuB, D]} />
        <meshStandardMaterial color="#f6c453" transparent opacity={0.6} roughness={0.2} metalness={0.25} emissive="#a16207" emissiveIntensity={hot ? 0.9 : 0.25} clippingPlanes={planes} depthWrite={false} />
      </mesh>
    </Interactive>
  );
}

function Epidermis({ upper, planes, q }: { upper: boolean; planes: Plane[]; q: keyof typeof QSCALE }) {
  const id = upper ? 'L04.upper-epidermis' : 'L04.lower-epidermis';
  const hot = useHot(id);
  const ref = useRef<InstancedMesh>(null);
  const yc = upper ? (Y.cuB + Y.ueB) / 2 : Y_LE;
  const h = upper ? Y.cuB - Y.ueB : Y.spB - Y.leB;
  const { arr, count } = useMemo(() => {
    const step = upper ? 0.84 : 0.7;
    const zs = q === 'low' ? [-0.6, 0.6] : [-0.8, 0, 0.8];
    const r = rng(upper ? 11 : 12);
    const pts: number[][] = [];
    for (let x = -W / 2 + step / 2; x < W / 2; x += step) {
      zs.forEach((z, zi) => {
        const xx = x + (zi % 2) * step * 0.25;
        if (Math.abs(xx) > W / 2 - 0.2) return;
        if (!upper && STOMATA.some((s) => Math.abs(xx - s.x) < 0.5 && Math.abs(z - s.z) < 0.55)) return;
        pts.push([xx, z, 0.9 + r() * 0.12]);
      });
    }
    const a = new Float32Array(pts.length * 16);
    pts.forEach((p, i) => putTS(a, i, p[0], yc, p[1], (step - 0.05) * p[2], h * (0.92 + (p[2] - 0.9) * 0.6), (q === 'low' ? 1.1 : 0.76)));
    return { arr: a, count: pts.length };
  }, [upper, q, yc, h]);
  useMatrices(ref, arr);
  return (
    <Tissue id={id} yc={yc}>
      <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={upper ? '#8fe3cf' : '#7fd8c0'} transparent opacity={0.36} roughness={0.5} depthWrite={false}
          emissive="#2dd4bf" emissiveIntensity={hot ? 0.45 : 0.06} clippingPlanes={planes} />
      </instancedMesh>
      {!upper && (
        <mesh position={[0, Y.leB - 0.035, 0]}><boxGeometry args={[W, 0.05, D]} /><meshStandardMaterial color="#f6c453" transparent opacity={0.16} clippingPlanes={planes} depthWrite={false} /></mesh>
      )}
    </Tissue>
  );
}

function Palisade({ st, planes, q }: { st: SRef; planes: Plane[]; q: keyof typeof QSCALE }) {
  const hot = useHot('L04.palisade-mesophyll');
  const cells = useRef<InstancedMesh>(null);
  const chl = useRef<InstancedMesh>(null);
  const chlMat = useRef<MeshStandardMaterial>(null);
  const reduced = useLZ((s) => s.reducedMotion);
  const yc = (Y.ueB + Y.paB) / 2;
  const data = useMemo(() => {
    const zs = q === 'low' ? [-0.6, 0.6] : q === 'medium' ? [-0.8, 0, 0.8] : [-0.9, -0.3, 0.3, 0.9];
    const nC = q === 'low' ? 7 : q === 'medium' ? 11 : 15;
    const r = rng(7);
    const cs: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 20; i++) {
      zs.forEach((z, zi) => {
        const x = -4.0 + i * 0.42 + (zi % 2) * 0.21;
        if (Math.abs(x) > 4.0 || Math.abs(x - VEIN_X) < 0.95) return;
        cs.push({ x, z: z + (r() - 0.5) * 0.08, s: 0.93 + r() * 0.07 });
      });
    }
    const cellArr = new Float32Array(cs.length * 16);
    cs.forEach((c, i) => putTS(cellArr, i, c.x, yc, c.z, 1, c.s, 1));
    const nTot = cs.length * nC;
    const base = new Float32Array(nTot * 4); // cx, cz, yl, phase
    const speed = new Float32Array(nTot);
    let k = 0;
    cs.forEach((c) => { for (let j = 0; j < nC; j++) { base[k * 4] = c.x; base[k * 4 + 1] = c.z; base[k * 4 + 2] = (r() - 0.5) * 1.0; base[k * 4 + 3] = r() * 6.283; speed[k] = 0.08 + r() * 0.14; k++; } });
    return { cellArr, nCells: cs.length, nTot, base, speed };
  }, [q, yc]);
  useMatrices(cells, data.cellArr);
  const phi = useRef<Float32Array>(new Float32Array(0));
  const acc = useRef(0);
  useLayoutEffect(() => { phi.current = Float32Array.from({ length: data.nTot }, (_, i) => data.base[i * 4 + 3]); }, [data]);
  const writeChl = () => {
    const m = chl.current; if (!m) return;
    const a = m.instanceMatrix.array as Float32Array;
    for (let i = 0; i < data.nTot; i++) {
      const b = i * 4, ph = phi.current[i];
      putTS(a, i, data.base[b] + 0.128 * Math.cos(ph), yc + data.base[b + 2] * 0.62, data.base[b + 1] + 0.128 * Math.sin(ph), 0.062, 0.04, 0.045);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => { writeChl(); chl.current?.computeBoundingSphere(); }); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    const e = st.current;
    if (chlMat.current) chlMat.current.emissiveIntensity = 0.12 + 1.15 * e.light;
    if (reduced) return;
    acc.current += dt;
    if (acc.current < 0.04) return;
    const d = acc.current; acc.current = 0;
    const flow = 0.3 + 1.7 * e.light; // cytoplasmic streaming speeds up in light
    for (let i = 0; i < data.nTot; i++) phi.current[i] += data.speed[i] * d * flow;
    writeChl();
  });
  return (
    <Tissue id="L04.palisade-mesophyll" yc={yc}>
      <instancedMesh key={`c${data.nCells}`} ref={cells} args={[undefined, undefined, data.nCells]} frustumCulled={false}>
        <capsuleGeometry args={[0.19, 1.1, q === 'low' ? 3 : 4, q === 'low' ? 8 : q === 'medium' ? 10 : 14]} />
        <meshStandardMaterial color="#2f9e5b" transparent opacity={0.3} roughness={0.55} depthWrite={false} emissive="#4ade80" emissiveIntensity={hot ? 0.35 : 0.05} clippingPlanes={planes} />
      </instancedMesh>
      <instancedMesh key={`h${data.nTot}`} ref={chl} args={[undefined, undefined, data.nTot]} frustumCulled={false}>
        <sphereGeometry args={[1, q === 'low' ? 5 : 7, q === 'low' ? 4 : 5]} />
        <meshStandardMaterial ref={chlMat} color="#4ade80" emissive="#22c55e" emissiveIntensity={0.8} roughness={0.4} clippingPlanes={planes} />
      </instancedMesh>
    </Tissue>
  );
}

function Spongy({ planes, q, st }: { planes: Plane[]; q: keyof typeof QSCALE; st: SRef }) {
  const hot = useHot('L04.spongy-mesophyll');
  const cells = useRef<InstancedMesh>(null);
  const chl = useRef<InstancedMesh>(null);
  const chlMat = useRef<MeshStandardMaterial>(null);
  const yc = (Y.paB + Y.spB) / 2;
  const d = useMemo(() => {
    const r = rng(21);
    const rows = [-0.36, -0.85, -1.36];
    const zs = q === 'low' ? [-0.6, 0.5] : [-0.95, -0.35, 0.3, 0.9];
    const nC = q === 'low' ? 2 : q === 'medium' ? 4 : 5;
    const cs: number[][] = [];
    for (let xi = 0; xi < 12; xi++) rows.forEach((y, yi) => zs.forEach((z, zi) => {
      const x = -3.85 + xi * 0.72 + (yi % 2) * 0.3 + (r() - 0.5) * 0.22;
      const zz = z + (r() - 0.5) * 0.3, yy = y + (r() - 0.5) * 0.1;
      if (Math.abs(x) > 4.05 || Math.abs(x - VEIN_X) < 1.0) return;
      if (yy < -0.95 && STOMATA.some((s) => Math.hypot(x - s.x, zz - s.z) < 0.72)) return;
      cs.push([x, yy, zz, r() * 3.14, 0.3 + r() * 0.12, 0.17 + r() * 0.07, 0.28 + r() * 0.12]);
    }));
    const a = new Float32Array(cs.length * 16);
    cs.forEach((c, i) => putTRS(a, i, c[0], c[1], c[2], c[3], c[4], c[5], c[6]));
    const ch = new Float32Array(cs.length * nC * 16);
    let k = 0;
    cs.forEach((c) => { for (let j = 0; j < nC; j++) { const ang = r() * 6.283; putTS(ch, k++, c[0] + Math.cos(ang) * c[4] * 0.75, c[1] + (r() - 0.5) * c[5] * 0.8, c[2] + Math.sin(ang) * c[6] * 0.75, 0.05, 0.034, 0.038); } });
    return { a, n: cs.length, ch, nCh: k };
  }, [q]);
  useMatrices(cells, d.a);
  useMatrices(chl, d.ch);
  useFrame(() => { if (chlMat.current) chlMat.current.emissiveIntensity = 0.1 + 0.8 * st.current.light; });
  return (
    <Tissue id="L04.spongy-mesophyll" yc={yc}>
      <instancedMesh key={`s${d.n}`} ref={cells} args={[undefined, undefined, d.n]} frustumCulled={false}>
        <sphereGeometry args={[1, q === 'low' ? 8 : 12, q === 'low' ? 6 : 9]} />
        <meshStandardMaterial color="#6fcf7f" transparent opacity={0.3} roughness={0.6} depthWrite={false} emissive="#86efac" emissiveIntensity={hot ? 0.35 : 0.04} clippingPlanes={planes} />
      </instancedMesh>
      <instancedMesh key={`sc${d.nCh}`} ref={chl} args={[undefined, undefined, d.nCh]} frustumCulled={false}>
        <sphereGeometry args={[1, 5, 4]} />
        <meshStandardMaterial ref={chlMat} color="#4ade80" emissive="#22c55e" emissiveIntensity={0.5} clippingPlanes={planes} />
      </instancedMesh>
    </Tissue>
  );
}

const AIR_BLOBS: { p: Vec3; s: Vec3 }[] = [
  ...STOMATA.map((s) => ({ p: [s.x, -1.25, s.z] as Vec3, s: [0.78, 0.42, 0.56] as Vec3 })),
  { p: [-1.0, -0.9, 0.2], s: [0.35, 0.22, 0.3] }, { p: [2.0, -0.6, 0.5], s: [0.34, 0.2, 0.3] }, { p: [3.4, -1.0, -0.3], s: [0.4, 0.22, 0.3] },
  { p: [0.2, -0.4, -0.4], s: [0.3, 0.2, 0.28] }, { p: [1.7, -1.1, -0.9], s: [0.4, 0.22, 0.3] },
];
function AirSpaces({ planes }: { planes: Plane[] }) {
  const hot = useHot('L04.air-space');
  return (
    <>
      {AIR_BLOBS.map((b, i) => (
        <Interactive key={i} id="L04.air-space" position={b.p}>
          <mesh scale={b.s} renderOrder={2}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#a5f3fc" transparent opacity={hot ? 0.3 : 0.1} blending={AdditiveBlending} depthWrite={false} toneMapped={false} clippingPlanes={planes} />
          </mesh>
        </Interactive>
      ))}
    </>
  );
}

function Stoma({ x, z, st, planes }: { x: number; z: number; st: SRef; planes: Plane[] }) {
  const a = useRef<Group>(null), b = useRef<Group>(null);
  const hot = useHot('L04.stoma');
  useFrame(() => {
    const o = st.current.open, gap = 0.03 + 0.23 * o, off = gap / 2 + 0.13 * (1 + 0.1 * o);
    if (a.current) a.current.position.x = -off;
    if (b.current) b.current.position.x = off;
  });
  const cell = (ref: RefObject<Group | null>, side: number) => (
    <group ref={ref}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1]}>
        <capsuleGeometry args={[0.13, 0.32, 4, 12]} />
        <meshStandardMaterial color="#7bf0a8" transparent opacity={0.62} roughness={0.4} emissive="#16a34a" emissiveIntensity={hot ? 0.8 : 0.3} clippingPlanes={planes} />
      </mesh>
      {[-0.13, 0, 0.13].map((zz) => (
        <mesh key={zz} position={[side * 0.03, 0.02, zz]}><sphereGeometry args={[0.04, 6, 5]} /><meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.8} clippingPlanes={planes} /></mesh>
      ))}
    </group>
  );
  return (
    <Interactive id="L04.stoma" position={[x, Y_LE, z]}>
      {cell(a, -1)}
      {cell(b, 1)}
      <mesh><sphereGeometry args={[0.46, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </Interactive>
  );
}

/* ---------- vascular bundle ---------- */
function Vein({ st, planes }: { st: SRef; planes: Plane[] }) {
  const sheath = useRef<InstancedMesh>(null);
  const hotX = useHot('L04.xylem'), hotP = useHot('L04.phloem'), hotS = useHot('L04.bundle-sheath'), hotV = useHot('L04.vein');
  const arr = useMemo(() => {
    const a = new Float32Array(10 * 16);
    for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2; putAlongZ(a, i, Math.cos(t) * 0.84, Math.sin(t) * 0.74, 0, 0.14, D); }
    return a;
  }, []);
  useMatrices(sheath, arr);
  return (
    <group position={[VEIN_X, 0, 0]}>
      <Interactive id="L04.vein">
        {/* gap-filling hit area behind the bundle */}
        <mesh position={[0, 0, -0.45]} scale={[0.9, 0.8, 1]}><circleGeometry args={[1, 20]} /><meshBasicMaterial color="#86efac" transparent opacity={hotV ? 0.25 : 0.07} depthWrite={false} side={DoubleSide} /></mesh>
        <mesh position={[0, 0, HZ + 0.01]} scale={[0.92, 0.82, 1]}><ringGeometry args={[0.97, 1, 40]} /><meshBasicMaterial color="#86efac" transparent opacity={hotV ? 0.95 : 0.4} toneMapped={false} clippingPlanes={planes} /></mesh>
      </Interactive>
      <Interactive id="L04.bundle-sheath">
        <instancedMesh ref={sheath} args={[undefined, undefined, 10]} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 12, 1]} />
          <meshStandardMaterial color="#7fd48a" transparent opacity={0.4} emissive="#4ade80" emissiveIntensity={hotS ? 0.55 : 0.1} depthWrite={false} clippingPlanes={planes} />
        </instancedMesh>
      </Interactive>
      <Interactive id="L04.xylem" position={[-0.1, 0.3, 0]}>
        <group position={[0.1, -0.3, 0]}>
          {XYLEM.map(([x, y], i) => (
            <group key={i} position={[x, y, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.15, 0.15, D, 16, 1, true]} /><meshStandardMaterial color="#c99a5b" side={DoubleSide} transparent opacity={0.6} emissive="#92400e" emissiveIntensity={hotX ? 0.9 : 0.2} clippingPlanes={planes} /></mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.105, 0.105, D - 0.02, 14, 1, true]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.32} side={DoubleSide} depthWrite={false} toneMapped={false} clippingPlanes={planes} /></mesh>
              <mesh position={[0, 0, HZ + 0.005]}><ringGeometry args={[0.105, 0.155, 18]} /><meshBasicMaterial color="#d9a05b" toneMapped={false} clippingPlanes={planes} /></mesh>
            </group>
          ))}
        </group>
      </Interactive>
      <Interactive id="L04.phloem" position={[-0.03, -0.3, 0]}>
        <group position={[0.03, 0.3, 0]}>
          {SIEVE.map(([x, y], i) => (
            <group key={i} position={[x, y, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.125, 0.125, D, 14, 1, true]} /><meshStandardMaterial color="#e7f7b0" side={DoubleSide} transparent opacity={0.5} emissive="#bef264" emissiveIntensity={hotP ? 0.8 : 0.18} clippingPlanes={planes} /></mesh>
              <mesh position={[0, 0, HZ + 0.005]}><ringGeometry args={[0.095, 0.13, 16]} /><meshBasicMaterial color="#f3fbc8" toneMapped={false} clippingPlanes={planes} /></mesh>
            </group>
          ))}
          {COMP.map(([x, y], i) => (
            <group key={`c${i}`} position={[x, y, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.065, 0.065, D, 10, 1, true]} /><meshStandardMaterial color="#5eb36b" side={DoubleSide} transparent opacity={0.65} clippingPlanes={planes} /></mesh>
              <mesh position={[0, 0, HZ + 0.005]}><circleGeometry args={[0.062, 12]} /><meshBasicMaterial color="#4ade80" toneMapped={false} clippingPlanes={planes} /></mesh>
            </group>
          ))}
        </group>
      </Interactive>
    </group>
  );
}

/* ---------- particle systems ---------- */
function Flows({ st, planes, q }: { st: SRef; planes: Plane[]; q: keyof typeof QSCALE }) {
  const f = QSCALE[q];
  const ui = useL04;
  const wl = useLZ((s) => s.sim.wavelengthNm);
  const [lt, gas, tr] = [ui((s) => s.light), ui((s) => s.gas), ui((s) => s.transport)];

  const gasPlace = (kind: 'co2' | 'o2' | 'h2o') => (c: import('./swarm').Ctx, out: Vector3) => {
    const e = st.current, S = STOMATA[Math.min(2, Math.floor(R(c, 0) * 3))];
    const gap = 0.03 + 0.23 * e.open, jx = (R(c, 3) - 0.5) * gap * 0.8, jz = (R(c, 4) - 0.5) * 0.25;
    const yLB = Y.spB - 0.45 + OFF.lower * e.ex, yLT = Y.spB + 0.0 + OFF.lower * e.ex + 0.0;
    const yCav = -1.25 + OFF.spongy * e.ex;
    const A = TMP[0].set(S.x + (R(c, 1) - 0.5) * 2.2, -3.5 + OFF.lower * e.ex, S.z + (R(c, 2) - 0.5) * 1.4);
    const B = TMP[1].set(S.x + jx, yLB - 0.0, S.z + jz);
    const C = TMP[2].set(S.x + jx, yLT, S.z + jz);
    const Dd = TMP[3].set(S.x + (R(c, 5) - 0.5) * 0.5, yCav, S.z + (R(c, 6) - 0.5) * 0.4);
    const inPali = kind === 'o2' ? true : kind === 'h2o' ? false : R(c, 7) < 0.55;
    let tx = -3.9 + 7.8 * R(c, 8);
    if (Math.abs(tx - VEIN_X) < 0.9) tx += 1.8;
    const ty = inPali ? lerp(0.15, 1.4, R(c, 9)) + OFF.pali * e.ex : lerp(-1.35, -0.3, R(c, 9)) + OFF.spongy * e.ex;
    const E = TMP[4].set(tx, ty, -1 + 2 * R(c, 10));
    if (kind === 'co2') route(c.p, [A, B, C, Dd, E], [0.22, 0.08, 0.12, 0.58], out);
    else route(c.p, [E, Dd, C, B, A], [0.58, 0.12, 0.08, 0.22], out);
    const w = Math.sin(c.p * 18 + R(c, 11) * 6) * 0.05;
    out.x += w; out.z += w * 0.8;
  };

  const photonPlace = (c: import('./swarm').Ctx, out: Vector3) => {
    const e = st.current, ab = leafAbsorbance(e.wl);
    const paT = Y.ueB + OFF.pali * e.ex, paB = Y.paB + OFF.pali * e.ex, spB = Y.spB + OFF.spongy * e.ex, spT = Y.paB + OFF.spongy * e.ex;
    let yEnd: number;
    if (R(c, 2) > ab) yEnd = Y.leB + OFF.lower * e.ex - 1.3;
    else yEnd = R(c, 3) < 0.82 ? lerp(paT, paB, R(c, 4)) : lerp(spT, spB, R(c, 4));
    const yS = 3.7 + OFF.cuticle * e.ex;
    out.set(-4.1 + 8.2 * R(c, 0) + 0.5 * c.p, lerp(yS, yEnd, c.p), -1.1 + 2.2 * R(c, 1));
    if (c.p > 0.9) c.s = 1 + (c.p - 0.9) * 9;
    c.fo = 0;
  };

  const xylemPlace = (rev: boolean) => (c: import('./swarm').Ctx, out: Vector3) => {
    const v = rev ? SIEVE[Math.floor(R(c, 0) * 2)] : XYLEM[Math.floor(R(c, 0) * 3)];
    const p = rev ? 1 - c.p : c.p;
    out.set(VEIN_X + v[0] + (R(c, 1) - 0.5) * 0.06, v[1] + (R(c, 2) - 0.5) * 0.06, -HZ - 0.1 + (D + 0.2) * p);
  };
  const lateral = (rev: boolean) => (c: import('./swarm').Ctx, out: Vector3) => {
    const e = st.current;
    const v = rev ? SIEVE[Math.floor(R(c, 0) * 2)] : XYLEM[Math.floor(R(c, 0) * 3)];
    const z = -1 + 2 * R(c, 1), side = R(c, 2) < 0.5 ? -1 : 1;
    const a = TMP[0].set(VEIN_X + v[0], v[1], z);
    const mid = TMP[1].set(VEIN_X + side * 0.95, v[1] * 0.8, z);
    const inP = R(c, 3) < 0.5;
    const t = TMP[2].set(VEIN_X + side * (1.3 + R(c, 4) * 1.2), inP ? lerp(0.2, 1.3, R(c, 5)) + OFF.pali * e.ex : lerp(-1.3, -0.3, R(c, 5)) + OFF.spongy * e.ex, z + (R(c, 6) - 0.5) * 0.4);
    if (!rev) route(c.p, [a, mid, t], [0.35, 0.65], out); else route(c.p, [t, mid, a], [0.65, 0.35], out);
  };

  const e = () => st.current;
  return (
    <>
      <Swarm max={Math.round(130 * f)} size={0.06} color={wavelengthHex(wl)} additive clip={planes} enabled={lt}
        active={() => e().light} speed={() => 0.3} place={photonPlace} fadeIn={0.04} fadeOut={0} />
      <Swarm max={Math.round(90 * f)} size={0.05} color="#a5a3c9" clip={planes} enabled={gas}
        active={() => e().open * clamp(e().co2 / 900, 0.15, 1)} speed={() => 0.2} place={gasPlace('co2')} />
      <Swarm max={Math.round(60 * f)} size={0.05} color="#fb7185" clip={planes} enabled={gas}
        active={() => e().open * e().o2} speed={() => 0.2} place={gasPlace('o2')} />
      <Swarm max={Math.round(70 * f)} size={0.042} color="#bae6fd" opacity={0.85} clip={planes} enabled={gas}
        active={() => e().open * (0.25 + 0.75 * clamp((e().temp - 5) / 40))} speed={() => 0.2} place={gasPlace('h2o')} />
      <Swarm max={Math.round(40 * f)} size={0.04} color="#38bdf8" clip={planes} enabled={tr}
        active={() => (0.2 + 0.8 * e().open) * Math.sqrt(e().water)} speed={() => 0.2 + 0.25 * e().open} place={xylemPlace(false)} fadeIn={0.03} fadeOut={0.03} />
      <Swarm max={Math.round(30 * f)} size={0.05} shape="octa" color="#fef3c7" clip={planes} enabled={tr}
        active={() => clamp(e().calvin * 1.2)} speed={() => 0.18} place={xylemPlace(true)} fadeIn={0.03} fadeOut={0.03} />
      <Swarm max={Math.round(30 * f)} size={0.035} color="#38bdf8" clip={planes} enabled={tr}
        active={() => (0.2 + 0.8 * e().open) * Math.sqrt(e().water)} speed={() => 0.25} place={lateral(false)} />
      <Swarm max={Math.round(26 * f)} size={0.045} shape="octa" color="#fef3c7" clip={planes} enabled={tr}
        active={() => clamp(e().calvin * 1.2)} speed={() => 0.22} place={lateral(true)} />
    </>
  );
}

function LightRays({ st }: { st: SRef }) {
  const mats = useRef<(MeshBasicMaterial | null)[]>([]);
  const rays = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: -3.6 + i * 1.2, r: 0.16 + (i % 3) * 0.05 })), []);
  const enabled = useL04((s) => s.light);
  useFrame(() => { mats.current.forEach((mat) => { if (mat) mat.opacity = enabled ? 0.07 * st.current.light : 0; }); });
  return (
    <group position={[0, 4.4, 0]} rotation={[0, 0, -0.08]}>
      {rays.map((r, i) => (
        <mesh key={i} position={[r.x, 0, 0]} renderOrder={1}>
          <cylinderGeometry args={[r.r * 0.7, r.r * 1.5, 4.6, 8, 1, true]} />
          <meshBasicMaterial ref={(mat) => { mats.current[i] = mat; }} color="#fff4c2" transparent opacity={0} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- the scene ---------- */
export function LeafScene({ quality }: SceneProps) {
  const gl = useThree((s) => s.gl);
  const sim = useLZ((s) => s.sim);
  const out = useSimOutputs();
  const root = useRef<Group>(null);
  const light = useRef<import('three').PointLight>(null);
  const slicePlane = useRef<Mesh>(null);
  const plane = useMemo(() => new Plane(new Vector3(0, 0, -1), 50), []);
  const planes = useMemo(() => [plane], [plane]);
  const tmpP = useMemo(() => new Vector3(), []);
  const tmpN = useMemo(() => new Vector3(), []);
  const st = useRef<Shared>({ ex: 0, open: out.stomatalOpenness, light: 1, o2: 0.5, calvin: 0.5, water: 0.8, temp: 25, co2: 420, wl: null });
  const target = {
    light: effectiveLight(sim.lightPct, sim.autoDayNight, sim.hourOfDay), open: out.stomatalOpenness, o2: out.o2Evolution, calvin: out.calvinTurnover,
    water: clamp(sim.waterPct / 100), temp: sim.tempC, co2: sim.co2Ppm, wl: sim.wavelengthNm,
  };
  const tgt = useRef(target);
  tgt.current = target;

  useEffect(() => {
    const prev = gl.localClippingEnabled;
    gl.localClippingEnabled = true;
    return () => { gl.localClippingEnabled = prev; };
  }, [gl]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), s = st.current, t = tgt.current, ui = useL04.getState();
    s.ex = damp(s.ex, ui.explode ? 1 : 0, 3.5, dt);
    s.open = damp(s.open, t.open, 3, dt);
    s.light = damp(s.light, t.light, 4, dt);
    s.o2 = t.o2; s.calvin = t.calvin; s.water = t.water; s.temp = t.temp; s.co2 = t.co2; s.wl = t.wl;
    const g = root.current;
    if (g) {
      const zc = ui.slice <= 0.001 ? 50 : 1.3 - ui.slice * 2.6;
      tmpP.set(0, 0, zc); g.localToWorld(tmpP);
      tmpN.set(0, 0, -1).transformDirection(g.matrixWorld);
      plane.setFromNormalAndCoplanarPoint(tmpN, tmpP);
      if (slicePlane.current) { slicePlane.current.visible = ui.slice > 0.001; slicePlane.current.position.z = zc; }
    }
    if (light.current) light.current.intensity = 6 + 40 * s.light;
  });

  const q = quality;
  const labels = useL04((s) => s.labels);
  const veinNodes = nodes.filter((n) => LAYER_OF[n.id] === null);
  const beacon = (id: string, color?: string) => { const n = nodes.find((x) => x.id === id); return n ? <Beacon id={id} position={n.position} color={color} /> : null; };
  return (
    <group ref={root} position={[0, 0.15, 0]}>
      <pointLight ref={light} position={[0, 4.5, 3]} color="#fff3c4" distance={0} decay={1.5} />
      <LightRays st={st} />

      <Layer name="cuticle" st={st}><Cuticle planes={planes} /></Layer>
      <Layer name="upper" st={st}><Epidermis upper planes={planes} q={q} /></Layer>
      <Layer name="pali" st={st}>
        <Palisade st={st} planes={planes} q={q} />
        {beacon('L04.chloroplasts', '#86efac')}
        {beacon('L04.light-absorption', '#fde68a')}
      </Layer>
      <Layer name="spongy" st={st}>
        <Spongy planes={planes} q={q} st={st} />
        <AirSpaces planes={planes} />
      </Layer>
      <Layer name="lower" st={st}>
        <Epidermis upper={false} planes={planes} q={q} />
        {STOMATA.map((s, i) => <Stoma key={i} x={s.x} z={s.z} st={st} planes={planes} />)}
        {beacon('L04.gas-exchange', '#bae6fd')}
      </Layer>

      <Vein st={st} planes={planes} />
      {veinNodes.map((n) => (
        <Pin key={n.id} nodeId={n.id} position={[n.position[0], n.position[1] + (n.id === 'L04.phloem' ? -0.7 : 0.8), 0.8]} alwaysVisible={labels} forceVisible={labels} />
      ))}

      <Flows st={st} planes={planes} q={q} />

      <mesh ref={slicePlane} visible={false} renderOrder={3}>
        <planeGeometry args={[W + 0.4, 4.6]} />
        <meshBasicMaterial color="#5eead4" transparent opacity={0.1} side={DoubleSide} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </mesh>

      <DomOverlay><L04Overlay /></DomOverlay>
    </group>
  );
}
