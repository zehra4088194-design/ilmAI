'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { Interactive, Pin, useLZ, useSimOutputs } from '../../../engine/kit';
import { T } from '../../../core/i18n';
import type { Vec3 } from '../../../core/types';
import { toWorld } from '../layout';
import { MODE, RT, clamp01 } from '../rt';
import { CellShell, Grow } from './C4Extra';
import { Molecule } from './Molecule';
import { Stream } from './Streams';
import { Tag } from './Tag';

const VAC: Vec3 = [-3.9, -0.6, 0];
const STOMA: Vec3 = [-3.9, 4.3, 0];
const PEPC: Vec3 = [-4.6, 2.9, 0];
const ME = toWorld('cam', [-3.4, 5.0, 0.2]);
const CO2_IN: Vec3[] = [[STOMA[0], 5.7, 0], [STOMA[0], 4.2, 0], [PEPC[0] + 0.1, PEPC[1] + 0.45, 0]];
const TO_VAC: Vec3[] = [[PEPC[0], PEPC[1] - 0.45, 0], [-4.4, 2.2, 0], [-4.1, 1.0, 0]];
const FROM_VAC: Vec3[] = [[-2.0, 0.9, 0], [0.4, 1.9, 0], [2.0, 2.7, 0], [ME[0] - 0.3, ME[1], ME[2]]];

/** deterministic malate positions inside the vacuole */
const SPOTS: Vec3[] = Array.from({ length: 12 }, (_, i) => {
  const a = i * 2.399;
  const r = 0.5 + ((i * 37) % 10) / 10 * 1.5;
  return [VAC[0] + Math.cos(a) * r * 1.2, VAC[1] + Math.sin(a) * r * 0.95, 0.1 + (i % 3) * 0.12];
});

