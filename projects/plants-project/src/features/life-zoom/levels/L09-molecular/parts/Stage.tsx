'use client';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, CatmullRomCurve3, Color, DoubleSide, Object3D, PlaneGeometry, TubeGeometry, Vector3, type InstancedMesh, type Mesh } from 'three';
import { Interactive, useLZ } from '../../../engine/kit';
import type { Vec3 } from '../../../core/types';
import { carotenoid, chlorophyll, fe2s2, fe4s4, flavin, merge, nicotinamide, quinone, tyrosine } from '../chem';
import { K, P } from '../layout';
import { CHL_POS, absorbance, lambdaColor, live } from '../sim';
import { Molecule } from './Mol';
import { Hit, Tag, noRay } from './util';

const NIC = nicotinamide();
const HERO = chlorophyll({ tail: true, subst: true });

/** Everything that never moves, merged into ONE ball-and-stick batch (2 draw calls). */
export function StaticMolecules() {
  const mol = useMemo(() => {
    const mini = chlorophyll({});
    const pheo = chlorophyll({ metal: 'H2' });
    const Q = quinone(), Y = tyrosine();
    return merge([
      { mol: HERO, pos: P.hero },
      ...P.ant.map((p, i) => ({ mol: mini, pos: p, rotZ: 0.4 + i * 1.3 })),
      { mol: mini, pos: P.p680A, rotZ: 0.2 }, { mol: mini, pos: P.p680B, rotZ: 0.6 },
      { mol: pheo, pos: P.pheo, rotZ: 0.3 },
      { mol: mini, pos: P.p700A, rotZ: 0.1 }, { mol: mini, pos: P.p700B, rotZ: 0.5 },
      { mol: mini, pos: P.a0, rotZ: 0.9 },
      { mol: Y, pos: P.yz, rotZ: 0 },
      { mol: Q, pos: P.qa, rotZ: 0.4 }, { mol: Q, pos: P.a1, rotZ: -0.5 }, { mol: Q, pos: P.relay.pq, rotZ: 0.2 },
      { mol: fe4s4(), pos: P.fes, rotY: 0.5, rotX: 0.3 }, { mol: fe2s2(), pos: P.fd },
      { mol: flavin(), pos: [P.flavin[0] - 2.4 * K * 1.7, P.flavin[1], P.flavin[2]], rotZ: 0 },
      { mol: NIC.mol, pos: P.nadp },
      { mol: carotenoid(), pos: P.caro, rotZ: Math.PI / 2 },
    ]);
  }, []);
  return <Molecule mol={mol} />;
}

