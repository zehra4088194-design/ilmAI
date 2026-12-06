'use client';
import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Quaternion, Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { FlowParticles, Interactive, useLZ, useSimOutputs } from '../../../engine/kit';
import { T } from '../../../core/i18n';
import type { Bi, QualityTier, Vec3 } from '../../../core/types';
import { Overlay } from './Overlay';
import { Anchored, pick, type Ref1 } from './shared';

/* colour code (docs/ARCHITECTURE): light gold, water blue, CO₂ grey-violet, O₂ pink-red */
const C_CO2 = '#a1a1c9';
const C_O2 = '#fb7185';
const C_LIGHT = '#fde047';
const C_WATER = '#38bdf8';

const P_CO2_IN: Vec3[] = [[-4.6, -0.1, 0.8], [-3.4, -0.2, 0.8], [-2.95, -0.3, 0.75]];
const P_O2_OUT: Vec3[] = [[-2.85, -0.6, 0.75], [-3.4, -0.85, 0.8], [-4.6, -1.0, 0.8]];
const P_O2_IN: Vec3[] = [[1.3, 3.4, 0.5], [1.4, 2.4, 0.5], [1.5, 1.65, 0.5]];
const P_CO2_OUT: Vec3[] = [[1.75, 1.65, 0.5], [1.9, 2.4, 0.5], [2.0, 3.4, 0.5]];
const P_PHOTON: Vec3[] = [[-2.7, 4.3, 1.0], [-2.7, 2.7, 0.9], [-2.68, 1.2, 0.8], [-2.66, 0.2, 0.75]];
const P_WATER_IN: Vec3[] = [[-0.6, -3.3, 0.9], [-0.6, -2.4, 0.9], [-0.6, -1.6, 0.9]];
const P_WATER_OUT: Vec3[] = [[-0.6, -1.6, 0.9], [-0.6, -2.4, 0.9], [-0.6, -3.3, 0.9]];

function Arrow({ from, to, color, level }: { from: Vec3; to: Vec3; color: string; level: MutableRefObject<number> }) {
  const g = useRef<Group>(null);
  const mat = useRef<MeshBasicMaterial>(null);
  const { quat, len } = useMemo(() => {
    const d = new Vector3(...to).sub(new Vector3(...from));
    const l = d.length();
    return { quat: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), len: l };
  }, [from, to]);
  useFrame(() => {
    const l = level.current;
    if (mat.current) mat.current.opacity = 0.12 + 0.88 * l;
    const w = 0.55 + 0.45 * l;
    g.current?.scale.set(w, 1, w);
  });
  return (
    <group ref={g} position={from} quaternion={quat}>
      <mesh position={[0, len * 0.35, 0]}>
        <cylinderGeometry args={[0.03, 0.03, len * 0.7, 8]} />
        <meshBasicMaterial ref={mat} color={color} transparent toneMapped={false} />
      </mesh>
      <mesh position={[0, len * 0.85, 0]}>
        <coneGeometry args={[0.1, len * 0.3, 10]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} toneMapped={false} />
      </mesh>
    </group>
  );
}

const CHIP = 'pointer-events-none whitespace-nowrap rounded-full border border-white/25 bg-slate-900/80 px-2.5 py-1 text-xs text-slate-100 backdrop-blur';
const L_CO2_IN: Bi = { en: 'CO₂ in (photosynthesis)', ur: 'CO₂ اندر (ضیائی تالیف)' };
const L_O2_OUT: Bi = { en: 'O₂ out (photosynthesis)', ur: 'O₂ باہر (ضیائی تالیف)' };
const L_O2_IN: Bi = { en: 'O₂ in (respiration)', ur: 'O₂ اندر (تنفس)' };
const L_CO2_OUT: Bi = { en: 'CO₂ out (respiration)', ur: 'CO₂ باہر (تنفس)' };

const A_CO2_IN = { from: [-4.5, -0.1, 0.8] as Vec3, to: [-3.65, -0.25, 0.8] as Vec3 };
const A_O2_OUT = { from: [-3.65, -1.0, 0.8] as Vec3, to: [-4.5, -1.1, 0.8] as Vec3 };
const A_O2_IN = { from: [1.25, 3.3, 0.5] as Vec3, to: [1.4, 2.55, 0.5] as Vec3 };
const A_CO2_OUT = { from: [1.8, 2.55, 0.5] as Vec3, to: [1.95, 3.3, 0.5] as Vec3 };

