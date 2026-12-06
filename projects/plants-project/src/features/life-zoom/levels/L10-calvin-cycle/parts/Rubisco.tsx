'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Object3D, type Group, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { Interactive, useLZ } from '../../../engine/kit';
import { useCycle } from '../cycleStore';
import { POS } from '../layout';
import { RT } from '../rt';
import { stepAt } from '../stoich';

const L_COLORS = ['#2dd4bf', '#38bdf8', '#2dd4bf', '#38bdf8'];

/**
 * RuBisCO, simplified L₈S₈ (hexadecamer): 8 large subunits as 4 dimers around a 4-fold axis (2 layers of 4),
 * capped by 4 small subunits at each pole. Gold dots = the 8 active sites (one per large subunit).
 */
export function Rubisco() {
  const quality = useLZ((s) => s.quality);
  const spin = useRef<Group>(null);
  const lRef = useRef<InstancedMesh>(null);
  const sRef = useRef<InstancedMesh>(null);
  const aRef = useRef<InstancedMesh>(null);
  const siteMat = useRef<MeshStandardMaterial>(null);
  const seg = quality === 'low' ? 8 : quality === 'medium' ? 12 : 18;

  const layout = useMemo(() => {
    const L: { p: [number, number, number]; c: string }[] = [];
    const S: [number, number, number][] = [];
    const A: [number, number, number][] = [];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      // dimer k = one subunit in the upper layer + its partner (rotated 180° head-to-tail) in the lower layer
      L.push({ p: [Math.cos(a) * 0.4, 0.2, Math.sin(a) * 0.4], c: L_COLORS[k]! });
      L.push({ p: [Math.cos(a + Math.PI / 4) * 0.4, -0.2, Math.sin(a + Math.PI / 4) * 0.4], c: L_COLORS[k]! });
      S.push([Math.cos(a + Math.PI / 4) * 0.27, 0.58, Math.sin(a + Math.PI / 4) * 0.27]);
      S.push([Math.cos(a) * 0.27, -0.58, Math.sin(a) * 0.27]);
      A.push([Math.cos(a + Math.PI / 8) * 0.66, 0.2, Math.sin(a + Math.PI / 8) * 0.66]);
      A.push([Math.cos(a + Math.PI / 8 + Math.PI / 4) * 0.66, -0.2, Math.sin(a + Math.PI / 8 + Math.PI / 4) * 0.66]);
    }
    return { L, S, A: A.slice(0, 8) };
  }, []);

  useLayoutEffect(() => {
    const o = new Object3D();
    const col = new Color();
    layout.L.forEach((l, i) => {
      o.position.set(...l.p);
      o.scale.set(1, 1.05, 1);
      o.updateMatrix();
      lRef.current?.setMatrixAt(i, o.matrix);
      lRef.current?.setColorAt(i, col.set(l.c));
    });
    layout.S.forEach((p, i) => {
      o.position.set(...p);
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      sRef.current?.setMatrixAt(i, o.matrix);
    });
    layout.A.forEach((p, i) => {
      o.position.set(...p);
      o.updateMatrix();
      aRef.current?.setMatrixAt(i, o.matrix);
    });
    for (const r of [lRef, sRef, aRef]) {
      if (r.current) r.current.instanceMatrix.needsUpdate = true;
    }
    if (lRef.current?.instanceColor) lRef.current.instanceColor.needsUpdate = true;
  }, [layout, seg]);

  useFrame((s, dt) => {
    const g = spin.current;
    if (!g) return;
    if (!RT.reduced) g.rotation.y += dt * (0.12 + 0.5 * RT.T);
    // glow when a CO₂ is being fixed (step kind 'fix') or continuously with turnover
    const st = stepAt(useCycle.getState().step);
    const pulse = st.kind === 'fix' ? 1.2 + (RT.reduced ? 0 : 0.8 * Math.sin(s.clock.elapsedTime * 8)) : 0.25 + 0.6 * RT.T;
    if (siteMat.current) siteMat.current.emissiveIntensity = MathUtils.damp(siteMat.current.emissiveIntensity, pulse, 6, dt);
  });

  return (
    <Interactive id="L10.rubisco" position={POS.rubisco} scale={1.55}>
      {/* generous invisible hit target */}
      <mesh><sphereGeometry args={[0.95, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <group ref={spin}>
        <instancedMesh ref={lRef} args={[undefined, undefined, 8]}>
          <sphereGeometry args={[0.31, seg, Math.max(6, seg - 2)]} />
          <meshStandardMaterial roughness={0.45} metalness={0.05} emissive="#0b3b3a" emissiveIntensity={0.5} />
        </instancedMesh>
        <instancedMesh ref={sRef} args={[undefined, undefined, 8]}>
          <sphereGeometry args={[0.19, seg, Math.max(6, seg - 2)]} />
          <meshStandardMaterial color="#f472b6" roughness={0.45} metalness={0.05} emissive="#5b1238" emissiveIntensity={0.5} />
        </instancedMesh>
        <instancedMesh ref={aRef} args={[undefined, undefined, 8]}>
          <sphereGeometry args={[0.07, 8, 6]} />
          <meshStandardMaterial ref={siteMat} color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.6} />
        </instancedMesh>
      </group>
    </Interactive>
  );
}