/** soft additive halos that show excitation (gold), P⁺ (white), triplet (violet), extra electron (cyan) … */
const HALOS: { pos: Vec3; s: Vec3; kind: string; i?: number }[] = [
  ...CHL_POS.map((p, i) => ({ pos: [p[0], p[1], p[2] - 0.2] as Vec3, s: [i === 0 ? 2.3 : 1.9, i === 0 ? 2.3 : 1.9, 0.9] as Vec3, kind: 'chl', i })),
  { pos: P.yz, s: [1.3, 1.3, 1.3], kind: 'yz' },
  { pos: [P.flavin[0] - 1.6, P.flavin[1], P.flavin[2]], s: [2.4, 2.0, 1.2], kind: 'flav' },
  { pos: P.fd, s: [1.8, 1.4, 1.2], kind: 'fd' },
  { pos: P.caro, s: [1.0, 5.6, 1.0], kind: 'caro' },
  { pos: P.nadp, s: [1.6, 1.6, 1.0], kind: 'nad' },
  { pos: P.oec, s: [2.0, 2.0, 2.0], kind: 'oec' },
];
const MODE_COL = ['#fde047', '#e0f2fe', '#a78bfa', '#22d3ee'].map((c) => new Color(c));
export function Halos() {
  const ref = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const c = useMemo(() => new Color(), []);
  useLayoutEffect(() => { const m = ref.current; if (m) HALOS.forEach((_, i) => m.setColorAt(i, c.set('#000'))); }, [c]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = useLZ.getState().reducedMotion ? 0 : clock.elapsedTime;
    HALOS.forEach((h, i) => {
      let v = 0;
      c.set('#000');
      if (h.kind === 'chl') { v = live.glow[h.i!]!; c.copy(MODE_COL[live.mode[h.i!]!]!); }
      else if (h.kind === 'yz') { v = live.yz; c.set('#22d3ee'); }
      else if (h.kind === 'flav') { v = live.flav; c.set('#fde047'); }
      else if (h.kind === 'fd') { v = live.fd; c.set('#22d3ee'); }
      else if (h.kind === 'caro') { v = live.caro; c.set('#fb923c'); }
      else if (h.kind === 'nad') { v = live.nadMix; c.set('#d946ef'); }
      else if (h.kind === 'oec') { v = live.oecGlow * 0.8; c.set('#a855f7'); }
      const pulse = 1 + 0.06 * Math.sin(t * 6 + i);
      o.position.set(...h.pos);
      o.scale.set(h.s[0] * pulse * 0.62, h.s[1] * pulse * 0.62, h.s[2] * 0.6);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      c.multiplyScalar(Math.min(1, v) * 0.3);
      m.setColorAt(i, c);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, HALOS.length]} raycast={noRay} frustumCulled={false}>
      <sphereGeometry args={[1, 14, 10]} />
      <meshBasicMaterial transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

/** π-electron cloud of the hero chlorophyll: grows when a photon is absorbed */
export function PiCloud() {
  const ring = useRef<Mesh>(null);
  const e1 = useRef<Mesh>(null);
  const e2 = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const t = useLZ.getState().reducedMotion ? 0 : live.clock;
    const L = live.pi;
    const s = 1 + 0.5 * L;
    ring.current?.scale.set(s, s, 1);
    const r = 1.3 * s, w = 1.4 + 3.2 * L;
    for (const [m, ph] of [[e1.current, 0], [e2.current, Math.PI]] as [Mesh | null, number][]) m?.position.set(Math.cos(t * w + ph) * r, Math.sin(t * w + ph) * r, 0.12);
    const mat = ring.current?.material as { opacity: number } | undefined;
    if (mat) mat.opacity = 0.18 + 0.6 * L;
  });
  return (
    <group position={P.hero}>
      <mesh ref={ring} raycast={noRay}>
        <torusGeometry args={[1.3, 0.05, 8, 48]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.2} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {[e1, e2].map((r, i) => (
        <mesh key={i} ref={r} raycast={noRay}>
          <sphereGeometry args={[0.1, 10, 8]} />
          <meshBasicMaterial color="#67e8f9" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** NADPH hydride atom on the nicotinamide C4 + Cu atom of PC + b6f block (relay icons) */
export function RelayIcons() {
  const h = useRef<Mesh>(null);
  useFrame(() => { if (h.current) h.current.scale.setScalar(live.nadH > 0.5 ? 1 : 0.0001); });
  const c4 = NIC.mol.atoms[NIC.c4]!.p;
  return (
    <>
      <mesh ref={h} position={[P.nadp[0] + c4[0], P.nadp[1] + c4[1] + 0.32, P.nadp[2] + 0.1]} raycast={noRay}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial color="#f1f5f9" emissive="#d946ef" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={P.relay.b6f} raycast={noRay}><boxGeometry args={[1.1, 1.8, 0.9]} /><meshStandardMaterial color="#8b5cf6" transparent opacity={0.6} /></mesh>
      <mesh position={P.relay.pc} raycast={noRay}><sphereGeometry args={[0.75, 14, 10]} /><meshStandardMaterial color="#60a5fa" transparent opacity={0.7} /></mesh>
      <mesh position={P.relay.pc} raycast={noRay}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#b45309" emissive="#b45309" emissiveIntensity={0.6} /></mesh>
      <Tag pos={[P.relay.pq[0], P.relay.pq[1] - 1.4, P.relay.pq[2]]} text="PQ" always />
      <Tag pos={[P.relay.b6f[0], P.relay.b6f[1] - 1.5, P.relay.b6f[2]]} text="b₆f" always />
      <Tag pos={[P.relay.pc[0], P.relay.pc[1] + 1.3, P.relay.pc[2]]} text="PC (Cu)" always />
    </>
  );
}

/** faint dotted curve = electron relay PQ → b₆f → PC → P700 */
export function RelayCurve() {
  const ref = useRef<InstancedMesh>(null);
  const R = P.relay;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const curve = new CatmullRomCurve3([P.qa, R.pq, R.b6f, R.pc, P.p700A].map((p) => new Vector3(p[0], p[1], p[2] - 0.2)));
    const o = new Object3D();
    for (let i = 0; i < 70; i++) {
      o.position.copy(curve.getPointAt(i / 69));
      o.scale.setScalar(0.06);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [R]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 70]} raycast={noRay} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 5]} />
      <meshBasicMaterial color="#22d3ee" transparent opacity={0.4} toneMapped={false} />
    </instancedMesh>
  );
}

/** wavy gold "photon" glyph pointing at the hero chlorophyll */
export function PhotonGlyph() {
  const geo = useMemo(() => {
    const dir = new Vector3(0.6, -0.8, 0).normalize(), perp = new Vector3(0.8, 0.6, 0);
    const pts: Vector3[] = [];
    const s = new Vector3(P.hero[0] - 4.8, P.hero[1] + 6.2, 1.2);
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      pts.push(s.clone().addScaledVector(dir, t * 3.2).addScaledVector(perp, 0.28 * Math.sin(t * Math.PI * 7)));
    }
    return new TubeGeometry(new CatmullRomCurve3(pts), 60, 0.045, 6, false);
  }, []);
  return (
    <Interactive id="L09.photon-absorption">
      <mesh geometry={geo} raycast={noRay}><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.9} /></mesh>
      <Hit r={1.6} pos={[P.hero[0] - 3.3, P.hero[1] + 4.6, 1.2]} />
      <Tag owner="L09.photon-absorption" pos={[P.hero[0] - 3.6, P.hero[1] + 7.2, 1.2]} text="hν" />
    </Interactive>
  );
}

