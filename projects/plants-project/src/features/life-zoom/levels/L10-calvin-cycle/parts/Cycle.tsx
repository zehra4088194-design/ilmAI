'use client';
import { useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, type Group, type MeshStandardMaterial } from 'three';
import { Interactive, Pin, useLZ } from '../../../engine/kit';
import { T } from '../../../core/i18n';
import type { Vec3 } from '../../../core/types';
import { useCycle } from '../cycleStore';
import { PHASE_COLOR, POS, RING, grid } from '../layout';
import { RT } from '../rt';
import { PHASE_LABEL, stepAt, type Phase, type StepKind } from '../stoich';
import type { MolId } from '../molecules';
import { MoleculePool } from './MoleculePool';
import { PoolTag, Tag } from './Tag';

const rel = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const DEG = Math.PI / 180;

/** hover label (kit Pin → DOM text, so Urdu shapes correctly) */
function NodePin({ id, at, dy = 0.85 }: { id: string; at: Vec3; dy?: number }) {
  const plant = useLZ((s) => s.sim.plantType);
  if (plant !== 'c3') return null;
  return <Pin nodeId={id} position={[at[0], at[1] + dy, at[2]]} />;
}

/* ---------- ring track: three coloured phase arcs + direction arrows ---------- */
const PHASES: { phase: Phase & ('fixation' | 'reduction' | 'regeneration'); a0: number }[] = [
  { phase: 'fixation', a0: 30 },
  { phase: 'reduction', a0: 150 },
  { phase: 'regeneration', a0: 270 },
];