/** Day/night gas balance: chloroplast arrows follow light-reaction activity, mitochondrial arrows run all the time. */
export function GasExchange({ q, plasmo }: { q: QualityTier; plasmo: boolean }) {
  const sim = useSimOutputs();
  const chl = useRef(0);
  const mito = useRef(0);
  chl.current = sim.lightReactionActivity;
  mito.current = sim.isNight ? 1 : 0.6;
  const day = sim.lightReactionActivity;
  const cnt = pick(q, 6, 10, 16);
  const run = !plasmo;
  return (
    <group>
      <Arrow {...A_CO2_IN} color={C_CO2} level={chl} />
      <Arrow {...A_O2_OUT} color={C_O2} level={chl} />
      <Arrow {...A_O2_IN} color={C_O2} level={mito} />
      <Arrow {...A_CO2_OUT} color={C_CO2} level={mito} />
      {run && day > 0.04 && (
        <>
          <FlowParticles points={P_CO2_IN} count={cnt} speed={0.04 + 0.14 * day} size={0.05} color={C_CO2} />
          <FlowParticles points={P_O2_OUT} count={cnt} speed={0.04 + 0.14 * sim.o2Evolution} size={0.05} color={C_O2} />
          <FlowParticles points={P_PHOTON} count={pick(q, 8, 14, 22)} speed={0.1 + 0.25 * day} size={0.04} color={C_LIGHT} />
        </>
      )}
      {run && (
        <>
          <FlowParticles points={P_O2_IN} count={Math.ceil(cnt * 0.7)} speed={0.06} size={0.05} color={C_O2} />
          <FlowParticles points={P_CO2_OUT} count={Math.ceil(cnt * 0.7)} speed={sim.isNight ? 0.09 : 0.06} size={0.05} color={C_CO2} />
        </>
      )}
      {([[-4.6, -0.1, 0.8, L_CO2_IN], [-4.6, -1.15, 0.8, L_O2_OUT], [1.0, 3.55, 0.5, L_O2_IN], [2.3, 3.55, 0.5, L_CO2_OUT]] as Array<[number, number, number, Bi]>).map(([x, y, z, b], i) => (
        <Overlay key={i} position={[x, y, z]}>
          <div className={CHIP}><T v={b} /></div>
        </Overlay>
      ))}
    </group>
  );
}

/* ---------------- turgor arrows ---------------- */
const TURGOR: Array<[number, number, number, number]> = [
  [-2.95, 1.0, 1.0, Math.PI / 2], [-2.95, 0.45, 1.0, Math.PI / 2], [-2.95, -1.2, 1.0, Math.PI / 2],
  [-0.7, 1.88, 1.0, 0], [0.2, 1.88, 1.0, 0], [1.1, 1.88, 1.0, 0],
  [-0.2, -1.88, 1.0, Math.PI],
  [2.45, 0.9, 1.0, -Math.PI / 2], [2.45, 0.0, 1.0, -Math.PI / 2], [2.45, -0.9, 1.0, -Math.PI / 2],
];
const TC: Vec3 = [-0.2, 0.2, 1.0];

export function TurgorArrows({ s }: { s: Ref1 }) {
  const g = useRef<Group>(null);
  const mats = useRef<(MeshBasicMaterial | null)[]>([]);
  const reduced = useLZ((st) => st.reducedMotion);
  const dirs = useMemo(() => TURGOR.map((t) => new Vector3(-Math.sin(t[3]), Math.cos(t[3]), 0)), []);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    const op = Math.max(0, (s.current - 0.74) / 0.26);
    mats.current.forEach((mat) => { if (mat) mat.opacity = op * 0.95; });
    grp.visible = op > 0.03;
    const t = reduced ? 0 : clock.elapsedTime;
    grp.children.forEach((c, i) => {
      const tp = TURGOR[i]!;
      const w = 0.06 * Math.sin(t * 3 + i) * op;
      c.position.set(tp[0] - TC[0] + dirs[i]!.x * w, tp[1] - TC[1] + dirs[i]!.y * w, tp[2] - TC[2]);
    });
  });
  return (
    <Anchored p={TC} s={s}>
      <Interactive id="L06.turgor-pressure">
        <group ref={g}>
          {TURGOR.map((tp, i) => (
            <mesh key={i} rotation={[0, 0, tp[3]]}>
              <coneGeometry args={[0.1, 0.28, 10]} />
              <meshBasicMaterial ref={(mat) => { mats.current[i] = mat; }} color="#e0f2fe" transparent opacity={0.95} toneMapped={false} />
            </mesh>
          ))}
        </group>
      </Interactive>
    </Anchored>
  );
}

/* ---------------- osmosis water flow ---------------- */
export function WaterFlow({ plasmo, moving, q }: { plasmo: boolean; moving: boolean; q: QualityTier }) {
  const strong = pick(q, 8, 12, 16);
  return (
    <group>
      {moving ? (
        <>
          <FlowParticles points={plasmo ? P_WATER_OUT : P_WATER_IN} count={strong} speed={0.16} size={0.05} color={C_WATER} />
          <FlowParticles points={plasmo ? P_WATER_IN : P_WATER_OUT} count={2} speed={0.05} size={0.04} color={C_WATER} />
        </>
      ) : (
        <>
          <FlowParticles points={P_WATER_IN} count={4} speed={0.04} size={0.04} color={C_WATER} />
          <FlowParticles points={P_WATER_OUT} count={4} speed={0.04} size={0.04} color={C_WATER} />
        </>
      )}
    </group>
  );
}