/** CAM plant: night = stomata open, CO₂ → malate stored in the vacuole; day = stomata shut, malate → CO₂ → Calvin cycle. */
export function CamExtra() {
  const plant = useLZ((s) => s.sim.plantType);
  const out = useSimOutputs();
  const fill = useRef(0);
  const gap = useRef(0.1);
  const items = useRef<(Group | null)[]>([]);
  const left = useRef<Mesh>(null);
  const right = useRef<Mesh>(null);
  const vacMat = useRef<MeshStandardMaterial>(null);
  const night = out.isNight;
  const nightRef = useRef(night);
  nightRef.current = night;
  const acid = useMemo(() => ({ day: [0.06, 0.45, 0.55], night: [0.7, 0.35, 0.05] }), []);

  useFrame((_, dt) => {
    const lam = RT.reduced ? 60 : 0.9;
    fill.current = MathUtils.damp(fill.current, nightRef.current ? 1 : 0, lam, dt);
    gap.current = MathUtils.damp(gap.current, 0.07 + 0.45 * RT.S, RT.reduced ? 60 : 3, dt);
    const n = Math.round(fill.current * SPOTS.length);
    items.current.forEach((g, i) => {
      if (!g) return;
      const s = MathUtils.damp(g.scale.x, i < n ? 1 : 0, 6, dt);
      g.scale.setScalar(s);
      g.visible = s > 0.02;
    });
    if (left.current) left.current.position.x = -(0.14 + gap.current * 0.5);
    if (right.current) right.current.position.x = 0.14 + gap.current * 0.5;
    if (vacMat.current) {
      const f = fill.current;
      const c = acid.day.map((d, k) => d + (acid.night[k]! - d) * f);
      vacMat.current.color.setRGB(c[0]!, c[1]!, c[2]!);
      vacMat.current.emissive.setRGB(c[0]! * 0.4, c[1]! * 0.4, c[2]! * 0.4);
    }
  });
  const nightRate = () => (nightRef.current ? RT.S : 0.02);
  const dayRate = () => (nightRef.current ? 0 : clamp01(RT.T * 1.8));
  return (
    <Grow weight={() => MODE.cam}>
      <CellShell pos={[0.6, 0, 0]} a={8.9} b={4.9} color="#38bdf8" />

      {/* vacuole: colour shifts toward acidic amber as malic acid accumulates at night */}
      <Interactive id="L10.cam-vacuole" position={VAC}>
        <mesh scale={[3.0, 2.5, 1.2]}><sphereGeometry args={[1, 26, 18]} /><meshStandardMaterial ref={vacMat} color="#0e7490" transparent opacity={0.4} depthWrite={false} roughness={0.3} /></mesh>
        {SPOTS.map((p, i) => (
          <group key={i} ref={(g) => { items.current[i] = g; }} position={[p[0] - VAC[0], p[1] - VAC[1], p[2]]} scale={0}><Molecule kind="malate" scale={0.45} /></group>
        ))}
      </Interactive>
      {plant === 'cam' && <Pin nodeId="L10.cam-vacuole" position={[VAC[0], VAC[1] - 2.0, 0]} />}
      <Tag position={[VAC[0], VAC[1] - 2.75, 0]} only="cam" tone="amber"><T v={{ en: 'Vacuole: malic acid store (4C)', ur: 'ویکیول: میلک ایسڈ کا ذخیرہ (4C)' }} /></Tag>

      {/* stoma: opens at night (gap follows simulation stomatalOpenness) */}
      <Interactive id="L10.cam-stoma" position={STOMA}>
        <mesh ref={left} position={[-0.3, 0, 0]}><capsuleGeometry args={[0.17, 0.6, 4, 10]} /><meshStandardMaterial color="#4ade80" emissive="#16a34a" emissiveIntensity={0.5} /></mesh>
        <mesh ref={right} position={[0.3, 0, 0]}><capsuleGeometry args={[0.17, 0.6, 4, 10]} /><meshStandardMaterial color="#4ade80" emissive="#16a34a" emissiveIntensity={0.5} /></mesh>
        <mesh><sphereGeometry args={[0.8, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      {plant === 'cam' && <Pin nodeId="L10.cam-stoma" position={[STOMA[0] + 1.6, STOMA[1] + 0.2, 0]} />}
      <Tag position={[STOMA[0] + 0.1, STOMA[1] + 1.0, 0]} only="cam"><T v={{ en: night ? 'Stomata OPEN (night)' : 'Stomata CLOSED (day)', ur: night ? 'روزنے کھلے (رات)' : 'روزنے بند (دن)' }} /></Tag>

      <group position={PEPC}>
        <mesh><icosahedronGeometry args={[0.38, 1]} /><meshStandardMaterial color="#84cc16" emissive="#65a30d" emissiveIntensity={0.5} /></mesh>
      </group>
      <Tag position={[PEPC[0] - 1.35, PEPC[1], 0]} only="cam" tone="amber">PEP carboxylase</Tag>
      <group position={ME}><mesh><icosahedronGeometry args={[0.28, 1]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} /></mesh></group>
      <Tag position={[ME[0] - 0.1, ME[1] + 0.55, 0]} only="cam" tone="amber"><T v={{ en: 'malate → CO₂ (day)', ur: 'میلیٹ ← CO₂ (دن)' }} /></Tag>
      <Tag position={[0.6, -4.45, 0]} only="cam" tone="teal">
        <T v={night ? { en: '🌙 Night: CO₂ in → malic acid stored', ur: '🌙 رات: CO₂ اندر ← میلک ایسڈ ذخیرہ' } : { en: '☀︎ Day: malic acid → CO₂ → Calvin cycle (stomata shut)', ur: '☀︎ دن: میلک ایسڈ ← CO₂ ← کیلون سائیکل (روزنے بند)' }} />
      </Tag>

      <Stream points={CO2_IN} count={8} size={0.085} color="#a78bfa" rate={nightRate} />
      <Stream points={TO_VAC} count={6} size={0.07} color="#fde68a" rate={nightRate} />
      <Stream points={FROM_VAC} count={9} size={0.07} color="#fde68a" rate={dayRate} speed={0.12} />
    </Grow>
  );
}