function PhaseArc({ phase, a0 }: { phase: 'fixation' | 'reduction' | 'regeneration'; a0: number }) {
  const mat = useRef<MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    const cur = stepAt(useCycle.getState().step).phase;
    const target = cur === phase ? 1.4 : 0.25;
    if (mat.current) mat.current.emissiveIntensity = MathUtils.damp(mat.current.emissiveIntensity, target, 5, dt);
  });
  const quality = useLZ((s) => s.quality);
  const col = PHASE_COLOR[phase];
  return (
    <group position={[RING.cx, RING.cy, -0.15]} rotation={[0, 0, a0 * DEG]}>
      <mesh>
        <torusGeometry args={[RING.R, 0.045, 8, quality === 'low' ? 24 : 48, (120 * DEG) - 0.04]} />
        <meshStandardMaterial ref={mat} color={col} emissive={col} emissiveIntensity={0.3} roughness={0.5} />
      </mesh>
      {[30, 90].map((a) => (
        <mesh key={a} position={[Math.cos(a * DEG) * RING.R, Math.sin(a * DEG) * RING.R, 0]} rotation={[0, 0, (a) * DEG]}>
          <coneGeometry args={[0.13, 0.32, 10]} />
          <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

export function RingTrack() {
  return (
    <group>
      {PHASES.map((p) => <PhaseArc key={p.phase} {...p} />)}
    </group>
  );
}

/** Centre of the ring: phase list with the active phase highlighted (text + dot, never colour alone). */
export function CenterLabel() {
  const phase = useCycle((s) => stepAt(s.step).phase);
  const type = useLZ((s) => s.sim.plantType);
  if (type !== 'c3') return null;
  const rows: ('fixation' | 'reduction' | 'regeneration')[] = ['fixation', 'reduction', 'regeneration'];
  return (
    <Html position={[RING.cx, RING.cy, 0]} center distanceFactor={10} zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
      <div className="w-44 rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2 text-center text-[11px] text-slate-200 backdrop-blur">
        <div className="mb-1 font-semibold text-teal-200"><T v={{ en: 'Calvin–Benson cycle', ur: 'کیلون–بینسن سائیکل' }} /></div>
        <div dir="ltr" className="mb-1 font-mono text-[10px] text-amber-200">3 CO₂ → 1 G3P</div>
        <ul className="space-y-0.5 text-start">
          {rows.map((r, i) => (
            <li key={r} className={`flex items-center gap-1.5 rounded px-1 ${phase === r ? 'bg-white/15 font-semibold text-white' : 'text-slate-400'}`}>
              <span aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ background: PHASE_COLOR[r] }} />
              <span>{i + 1}.</span><T v={PHASE_LABEL[r]} />
            </li>
          ))}
        </ul>
      </div>
    </Html>
  );
}

/* ---------- molecule pools ---------- */
interface StationProps {
  id: string;
  origin: Vec3;
  pool: 'rubp' | 'c6' | 'pga' | 'bpg' | 'g3p';
  offsets: Vec3[];
  kindFor: (k: number, ctx: { kind: StepKind; count: number }) => MolId;
  source: Vec3;
  sink: Vec3;
  name: string;
  carbons: number;
  tag: Vec3;
}

function Station({ id, origin, pool, offsets, kindFor, source, sink, name, carbons, tag }: StationProps) {
  const count = useCycle((s) => stepAt(s.step).pools[pool]);
  const kind = useCycle((s) => stepAt(s.step).kind);
  const kf = useMemo(() => (k: number) => kindFor(k, { kind, count }), [kindFor, kind, count]);
  return (
    <>
      <Interactive id={id} position={origin}>
        <mesh><sphereGeometry args={[0.8, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <MoleculePool kindFor={kf} count={count} offsets={offsets} source={rel(source, origin)} sink={rel(sink, origin)} />
      </Interactive>
      <PoolTag position={add(origin, tag)} name={name} carbons={carbons} pool={pool} />
      <NodePin id={id} at={origin} dy={0.2} />
    </>
  );
}

const O_RUBP = grid(3, 1, 0, 0.58);
const O_C6 = grid(1, 1, 0, 0);
const O_PGA = grid(2, 1, 0, 0.6);
const O_BPG = grid(2, 1, 0, 0.62);
const O_G3P = grid(6, 3, 0.95, 0.6);

const k_rubp = () => 'rubp' as MolId;
const k_c6 = () => 'c6' as MolId;
const k_pga = (k: number) => (k === 0 ? 'pgaX' : 'pga') as MolId;
const k_bpg = (k: number) => (k === 0 ? 'bpgX' : 'bpg') as MolId;
const k_g3p = (k: number, c: { kind: StepKind; count: number }) => (c.kind === 'reduce' && k === c.count - 2 ? 'g3pX' : 'g3p') as MolId;

export function Pools() {
  return (
    <group>
      <Station id="L10.rubp" origin={POS.rubp} pool="rubp" offsets={O_RUBP} kindFor={k_rubp} source={POS.regen} sink={POS.c6} name="RuBP" carbons={5} tag={[0.9, 1.15, 0]} />
      <Station id="L10.co2-fixation" origin={POS.c6} pool="c6" offsets={O_C6} kindFor={k_c6} source={POS.rubp} sink={[POS.c6[0], POS.c6[1] - 0.5, 0]} name="6C" carbons={6} tag={[1.55, 0.05, 0]} />
      <Station id="L10.pga-3" origin={POS.pga} pool="pga" offsets={O_PGA} kindFor={k_pga} source={POS.c6} sink={POS.bpg} name="3-PGA" carbons={3} tag={[-0.2, 0.95, 0]} />
      <Station id="L10.bpg-13" origin={POS.bpg} pool="bpg" offsets={O_BPG} kindFor={k_bpg} source={POS.pga} sink={POS.g3p} name="1,3-BPG" carbons={3} tag={[-0.2, -0.95, 0]} />
      <Station id="L10.g3p" origin={POS.g3p} pool="g3p" offsets={O_G3P} kindFor={k_g3p} source={POS.bpg} sink={POS.regen} name="G3P" carbons={3} tag={[0, -0.85, 0]} />
    </group>
  );
}

/* ---------- ATP / NADPH use markers (on the reduction arc) and the regeneration "shuffle" ---------- */
function useGlow(kinds: StepKind[]) {
  const m = useRef<MeshStandardMaterial>(null);
  const g = useRef<Group>(null);
  useFrame((s, dt) => {
    const st = stepAt(useCycle.getState().step);
    const on = kinds.includes(st.kind);
    const base = 0.35 + 0.4 * RT.L;
    const tgt = on ? 1.6 + (RT.reduced ? 0 : 0.7 * Math.sin(s.clock.elapsedTime * 7)) : base;
    if (m.current) m.current.emissiveIntensity = MathUtils.damp(m.current.emissiveIntensity, tgt, 8, dt);
    if (g.current) g.current.scale.setScalar(MathUtils.damp(g.current.scale.x, on ? 1.25 : 1, 6, dt));
  });
  return { m, g };
}

export function AtpMarker() {
  const { m, g } = useGlow(['phos']);
  const phosCol = useMemo(() => new Color('#fbbf24'), []);
  return (
    <>
      <Interactive id="L10.atp-use" position={POS.atpUse}>
        <group ref={g}>
          <mesh><sphereGeometry args={[0.22, 14, 10]} /><meshStandardMaterial ref={m} color={phosCol} emissive={phosCol} emissiveIntensity={0.4} /></mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0.34 + i * 0.2, 0, 0]}><sphereGeometry args={[0.09, 8, 6]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.6} /></mesh>
          ))}
        </group>
        <mesh><sphereGeometry args={[0.7, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Tag position={add(POS.atpUse, [-1.0, -0.5, 0])} only="c3" tone="amber">ATP → ADP + Pᵢ</Tag>
      <NodePin id="L10.atp-use" at={POS.atpUse} dy={0.4} />
    </>
  );
}

export function NadphMarker() {
  const { m, g } = useGlow(['reduce']);
  return (
    <>
      <Interactive id="L10.nadph-use" position={POS.nadphUse}>
        <group ref={g}>
          <mesh><octahedronGeometry args={[0.28, 0]} /><meshStandardMaterial ref={m} color="#e879f9" emissive="#e879f9" emissiveIntensity={0.4} /></mesh>
        </group>
        <mesh><sphereGeometry args={[0.7, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Tag position={add(POS.nadphUse, [0.3, -0.55, 0])} only="c3" tone="pink">NADPH → NADP⁺</Tag>
      <NodePin id="L10.nadph-use" at={POS.nadphUse} dy={0.45} />
    </>
  );
}

/** Regeneration: 5 grey 3C spheres orbit in, 3 larger sky-blue 5C spheres orbit out. */
export function RegenBlob() {
  const small = useRef<Group>(null);
  const big = useRef<Group>(null);
  const m = useRef<MeshStandardMaterial>(null);
  useFrame((s, dt) => {
    const on = stepAt(useCycle.getState().step).kind === 'regen';
    const w = RT.reduced ? 0 : 0.5 + 1.5 * RT.T + (on ? 2 : 0);
    if (small.current) small.current.rotation.z += dt * w;
    if (big.current) big.current.rotation.z -= dt * w * 0.7;
    if (m.current) m.current.emissiveIntensity = MathUtils.damp(m.current.emissiveIntensity, on ? 1.6 : 0.35, 6, dt);
  });
  return (
    <>
      <Interactive id="L10.rubp-regeneration" position={POS.regen}>
        <group ref={small}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 5) * 0.5, Math.sin((i * 2 * Math.PI) / 5) * 0.5, 0]}>
              <sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#cbd5e1" emissive="#94a3b8" emissiveIntensity={0.3} />
            </mesh>
          ))}
        </group>
        <group ref={big}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 3 + 0.5) * 0.25, Math.sin((i * 2 * Math.PI) / 3 + 0.5) * 0.25, 0]}>
              <sphereGeometry args={[0.15, 10, 8]} /><meshStandardMaterial ref={i === 0 ? m : undefined} color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4} />
            </mesh>
          ))}
        </group>
        <mesh><sphereGeometry args={[0.75, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Tag position={add(POS.regen, [0.95, 0, 0])} only="c3" tone="teal">5 × 3C → 3 × 5C</Tag>
      <NodePin id="L10.rubp-regeneration" at={POS.regen} dy={0.75} />
    </>
  );
}

