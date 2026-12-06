'use client';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { CylinderGeometry, MathUtils, Object3D, SphereGeometry, type Group, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { Interactive, useLZ } from '../../../engine/kit';
import type { QualityTier, Vec3 } from '../../../core/types';
import { POS } from '../layout';
import { live } from '../sim';
import { Hit, blob, noRay, segFor, useGlowMat, useProteinMat } from './geo';

const SPH = new SphereGeometry(1, 12, 10);

/** emissive pulse = resting glow + electron-activity glow + hover/focus boost */
function useGlow(key: string | null, ids: string[], mats: MeshStandardMaterial[], base = 0.1, gain = 0.9) {
  useFrame(() => {
    const s = useLZ.getState();
    const hot = ids.some((i) => s.hoveredNode === i || s.focusedNode === i) ? 0.35 : 0;
    const g = base + (key ? gain * (live.glow[key] ?? 0) : 0) + hot;
    for (const m of mats) m.emissiveIntensity = g;
  });
}

function Cof({ p, r, m }: { p: Vec3; r: number; m: MeshStandardMaterial }) {
  return <mesh position={p} scale={r} geometry={SPH} material={m} raycast={noRay} />;
}

/** static little glowing spheres (chlorophylls) as ONE instanced mesh */
function Dots({ pts, r, color }: { pts: Vec3[]; r: number; color: string }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    pts.forEach((p, i) => {
      o.position.set(...p);
      o.scale.setScalar(r);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [pts, r]);
  return (
    <instancedMesh ref={ref} args={[SPH, undefined, pts.length]} raycast={noRay} frustumCulled={false}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
    </instancedMesh>
  );
}

/* ------------------------------------------------------------------ LHCII trimer */
export function Lhcii({ position, q, seed = 1 }: { position: Vec3; q: QualityTier; seed?: number }) {
  const m = useProteinMat('#a3e635', 0.55);
  useGlow('psii', ['L08.lhcii'], [m], 0.1, 0.35);
  const seg = segFor(q);
  const lobes = [0, 1, 2].map((k) => {
    const a = k * 2.094 + 0.5;
    return [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34] as Vec3;
  });
  const chl = useMemo(() => lobes.flatMap((l, k) => [0, 1, 2, 3, 4].map((j) => [l[0] + Math.cos(j * 1.3 + k) * 0.17, (j - 2) * 0.22, l[2] + Math.sin(j * 1.3 + k) * 0.17] as Vec3)), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Interactive id="L08.lhcii" position={position}>
      {lobes.map((l, k) => (
        <mesh key={k} position={l} geometry={blob(0.3, 0.68, 0.3, seed + k, 0.12, seg)} material={m} />
      ))}
      <Dots pts={chl} r={0.05} color="#d9f99d" />
    </Interactive>
  );
}

/* ------------------------------------------------------------------ PSII dimer + OEC */
function PsiiMonomer({ dx, q, mats }: { dx: number; q: QualityTier; mats: Record<string, MeshStandardMaterial> }) {
  const seg = segFor(q);
  return (
    <group position={[dx, 0, 0]}>
      <mesh geometry={blob(0.8, 0.8, 0.9, dx > 0 ? 2 : 5, 0.14, seg)} material={mats.body!} />
      <mesh position={[0, 0.88, 0.02]} geometry={blob(0.55, 0.38, 0.5, 3, 0.1, seg)} material={mats.cap!} />
      {/* P680 pair, pheophytin, quinones */}
      <Cof p={[-0.08, 0.4, 0]} r={0.1} m={mats.chl!} />
      <Cof p={[0.08, 0.4, 0]} r={0.1} m={mats.chl!} />
      <Cof p={[0, 0, 0.4]} r={0.075} m={mats.pheo!} />
      <Cof p={[0, -0.4, 0.45]} r={0.08} m={mats.quin!} />
      <Cof p={[0.55, -0.45, 0.7]} r={0.1} m={mats.quin!} />
    </group>
  );
}

export function Psii({ q }: { q: QualityTier }) {
  const mats = {
    body: useProteinMat('#10b981', 0.5),
    cap: useProteinMat('#6ee7b7', 0.62),
    chl: useGlowMat('#bef264', 0.8),
    pheo: useGlowMat('#86efac', 0.6),
    quin: useGlowMat('#fde68a', 0.5),
  };
  useGlow('psii', ['L08.psii'], [mats.body, mats.cap]);
  useGlow('psii', [], [mats.chl], 0.7, 1.4);
  return (
    <Interactive id="L08.psii" position={[-5.3, 0, 0]}>
      <PsiiMonomer dx={-0.85} q={q} mats={mats} />
      <PsiiMonomer dx={0.85} q={q} mats={mats} />
    </Interactive>
  );
}

/** Mn₄CaO₅ knob (stylised) sitting on the lumenal cap of the active PSII monomer */
export function Oec() {
  const mn = useGlowMat('#a855f7', 0.9);
  const ca = useGlowMat('#d9f99d', 0.6);
  const halo = useMemo(() => ({ r: 0.4 }), []);
  useFrame(() => {
    const s = useLZ.getState();
    const hot = s.hoveredNode === 'L08.oec-water-splitting' || s.focusedNode === 'L08.oec-water-splitting' ? 0.4 : 0;
    mn.emissiveIntensity = 0.7 + 1.6 * (live.glow.oec ?? 0) + hot;
    ca.emissiveIntensity = 0.5 + 0.8 * (live.glow.oec ?? 0);
  });
  const pts: Vec3[] = [[-0.1, -0.08, 0], [0.1, -0.08, 0], [0, 0.08, 0.1], [0, 0.1, -0.1]];
  return (
    <Interactive id="L08.oec-water-splitting" position={[-4.45, 1.38, 0.62]}>
      {pts.map((p, i) => <Cof key={i} p={p} r={0.075} m={mn} />)}
      <Cof p={[0.14, 0.12, 0.08]} r={0.06} m={ca} />
      <Hit r={halo.r} />
    </Interactive>
  );
}

/* ------------------------------------------------------------------ cytochrome b6f dimer */
export function B6f({ q }: { q: QualityTier }) {
  const seg = segFor(q);
  const body = useProteinMat('#8b5cf6', 0.5);
  const head = useProteinMat('#c4b5fd', 0.62);
  const haem = useGlowMat('#dc2626', 0.5);
  const site = useGlowMat('#fde68a', 0.5);
  useGlow('b6f', ['L08.cytochrome-b6f'], [body, head]);
  useGlow('b6f', [], [haem, site], 0.5, 1.2);
  return (
    <Interactive id="L08.cytochrome-b6f" position={[-0.1, 0, 0]}>
      {[-0.5, 0.5].map((dx, k) => (
        <group key={k} position={[dx, 0, 0]}>
          <mesh geometry={blob(0.46, 0.74, 0.62, 7 + k, 0.12, seg)} material={body} />
          <mesh position={[0, 1.02, 0.1]} geometry={blob(0.3, 0.42, 0.3, 4 + k, 0.1, seg)} material={head} />
          <Cof p={[0.12, 1.32, 0.12]} r={0.07} m={site} />
          <Cof p={[0, 0.2, 0.1]} r={0.075} m={haem} />
          <Cof p={[0, -0.15, 0.1]} r={0.075} m={haem} />
          <Cof p={[0, 0.3, 0.52]} r={0.07} m={site} />
          <Cof p={[0, -0.32, 0.52]} r={0.07} m={site} />
        </group>
      ))}
    </Interactive>
  );
}

/* ------------------------------------------------------------------ PSI + LHCI */
export function Psi({ q }: { q: QualityTier }) {
  const seg = segFor(q);
  const body = useProteinMat('#22c55e', 0.46);
  const hump = useProteinMat('#86efac', 0.6);
  const lh = useProteinMat('#a3e635', 0.5);
  const chl = useGlowMat('#bef264', 0.8);
  const qn = useGlowMat('#fde68a', 0.5);
  const fe = useGlowMat('#ea580c', 0.7);
  useGlow('psi', ['L08.psi'], [body, hump, lh]);
  useGlow('psi', [], [chl, qn, fe], 0.7, 1.4);
  return (
    <Interactive id="L08.psi" position={POS.psi}>
      <mesh geometry={blob(1.3, 0.8, 1.0, 3, 0.12, seg)} material={body} />
      <mesh position={[0.1, -0.95, 0.05]} geometry={blob(0.58, 0.42, 0.5, 6, 0.1, seg)} material={hump} />
      <mesh position={[-0.15, 0.86, 0.3]} geometry={blob(0.42, 0.2, 0.36, 2, 0.1, seg)} material={hump} />
      <Cof p={[-0.28, 0.4, 0.05]} r={0.1} m={chl} />
      <Cof p={[-0.12, 0.4, 0.05]} r={0.1} m={chl} />
      <Cof p={[-0.2, 0, 0.3]} r={0.08} m={chl} />
      <Cof p={[-0.2, -0.3, 0.3]} r={0.08} m={qn} />
      {[[0, -0.85, 0.3], [0.15, -1.0, 0.25], [0.3, -1.1, 0.3]].map((p, i) => <Cof key={i} p={p as Vec3} r={0.065} m={fe} />)}
      {[[1.75, 0, 0.55], [1.95, 0, 0.15], [1.95, 0, -0.25], [1.75, 0, -0.65]].map((p, i) => (
        <mesh key={i} position={p as Vec3} geometry={blob(0.3, 0.55, 0.3, 11 + i, 0.1, seg)} material={lh} />
      ))}
    </Interactive>
  );
}

/* ------------------------------------------------------------------ FNR */
export function Fnr({ q }: { q: QualityTier }) {
  const m = useProteinMat('#fde047', 0.78);
  const fad = useGlowMat('#f59e0b', 0.7);
  useGlow('fnr', ['L08.fnr-nadp-reductase'], [m]);
  useGlow('fnr', [], [fad], 0.7, 1.3);
  return (
    <Interactive id="L08.fnr-nadp-reductase" position={POS.fnr}>
      <mesh geometry={blob(0.44, 0.36, 0.4, 9, 0.14, segFor(q))} material={m} />
      <Cof p={[0, 0.05, 0.3]} r={0.1} m={fad} />
      <Hit r={0.55} />
    </Interactive>
  );
}

/* ------------------------------------------------------------------ ATP synthase (CF0–CF1) */
export function AtpSynthase({ q }: { q: QualityTier }) {
  const seg = segFor(q);
  const rotor = useRef<Group>(null);
  const ring = useRef<InstancedMesh>(null);
  const a = useProteinMat('#cbd5e1', 0.72);
  const alpha = useProteinMat('#94a3b8', 0.95);
  const beta = useProteinMat('#64748b', 0.95);
  const rod = useGlowMat('#e2e8f0', 0.35);
  const ringMat = useGlowMat('#f1f5f9', 0.3);
  const cyl = useMemo(() => new CylinderGeometry(0.105, 0.105, 1.22, 8), []);
  useLayoutEffect(() => {
    const m = ring.current;
    if (!m) return;
    const o = new Object3D();
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * Math.PI * 2;
      o.position.set(Math.cos(ang) * 0.5, 0, Math.sin(ang) * 0.5);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(() => {
    if (rotor.current) rotor.current.rotation.y = MathUtils.degToRad(live.ringAngle);
    const s = useLZ.getState();
    const hot = ['L08.atp-synthase', 'L08.c-ring'].some((i) => s.hoveredNode === i || s.focusedNode === i) ? 0.3 : 0;
    const g = live.glow.atp ?? 0;
    alpha.emissiveIntensity = 0.1 + hot;
    beta.emissiveIntensity = 0.1 + hot + g * 1.6;
    beta.emissive.set(g > 0.05 ? '#f59e0b' : '#64748b');
    a.emissiveIntensity = 0.1 + hot;
  });
  return (
    <Interactive id="L08.atp-synthase" position={POS.atpRing}>
      <mesh position={[0.72, 0, 0.05]} geometry={blob(0.32, 0.64, 0.4, 5, 0.1, seg)} material={a} />
      {/* peripheral stalk (b₂ / δ) */}
      <mesh position={[0.82, -1.25, 0.05]} rotation={[0, 0, 0.12]}>
        <cylinderGeometry args={[0.06, 0.06, 1.4, 6]} />
        <primitive object={alpha} attach="material" />
      </mesh>
      {/* F1 head: α₃β₃ */}
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const ang = (k / 6) * Math.PI * 2;
        return <mesh key={k} position={[Math.cos(ang) * 0.46, -2.25, Math.sin(ang) * 0.46]} geometry={blob(0.36, 0.55, 0.36, 20 + k, 0.08, seg)} material={k % 2 ? beta : alpha} />;
      })}
      <mesh position={[0, -1.6, 0]} geometry={blob(0.34, 0.14, 0.34, 4, 0.05, seg)} material={alpha} />
      <Interactive id="L08.c-ring">
        <group ref={rotor}>
          <instancedMesh ref={ring} args={[cyl, undefined, 14]} frustumCulled={false} material={ringMat} />
          <mesh position={[0, -1.05, 0]} material={rod}>
            <cylinderGeometry args={[0.08, 0.08, 1.7, 8]} />
          </mesh>
          {/* one marked c-subunit so the rotation is visible */}
          <mesh position={[0.5, 0.0, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 1.24, 8]} />
            <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.9} />
          </mesh>
        </group>
        <Hit r={0.62} />
      </Interactive>
    </Interactive>
  );
}
