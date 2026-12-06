'use client';
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CapsuleGeometry, Color, Object3D, type Group, type InstancedMesh } from 'three';
import { Interactive, Pin, useLZ } from '../../engine/kit';
import type { SceneProps, Vec3 } from '../../core/types';
import { Fx } from './fx';
import { POS } from './layout';
import { Compartments, Membrane } from './parts/Membrane';
import { AtpSynthase, B6f, Fnr, Lhcii, Oec, Psi, Psii } from './parts/Complexes';
import { CameraRig, Electrons, FxLayer, MobileCarriers, ProtonCloud, SimDriver } from './parts/Flow';
import { Hit, noRay } from './parts/geo';
import { Overlay } from './parts/Overlay';
import { resetLive, useL08 } from './sim';
import { useFxPool } from '../useFxPool';

/** Transmembrane α-helices (decorative), one static instanced mesh. */
function Helices() {
  const ref = useRef<InstancedMesh>(null);
  const geo = useMemo(() => new CapsuleGeometry(0.06, 1.25, 3, 6), []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    let s = 5;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const o = new Object3D();
    const c = new Color();
    let i = 0;
    const put = (cx: number, cz: number, rx: number, rz: number, n: number, col: string) => {
      for (let k = 0; k < n; k++, i++) {
        const a = r() * 6.283, rr = Math.sqrt(r());
        o.position.set(cx + Math.cos(a) * rr * rx, 0, cz + Math.sin(a) * rr * rz);
        o.rotation.set((r() - 0.5) * 0.15, 0, (r() - 0.5) * 0.15);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, c.set(col));
      }
    };
    for (const x of [-6.15, -4.45]) put(x, 0, 0.6, 0.7, 8, '#047857');
    put(POS.psi[0], 0, 1.0, 0.75, 12, '#15803d');
    for (const x of [-0.6, 0.4]) put(x, 0, 0.32, 0.45, 5, '#6d28d9');
    m.count = i;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, 8 * 2 + 12 + 10]} raycast={noRay} frustumCulled={false}>
      <meshStandardMaterial roughness={0.5} />
    </instancedMesh>
  );
}

/** floating glyphs for the two concept nodes (Z-scheme, cyclic flow) */
function Glyphs() {
  const cyc = useRef<Group>(null);
  useFrame((_, dt) => { if (cyc.current && !useLZ.getState().reducedMotion) cyc.current.rotation.z += dt * 0.8; });
  return (
    <>
      <Interactive id="L08.z-scheme" position={[5.4, 3.5, 0.2]}>
        <group scale={0.9}>
          <mesh position={[0, 0.5, 0]}><boxGeometry args={[1, 0.08, 0.08]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, 0, 0]} rotation={[0, 0, 0.78]}><boxGeometry args={[1.45, 0.08, 0.08]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, -0.5, 0]}><boxGeometry args={[1, 0.08, 0.08]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.7} /></mesh>
        </group>
        <Hit r={0.8} />
      </Interactive>
      <Interactive id="L08.cyclic-flow" position={[7.0, 2.6, 0.2]}>
        <group ref={cyc}>
          <mesh><torusGeometry args={[0.42, 0.045, 8, 28, 5.2]} /><meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={0.8} /></mesh>
          <mesh position={[0.42, 0, 0]} rotation={[0, 0, 0]}><coneGeometry args={[0.12, 0.26, 8]} /><meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={0.8} /></mesh>
        </group>
        <Hit r={0.7} />
      </Interactive>
    </>
  );
}

/** invisible click zones for compartments / membrane lipids / the gradient */
function Zones() {
  return (
    <>
      <Interactive id="L08.lumen" position={[-0.7, 2.7, -3.7]}><Hit size={[24, 4, 0.3]} /></Interactive>
      <Interactive id="L08.stroma-side" position={[-0.7, -2.7, -3.7]}><Hit size={[24, 4, 0.3]} /></Interactive>
      <Interactive id="L08.thylakoid-membrane" position={[-0.7, 0, -3.1]}>
        <Hit size={[20, 1.3, 0.4]} />
        <Hit size={[1.3, 1.3, 1.0]} pos={[-1.65, 0, 2.8]} />
      </Interactive>
      <Interactive id="L08.proton-gradient" position={[-1.4, 3.1, 0.2]}>
        <Hit r={1.0} />
      </Interactive>
    </>
  );
}

export function Scene({ quality }: SceneProps) {
  const fx = useFxPool((n) => new Fx(n), quality === 'low' ? 64 : quality === 'medium' ? 110 : 170);
  const lang = useLZ((s) => s.lang);
  useEffect(() => {
    resetLive(useL08.getState().mode);
    return () => { useL08.setState({ follow: false }); useLZ.getState().hoverNode(null); };
  }, []);
  void lang;
  return (
    <group>
      <SimDriver fx={fx} />
      <CameraRig />
      <Compartments />
      <Membrane quality={quality} />
      <Helices />
      <Lhcii position={POS.lhcii1} q={quality} seed={1} />
      <Lhcii position={POS.lhcii2} q={quality} seed={4} />
      <Lhcii position={POS.lhcii3} q={quality} seed={7} />
      <Psii q={quality} />
      <Oec />
      <B6f q={quality} />
      <Psi q={quality} />
      <Fnr q={quality} />
      <AtpSynthase q={quality} />
      <MobileCarriers />
      <Zones />
      <Glyphs />
      <Electrons />
      <FxLayer fx={fx} />
      <ProtonCloud quality={quality} />
      <Pin nodeId="L08.lumen" position={[-8.2, 3.4, 0]} alwaysVisible />
      <Pin nodeId="L08.stroma-side" position={[-8.2, -3.4, 0]} alwaysVisible />
      {([
        ['L08.psii', [-5.3, 1.9, 0.5]], ['L08.cytochrome-b6f', [-0.1, 1.9, 0.5]], ['L08.psi', [3.3, 1.6, 0.5]],
        ['L08.atp-synthase', [7.9, -3.5, 0.5]], ['L08.lhcii', [-8.3, 1.3, 0.2]], ['L08.plastoquinone', [-2.3, 1.0, 0.8]],
        ['L08.plastocyanin', [1.2, 2.7, 0.5]], ['L08.ferredoxin', [4.5, -2.6, 0.5]], ['L08.fnr-nadp-reductase', [5.95, -2.9, 0.5]],
        ['L08.oec-water-splitting', [-4.45, 2.3, 0.6]], ['L08.c-ring', [7.9, 0.9, 0.3]], ['L08.z-scheme', [5.4, 4.3, 0.2]],
        ['L08.cyclic-flow', [7.0, 3.3, 0.2]], ['L08.proton-gradient', [-1.4, 4.2, 0.2]], ['L08.thylakoid-membrane', [-2.4, 0.5, 1.4]],
      ] as [string, Vec3][]).map(([id, p]) => <Pin key={id} nodeId={id} position={p} />)}
      <Overlay />
    </group>
  );
}
