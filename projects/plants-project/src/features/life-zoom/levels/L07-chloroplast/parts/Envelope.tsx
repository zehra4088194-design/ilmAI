'use client';
import { useEffect, useMemo } from 'react';
import { CatmullRomCurve3, DoubleSide, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { Interactive } from '../../../engine/kit';
import type { QualityTier } from '../../../core/types';
import { segs, useStromaTexture } from './shared';

const CAP = (52 * Math.PI) / 180;
const OUTER: [number, number, number] = [3, 1.6, 1.6];
const MID: [number, number, number] = [2.9, 1.525, 1.525];
const INNER: [number, number, number] = [2.8, 1.45, 1.45];

function ring(sc: [number, number, number], r: number) {
  const pts: Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const p = (i / 64) * Math.PI * 2;
    pts.push(new Vector3(Math.sin(CAP) * Math.cos(p) * sc[0], Math.sin(CAP) * Math.sin(p) * sc[1], Math.cos(CAP) * sc[2]));
  }
  return new TubeGeometry(new CatmullRomCurve3(pts, true), 120, r, 8, true);
}

/** Double envelope cut open at the front, with the cut edge showing outer membrane | intermembrane space | inner membrane. */
export function Envelope({ quality }: { quality: QualityTier }) {
  const n = segs(quality);
  const shell = useMemo(() => {
    const g = new SphereGeometry(1, n, n, 0, Math.PI * 2, CAP, Math.PI - CAP);
    g.rotateX(Math.PI / 2);
    return g;
  }, [n]);
  const rings = useMemo(() => ({ o: ring(OUTER, 0.04), m: ring(MID, 0.07), i: ring(INNER, 0.04) }), []);
  const tex = useStromaTexture();
  useEffect(() => () => { shell.dispose(); }, [shell]);
  useEffect(() => () => { rings.o.dispose(); rings.m.dispose(); rings.i.dispose(); tex.dispose(); }, [rings, tex]);
  return (
    <group>
      <Interactive id="L07.outer-membrane">
        <mesh geometry={shell} scale={OUTER}>
          <meshStandardMaterial color="#86efac" emissive="#15803d" emissiveIntensity={0.25} transparent opacity={0.2} side={DoubleSide} depthWrite={false} roughness={0.3} />
        </mesh>
        <mesh geometry={rings.o}>
          <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.9} />
        </mesh>
      </Interactive>
      <Interactive id="L07.intermembrane-space">
        <mesh geometry={rings.m}>
          <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={0.7} transparent opacity={0.8} />
        </mesh>
      </Interactive>
      <Interactive id="L07.inner-membrane">
        <mesh geometry={shell} scale={INNER}>
          <meshStandardMaterial color="#22c55e" emissive="#166534" emissiveIntensity={0.3} transparent opacity={0.22} side={DoubleSide} depthWrite={false} roughness={0.3} />
        </mesh>
        <mesh geometry={rings.i}>
          <meshStandardMaterial color="#16a34a" emissive="#22c55e" emissiveIntensity={0.9} />
        </mesh>
      </Interactive>
      {/* stroma backdrop: soft speckled fill behind everything; clickable "empty" stroma */}
      <Interactive id="L07.stroma" position={[0, 0, -1.0]}>
        <mesh scale={[4.1, 2.25, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </Interactive>
    </group>
  );
}
