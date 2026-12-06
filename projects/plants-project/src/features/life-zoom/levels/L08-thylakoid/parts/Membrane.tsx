'use client';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, DoubleSide, Object3D, ShaderMaterial, type InstancedMesh } from 'three';
import type { QualityTier } from '../../../core/types';
import { FOOTPRINTS, MEM_BOT, MEM_TOP } from '../layout';
import { live } from '../sim';
import { noRay } from './geo';

function mulberry(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Lipid { x: number; z: number; top: boolean; tx: number; tz: number }

/** Phospho-/galacto-lipid bilayer: ONE instanced mesh of heads + ONE of tails (2 per lipid). Holes where proteins sit. */
export function Membrane({ quality }: { quality: QualityTier }) {
  const spacing = quality === 'low' ? 0.56 : quality === 'medium' ? 0.43 : 0.35;
  const lipids = useMemo(() => {
    const r = mulberry(7);
    const out: Lipid[] = [];
    for (let x = -10; x <= 9.6; x += spacing) {
      for (let z = -3.4; z <= 1.45; z += spacing) {
        for (const top of [true, false]) {
          const px = x + (r() - 0.5) * spacing * 0.7 + (top ? 0 : spacing * 0.5);
          const pz = z + (r() - 0.5) * spacing * 0.7;
          let hole = false;
          for (const [cx, cz, rx, rz] of FOOTPRINTS) {
            const dx = (px - cx) / rx, dz = (pz - cz) / rz;
            if (dx * dx + dz * dz < 1) { hole = true; break; }
          }
          if (!hole) out.push({ x: px, z: pz, top, tx: (r() - 0.5) * 0.2, tz: (r() - 0.5) * 0.2 });
        }
      }
    }
    return out;
  }, [spacing]);

  const heads = useRef<InstancedMesh>(null);
  const tails = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const h = heads.current, t = tails.current;
    if (!h || !t) return;
    const o = new Object3D();
    const c = new Color();
    lipids.forEach((l, i) => {
      const s = l.top ? 1 : -1;
      o.rotation.set(0, 0, 0);
      o.position.set(l.x, s * (MEM_TOP - 0.11), l.z);
      o.scale.setScalar(1);
      o.updateMatrix();
      h.setMatrixAt(i, o.matrix);
      h.setColorAt(i, c.set(l.top ? '#fde2b0' : '#f6cf94').multiplyScalar(0.85 + ((i * 37) % 10) / 40));
      for (let k = 0; k < 2; k++) {
        o.position.set(l.x + (k ? 0.05 : -0.05), s * 0.3, l.z);
        o.rotation.set(l.tz, 0, l.tx + (k ? 0.05 : -0.05));
        o.scale.set(1, 0.5, 1);
        o.updateMatrix();
        t.setMatrixAt(i * 2 + k, o.matrix);
      }
    });
    h.instanceMatrix.needsUpdate = true;
    if (h.instanceColor) h.instanceColor.needsUpdate = true;
    t.instanceMatrix.needsUpdate = true;
  }, [lipids]);

  return (
    <group>
      <instancedMesh ref={heads} args={[undefined, undefined, lipids.length]} raycast={noRay} frustumCulled={false}>
        <sphereGeometry args={[0.115, 8, 6]} />
        <meshStandardMaterial roughness={0.5} emissive="#5b3a14" emissiveIntensity={0.5} />
      </instancedMesh>
      <instancedMesh ref={tails} args={[undefined, undefined, lipids.length * 2]} raycast={noRay} frustumCulled={false}>
        <cylinderGeometry args={[0.028, 0.028, 1, 5]} />
        <meshStandardMaterial color="#c99a5e" roughness={0.7} emissive="#4a2f10" emissiveIntensity={0.45} />
      </instancedMesh>
    </group>
  );
}

/** Soft tinted back-planes: acidic lumen (warm, strengthens as the gradient builds) above, alkaline stroma (cool) below. */
export function Compartments() {
  const lumen = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true, depthWrite: false, side: DoubleSide,
        uniforms: { uA: { value: 0.12 }, uC: { value: new Color('#fb923c') }, uDir: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying vec2 vUv; uniform float uA; uniform vec3 uC; uniform float uDir; void main(){ float g = uDir>0. ? 1.-vUv.y : vUv.y; gl_FragColor=vec4(uC, uA*pow(g,1.4)); }',
      }),
    [],
  );
  const stroma = useMemo(() => {
    const m = lumen.clone();
    m.uniforms = { uA: { value: 0.12 }, uC: { value: new Color('#38bdf8') }, uDir: { value: -1 } };
    return m;
  }, [lumen]);
  useFrame(() => {
    lumen.uniforms.uA!.value = 0.07 + 0.22 * live.L;
    stroma.uniforms.uA!.value = 0.1 + 0.05 * live.L;
  });
  return (
    <group>
      <mesh position={[-0.7, MEM_TOP + 2.2, -3.8]} material={lumen} raycast={noRay}>
        <planeGeometry args={[26, 4.4]} />
      </mesh>
      <mesh position={[-0.7, MEM_BOT - 2.2, -3.8]} material={stroma} raycast={noRay}>
        <planeGeometry args={[26, 4.4]} />
      </mesh>
    </group>
  );
}