/** two spectrum strips: incoming white light and what chlorophyll REFLECTS (the green gap) + a marker for the current photon */
export function SpectrumStrip() {
  const marker = useRef<Mesh>(null);
  const mk = (reflect: boolean) => {
    const g = new PlaneGeometry(6.4, 0.55, 64, 1);
    const col = new Float32Array(g.attributes.position!.count * 3);
    const c = new Color();
    for (let i = 0; i < g.attributes.position!.count; i++) {
      const x = g.attributes.position!.getX(i);
      const l = 400 + ((x + 3.2) / 6.4) * 300;
      c.set(lambdaColor(l));
      if (reflect) c.multiplyScalar(0.06 + 0.94 * (1 - absorbance(l)));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    return g;
  };
  const gA = useMemo(() => mk(false), []);
  const gB = useMemo(() => mk(true), []);
  useFrame(() => {
    const m = marker.current;
    if (!m) return;
    m.position.x = P.spectrum[0] + ((live.lambda - 400) / 300) * 6.4 - 3.2;
    (m.material as unknown as { color: Color }).color.set(lambdaColor(live.lambda));
  });
  return (
    <Interactive id="L09.absorption-spectrum">
      <mesh geometry={gA} position={[P.spectrum[0], P.spectrum[1] + 0.35, P.spectrum[2]]} raycast={noRay}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} /></mesh>
      <mesh geometry={gB} position={[P.spectrum[0], P.spectrum[1] - 0.4, P.spectrum[2]]} raycast={noRay}><meshBasicMaterial vertexColors side={DoubleSide} toneMapped={false} /></mesh>
      <mesh ref={marker} position={[P.spectrum[0], P.spectrum[1] + 0.95, P.spectrum[2]]} rotation={[0, 0, Math.PI]} raycast={noRay}><coneGeometry args={[0.18, 0.35, 3]} /><meshBasicMaterial toneMapped={false} /></mesh>
      <Hit size={[6.6, 1.6, 0.6]} pos={[P.spectrum[0], P.spectrum[1], P.spectrum[2]]} />
      <Tag owner="L09.absorption-spectrum" pos={[P.spectrum[0], P.spectrum[1] - 1.5, P.spectrum[2]]} text="400 nm → 700 nm" />
    </Interactive>
  );
}

/** Kok-cycle glyph: S₀ … S₄ beads around a ring; the active state glows */
export function KokRing() {
  const beads = useRef<(Mesh | null)[]>([]);
  useFrame(() => {
    const k = live.kok;
    const act = k.j === 3 && k.p < 1 ? 4 : k.S;
    beads.current.forEach((m, i) => {
      if (!m) return;
      const on = i === act;
      m.scale.setScalar(on ? 1.5 : 1);
      (m.material as unknown as { emissiveIntensity: number }).emissiveIntensity = on ? 1.6 : 0.25;
    });
  });
  const c = P.kokRing;
  return (
    <Interactive id="L09.kok-cycle" position={c}>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = Math.PI / 2 - (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} ref={(r) => { beads.current[i] = r; }} position={[Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0]}>
            <sphereGeometry args={[0.2, 12, 10]} />
            <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={0.25} />
          </mesh>
        );
      })}
      <mesh><torusGeometry args={[1.25, 0.02, 6, 40]} /><meshBasicMaterial color="#c084fc" transparent opacity={0.4} /></mesh>
      <Hit r={1.7} />
      <Tag owner="L09.kok-cycle" pos={[0, -2.1, 0]} text="S₀ → S₁ → S₂ → S₃ → S₄ → S₀" />
    </Interactive>
  );
}

export function Zones() {
  const lang = useLZ((s) => s.lang);
  void lang;
  return (
    <>
      <Interactive id="L09.chlorophyll-a"><Hit r={2.2} pos={P.hero} /><Tag owner="L09.chlorophyll-a" pos={[P.hero[0], P.hero[1] + 2.2, 1]} text="Mg²⁺" /><Tag owner="L09.chlorophyll-a" pos={[P.hero[0] - 0.2, P.hero[1] - 6.4, 1]} text={{ en: 'phytol tail', ur: 'فائٹول دم' }} /><Tag owner="L09.chlorophyll-a" pos={[P.hero[0] + 2.2, P.hero[1] - 1.6, 1]} text={{ en: 'porphyrin (chlorin) ring', ur: 'پورفیرن (کلورِن) چھلا' }} /></Interactive>
      <Interactive id="L09.p680"><Hit r={2.0} pos={[(P.p680A[0] + P.p680B[0]) / 2, (P.p680A[1] + P.p680B[1]) / 2, 0]} /></Interactive>
      <Interactive id="L09.pheophytin"><Hit r={1.5} pos={P.pheo} /></Interactive>
      <Interactive id="L09.p700"><Hit r={2.0} pos={[(P.p700A[0] + P.p700B[0]) / 2, (P.p700A[1] + P.p700B[1]) / 2, 0]} /></Interactive>
      <Interactive id="L09.tyrosine-z"><Hit r={1.0} pos={P.yz} /></Interactive>
      <Interactive id="L09.antenna-transfer"><Hit r={1.1} pos={[(P.ant[1]![0] + P.ant[2]![0]) / 2, (P.ant[1]![1] + P.ant[2]![1]) / 2 + 0.4, 0.8]} /></Interactive>
      <Interactive id="L09.electron-flow"><Hit r={1.5} pos={[P.relay.b6f[0] + 0.2, P.relay.b6f[1] + 3.0, P.relay.b6f[2] + 0.6]} /></Interactive>
      <Interactive id="L09.carotenoid"><Hit size={[1.4, 11.5, 1.6]} pos={P.caro} /><Tag owner="L09.carotenoid" pos={[P.caro[0] + 1.4, P.caro[1] + 6.2, P.caro[2]]} text="β-carotene" /></Interactive>
      <Interactive id="L09.nadph-formation"><Hit r={2.6} pos={[(P.flavin[0] + P.nadp[0]) / 2, P.flavin[1], 0.4]} /></Interactive>
    </>
  );
}
