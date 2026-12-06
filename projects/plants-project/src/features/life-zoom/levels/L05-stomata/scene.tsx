'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { AdditiveBlending, BackSide, DoubleSide, Float32BufferAttribute, Vector3, type BufferGeometry, type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial, type PointLight } from 'three';
import { Interactive, Pin, useLZ, useSimOutputs } from '../../engine/kit';
import type { SceneProps, Vec3 } from '../../core/types';
import { TILT, nodes } from './data';
import { RES, cellPoint, edge, epidermisGeometry, halfLen, makeCellGeometry, makeHoopGeometry, makePoreGeometry, rad, subsidiaryGeometry, updateCell, updateHoops, updatePore, type GP } from './guard';
import { R, Swarm, TMP, route, type Ctx } from './swarm';
import { DomOverlay, L05Overlay, useL05, type Mode } from './ui';
import { QSCALE, clamp, damp, effectiveLight, hash, lerp, putTS, rng } from './util';

const STAGE_DUR = 3.8;
const V1 = new Vector3(), V2 = new Vector3(), V3 = new Vector3();

interface Flags { photons: number; pump: number; ionIn: number; ionOut: number; waterIn: number; waterOut: number; aba: number }
interface Shared extends GP {
  K: number; light: number; night: number; temp: number; co2: number; o2: number; water: number; wl: number | null; openSim: number; warn: number; flags: Flags;
}
type SRef = RefObject<Shared>;
const useHot = (id: string) => useLZ((s) => s.hoveredNode === id || s.focusedNode === id);
const rel = (T: number) => clamp((T - 0.15) / 0.85);
/** furthest outward extent of a guard cell (z) over its length — where the subsidiary cell must start */
function outerEdge(g: GP) { let m = 0; for (let k = -4; k <= 4; k++) { const u = k / 5; m = Math.max(m, 2 * rad(u, g) + edge(u, g)); } return m; }

/* ---------- glowing tap target for concept nodes ---------- */
function Beacon({ id, position, color }: { id: string; position: Vec3; color: string }) {
  const ring = useRef<Mesh>(null);
  const focused = useLZ((s) => s.focusedNode === id);
  useFrame(({ clock }) => { ring.current?.scale.setScalar((focused ? 1.7 : 1) * (useLZ.getState().reducedMotion ? 1 : 1 + 0.2 * Math.sin(clock.elapsedTime * 2.4 + position[0] * 2))); });
  return (
    <Interactive id={id} position={position}>
      <mesh><sphereGeometry args={[0.34, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      <Billboard>
        <mesh ref={ring} renderOrder={20}><ringGeometry args={[0.1, 0.14, 28]} /><meshBasicMaterial color={color} transparent opacity={0.9} side={DoubleSide} depthTest={false} toneMapped={false} /></mesh>
        <mesh renderOrder={20}><circleGeometry args={[0.05, 14]} /><meshBasicMaterial color={color} depthTest={false} toneMapped={false} /></mesh>
      </Billboard>
    </Interactive>
  );
}
const BEACONS: Record<string, string> = {
  'L05.potassium-ions': '#a3e635', 'L05.co2-entry': '#a5a3c9', 'L05.o2-exit': '#fb7185', 'L05.water-vapour': '#bae6fd', 'L05.aba-signal': '#f43f5e', 'L05.turgor': '#38bdf8',
  'L05.h-atpase': '#fb923c', 'L05.blue-light': '#818cf8', 'L05.microfibrils': '#f5e6a8', 'L05.guard-chloroplast': '#4ade80', 'L05.photorespiration': '#f87171',
};

/* ---------- epidermis + subsidiary cells ---------- */
function Epidermis({ S }: { S: SRef }) {
  const grass = useL05((s) => s.grass);
  const hot = useHot('L05.subsidiary-cell');
  const geo = useMemo(() => epidermisGeometry(grass), [grass]);
  const sub = useMemo(() => subsidiaryGeometry(grass), [grass]);
  useEffect(() => () => { geo.dispose(); sub.dispose(); }, [geo, sub]);
  const a = useRef<Group>(null), b = useRef<Group>(null);
  useFrame(() => {
    const e = S.current, r = rel(e.T), half = grass ? 0.55 : 0.97, sz = 1 - 0.09 * r;
    const z = outerEdge(e) + half * sz + 0.03;
    [a.current, b.current].forEach((g, i) => { if (g) { g.position.set(0, 0, (i ? -1 : 1) * z); g.scale.set(1, 1, sz); } });
  });
  const mat = (
    <meshStandardMaterial vertexColors transparent opacity={0.55} roughness={0.55} depthWrite={false} emissive="#99f6e4" emissiveIntensity={hot ? 0.45 : 0.05} />
  );
  return (
    <>
      <mesh position={[0, -0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[34, 26]} /><meshBasicMaterial color="#04201c" transparent opacity={0.85} /></mesh>
      <mesh geometry={geo}><meshStandardMaterial vertexColors transparent opacity={0.55} roughness={0.6} depthWrite={false} /></mesh>
      {[a, b].map((ref, i) => (
        <group key={i} ref={ref}>
          <Interactive id="L05.subsidiary-cell"><mesh geometry={sub}>{mat}</mesh></Interactive>
        </group>
      ))}
    </>
  );
}

/* ---------- the guard-cell pair ---------- */
const N_CH = { low: 5, medium: 8, high: 11 } as const;
const N_K = 34;
const REC_U = [-0.55, 0, 0.55];
function GuardPair({ S, q }: { S: SRef; q: keyof typeof QSCALE }) {
  const res = RES[q];
  const hot = useHot('L05.guard-cell');
  const fibrils = useL05((s) => s.fibrils);
  const geo = useMemo(() => ({
    wall: [makeCellGeometry(res), makeCellGeometry(res)], vac: [makeCellGeometry(res), makeCellGeometry(res)],
    hoop: [makeHoopGeometry(), makeHoopGeometry()], pore: makePoreGeometry(res.nu),
  }), [res]);
  useEffect(() => () => { [...geo.wall, ...geo.vac, ...geo.hoop, geo.pore].forEach((geometry) => geometry.dispose()); }, [geo]);
  const chl = useRef<InstancedMesh>(null), kin = useRef<InstancedMesh>(null), rec = useRef<InstancedMesh>(null);
  const chlMat = useRef<MeshStandardMaterial>(null), recMat = useRef<MeshBasicMaterial>(null);
  const nCh = N_CH[q] * 2;
  const prm = useMemo(() => {
    const r = rng(9), p = (n: number) => Array.from({ length: n }, () => r());
    return { cu: p(nCh), cp: p(nCh), ku: p(N_K * 2), kp: p(N_K * 2), kr: p(N_K * 2) };
  }, [nCh]);
  const last = useRef({ o: -9, T: -9, g: null as boolean | null, q: '' });

  useLayoutEffect(() => { [chl, kin, rec].forEach((m) => m.current?.instanceMatrix.array.fill(0)); }, [nCh]);

  useFrame(({ clock }) => {
    const e = S.current, l = last.current;
    if (Math.abs(e.o - l.o) > 0.002 || Math.abs(e.T - l.T) > 0.002 || l.g !== e.grass || l.q !== q) {
      l.o = e.o; l.T = e.T; l.g = e.grass; l.q = q;
      const vr = 0.45 + 0.4 * rel(e.T);
      [1, -1].forEach((side, i) => {
        updateCell(geo.wall[i], res, side, e, 1, 0);
        updateCell(geo.vac[i], res, side, e, vr, 0.12);
        updateHoops(geo.hoop[i], side, e);
      });
      updatePore(geo.pore, res.nu, e);
      if (chl.current) {
        const a = chl.current.instanceMatrix.array as Float32Array, per = N_CH[q];
        for (let i = 0; i < nCh; i++) {
          const side = i < per ? 1 : -1;
          cellPoint(side, (prm.cu[i] * 2 - 1) * 0.72, prm.cp[i] * Math.PI * 2, 0.93, e, V1);
          putTS(a, i, V1.x, V1.y, V1.z, 0.11, 0.07, 0.08);
        }
        chl.current.instanceMatrix.needsUpdate = true;
      }
      if (rec.current) {
        const a = rec.current.instanceMatrix.array as Float32Array;
        [1, -1].forEach((side, i) => REC_U.forEach((u, k) => { cellPoint(side, u, 0.3, 1.05, e, V1); putTS(a, i * 3 + k, V1.x, V1.y, V1.z, 0.075); }));
        rec.current.instanceMatrix.needsUpdate = true;
      }
    }
    if (chlMat.current) chlMat.current.emissiveIntensity = 0.15 + 1.1 * e.light;
    if (recMat.current) recMat.current.color.set(e.flags.aba > 0.3 ? '#fb7185' : '#7c3aed');
    // resident K⁺ ions jiggle inside the cells (count ∝ K⁺ level)
    const m = kin.current;
    if (m) {
      const a = m.instanceMatrix.array as Float32Array, t = useLZ.getState().reducedMotion ? 0 : clock.elapsedTime;
      for (let i = 0; i < N_K * 2; i++) {
        const side = i < N_K ? 1 : -1, j = i % N_K, on = j / N_K < e.K;
        if (!on) { putTS(a, i, 0, 0, 0, 0); continue; }
        cellPoint(side, (prm.ku[i] * 2 - 1) * 0.8, prm.kp[i] * Math.PI * 2, 0.15 + 0.5 * prm.kr[i], e, V1, 0.12);
        const w = 0.05;
        putTS(a, i, V1.x + w * Math.sin(t * 3 + i), V1.y + w * Math.sin(t * 2.3 + i * 1.7), V1.z + w * Math.cos(t * 2.7 + i * 0.6), 0.055);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  });

  const wallMat = <meshStandardMaterial vertexColors transparent opacity={0.5} roughness={0.45} depthWrite={false} emissive="#86efac" emissiveIntensity={hot ? 0.5 : 0.08} />;
  return (
    <>
      <mesh geometry={geo.pore} renderOrder={1}><meshBasicMaterial color="#010c0a" side={DoubleSide} /></mesh>
      {[0, 1].map((i) => (
        <group key={i}>
          <Interactive id="L05.guard-cell"><mesh geometry={geo.wall[i]} renderOrder={3}>{wallMat}</mesh></Interactive>
          <mesh geometry={geo.vac[i]} renderOrder={2}><meshStandardMaterial color="#38bdf8" transparent opacity={0.42} roughness={0.2} emissive="#0284c7" emissiveIntensity={0.35} depthWrite={false} /></mesh>
          <lineSegments geometry={geo.hoop[i]} visible={fibrils} renderOrder={4}><lineBasicMaterial color="#f5e6a8" transparent opacity={0.6} depthWrite={false} /></lineSegments>
        </group>
      ))}
      <instancedMesh ref={chl} args={[undefined, undefined, nCh]} frustumCulled={false} renderOrder={2}>
        <sphereGeometry args={[1, 7, 5]} /><meshStandardMaterial ref={chlMat} color="#4ade80" emissive="#22c55e" emissiveIntensity={0.8} />
      </instancedMesh>
      <instancedMesh ref={kin} args={[undefined, undefined, N_K * 2]} frustumCulled={false} renderOrder={2}>
        <sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color="#a3e635" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={rec} args={[undefined, undefined, 6]} frustumCulled={false} renderOrder={4}>
        <sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial ref={recMat} color="#7c3aed" toneMapped={false} />
      </instancedMesh>
      <Interactive id="L05.stomatal-pore">
        <mesh position={[0, -0.05, 0]}><boxGeometry args={[3.2, 0.3, 0.45]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
    </>
  );
}

/* ---------- particles ---------- */
function Flows({ S, q }: { S: SRef; q: keyof typeof QSCALE }) {
  const f = QSCALE[q];
  const ions = useL05((s) => s.ions), gas = useL05((s) => s.gas);
  const e = () => S.current;
  const fl = () => S.current.flags;

  const ion = (kind: 'k' | 'an' | 'h' | 'w', dir: 'in' | 'out') => (c: Ctx, out: Vector3) => {
    const g = S.current, side = R(c, 0) < 0.5 ? 1 : -1, u = (R(c, 1) * 2 - 1) * 0.78;
    const phi = (kind === 'an' ? 0.5 : kind === 'w' ? -0.35 : kind === 'h' ? 0.2 : 0) + (R(c, 2) - 0.5) * 0.9;
    const far = kind === 'w' ? 3.6 : kind === 'h' ? 2.5 : 2.9;
    cellPoint(side, u, phi, far, g, TMP[0]); TMP[0].y += 0.3;
    cellPoint(side, u, phi, 1.0, g, TMP[1]); TMP[1].y += 0.05;
    cellPoint(side, u, phi, 0.3, g, TMP[2], 0.1);
    if (dir === 'in') route(c.p, [TMP[0], TMP[1], TMP[2]], [0.58, 0.42], out); else route(c.p, [TMP[2], TMP[1], TMP[0]], [0.42, 0.58], out);
  };
  const photon = (c: Ctx, out: Vector3) => {
    const g = S.current, side = R(c, 0) < 0.5 ? 1 : -1, u = (R(c, 1) * 2 - 1) * 0.7;
    cellPoint(side, u, Math.PI / 2, 1.0, g, TMP[1]);
    out.set(TMP[1].x + (R(c, 2) - 0.5) * 0.8 + 0.6 * (1 - c.p), lerp(4.6, TMP[1].y, c.p), TMP[1].z + (R(c, 3) - 0.5) * 0.4);
    if (c.p > 0.9) c.s = 1 + (c.p - 0.9) * 9;
    c.fo = 0;
  };
  const aba = (c: Ctx, out: Vector3) => {
    const g = S.current, side = R(c, 0) < 0.5 ? 1 : -1, k = Math.floor(R(c, 1) * 3);
    cellPoint(side, REC_U[k], 0.3, 1.05, g, TMP[1]);
    TMP[0].set(TMP[1].x + (R(c, 2) - 0.5) * 5, 3.8 + R(c, 3) * 1.2, TMP[1].z + side * (2.5 + R(c, 4) * 2.5));
    out.lerpVectors(TMP[0], TMP[1], Math.pow(c.p, 0.85));
    if (c.p > 0.88) c.s = 1.5;
    c.fo = 0.05;
  };
  const gasPath = (kind: 'co2' | 'o2' | 'h2o') => (c: Ctx, out: Vector3) => {
    const g = S.current, A = halfLen(g.grass), xp = (R(c, 3) - 0.5) * 2 * A * 0.55, ze = edge(xp / A, g) * 0.7, zp = (R(c, 4) - 0.5) * 2 * ze;
    TMP[1].set(xp, 0.3, zp); TMP[2].set(xp, -0.55, zp);
    if (kind === 'co2') {
      TMP[0].set(-3.2 + (R(c, 1) - 0.5) * 2.6, 4.8, (R(c, 2) - 0.5) * 3.6);
      TMP[3].set(xp + (R(c, 5) - 0.5) * 3.2, -3.4, (R(c, 6) - 0.5) * 3);
      route(c.p, [TMP[0], TMP[1], TMP[2], TMP[3]], [0.5, 0.12, 0.38], out);
    } else {
      const lane = kind === 'o2' ? [3.2, 4.8, 0.4] : [0.8, 4.9, -3.2];
      TMP[0].set(xp + (R(c, 5) - 0.5) * 3, -3.4, (R(c, 6) - 0.5) * 3);
      TMP[3].set(lane[0] + (R(c, 1) - 0.5) * 2.2, lane[1], lane[2] + (R(c, 2) - 0.5) * 2);
      route(c.p, [TMP[0], TMP[2], TMP[1], TMP[3]], [0.38, 0.12, 0.5], out);
    }
  };
  const trapped = (c: Ctx, out: Vector3) => {
    const w = Math.PI * 2 * c.p * 2;
    out.set((R(c, 1) - 0.5) * 3.2 + 0.18 * Math.sin(w + R(c, 4) * 6), -1.0 - R(c, 2) * 1.5 + 0.15 * Math.sin(w * 0.8 + R(c, 5) * 6), (R(c, 3) - 0.5) * 2.6 + 0.18 * Math.cos(w + R(c, 6) * 6));
  };
  return (
    <>
      <Swarm max={Math.round(40 * f)} size={0.075} color="#818cf8" additive enabled={ions} active={() => fl().photons} speed={() => 0.3} place={photon} fadeIn={0.04} fadeOut={0} />
      <Swarm max={Math.round(30 * f)} size={0.06} color="#fb923c" enabled={ions} active={() => fl().pump} speed={() => 0.4} place={ion('h', 'out')} />
      <Swarm max={Math.round(40 * f)} size={0.065} color="#a3e635" enabled={ions} active={() => fl().ionIn} speed={() => 0.4} place={ion('k', 'in')} />
      <Swarm max={Math.round(26 * f)} size={0.06} color="#2dd4bf" enabled={ions} active={() => fl().ionIn} speed={() => 0.4} place={ion('an', 'in')} />
      <Swarm max={Math.round(40 * f)} size={0.065} color="#a3e635" enabled={ions} active={() => fl().ionOut} speed={() => 0.4} place={ion('k', 'out')} />
      <Swarm max={Math.round(26 * f)} size={0.06} color="#2dd4bf" enabled={ions} active={() => fl().ionOut} speed={() => 0.4} place={ion('an', 'out')} />
      <Swarm max={Math.round(46 * f)} size={0.05} color="#38bdf8" enabled={ions} active={() => fl().waterIn} speed={() => 0.45} place={ion('w', 'in')} />
      <Swarm max={Math.round(46 * f)} size={0.05} color="#38bdf8" enabled={ions} active={() => fl().waterOut} speed={() => 0.45} place={ion('w', 'out')} />
      <Swarm max={Math.round(14 * f)} size={0.15} shape="octa" color="#f43f5e" enabled={ions} active={() => fl().aba} speed={() => 0.22} place={aba} fadeIn={0.05} fadeOut={0.05} />

      <Swarm max={Math.round(80 * f)} size={0.07} color="#a5a3c9" enabled={gas} active={() => e().o * clamp(e().co2 / 900, 0.15, 1)} speed={() => 0.2} place={gasPath('co2')} />
      <Swarm max={Math.round(50 * f)} size={0.07} color="#fb7185" enabled={gas} active={() => e().o * e().o2} speed={() => 0.2} place={gasPath('o2')} />
      <Swarm max={Math.round(60 * f)} size={0.06} color="#bae6fd" opacity={0.85} enabled={gas} active={() => e().o * (0.25 + 0.75 * clamp((e().temp - 5) / 40))} speed={() => 0.2} place={gasPath('h2o')} />
      <Swarm max={Math.round(34 * f)} size={0.07} color="#fb7185" enabled={gas} active={() => e().warn} speed={() => 0.35} place={trapped} fadeIn={0.02} fadeOut={0.02} />
    </>
  );
}

/* ---------- sky: night dome + stars ---------- */
function Night({ S }: { S: SRef }) {
  const dome = useRef<MeshBasicMaterial>(null), stars = useRef<MeshBasicMaterial>(null);
  const pts = useMemo(() => {
    const r = rng(4), a = new Float32Array(160 * 3);
    for (let i = 0; i < 160; i++) { const th = r() * 6.283, ph = Math.acos(2 * r() - 1), rr = 24; a[i * 3] = rr * Math.sin(ph) * Math.cos(th); a[i * 3 + 1] = Math.abs(rr * Math.cos(ph)) * 0.8 + 4; a[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th) - 6; }
    return a;
  }, []);
  useFrame(() => { const n = S.current.night; if (dome.current) dome.current.opacity = 0.78 * n; if (stars.current) stars.current.opacity = n; });
  return (
    <>
      <mesh renderOrder={-10}><sphereGeometry args={[30, 16, 12]} /><meshBasicMaterial ref={dome} color="#020617" side={BackSide} transparent opacity={0} depthWrite={false} /></mesh>
      <points renderOrder={-9}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[pts, 3]} /></bufferGeometry>
        <pointsMaterial ref={stars} color="#e0e7ff" size={0.12} transparent opacity={0} depthWrite={false} sizeAttenuation />
      </points>
    </>
  );
}

function WarnRing({ S }: { S: SRef }) {
  const m = useRef<MeshBasicMaterial>(null);
  useFrame(({ clock }) => { if (m.current) m.current.opacity = S.current.warn * (useLZ.getState().reducedMotion ? 0.7 : 0.35 + 0.35 * Math.sin(clock.elapsedTime * 5)); });
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} scale={[1.9, 1.2, 1]}><ringGeometry args={[0.95, 1, 48]} /><meshBasicMaterial ref={m} color="#f43f5e" transparent opacity={0} toneMapped={false} depthWrite={false} /></mesh>;
}
function Cavity({ S }: { S: SRef }) {
  const m = useRef<MeshBasicMaterial>(null);
  useFrame(() => { if (m.current) m.current.opacity = 0.04 + 0.07 * S.current.o; });
  return <mesh position={[0, -1.9, 0]} scale={[2.6, 1.5, 1.7]} renderOrder={0}><sphereGeometry args={[1, 20, 14]} /><meshBasicMaterial ref={m} color="#a5f3fc" transparent opacity={0.08} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>;
}

/* ---------- the scene ---------- */
export function StomataScene({ quality }: SceneProps) {
  const sim = useLZ((s) => s.sim);
  const out = useSimOutputs();
  const labels = useL05((s) => s.labels);
  const S = useRef<Shared>({
    o: out.stomatalOpenness, T: 0.15 + 0.85 * out.stomatalOpenness, grass: false, K: out.stomatalOpenness, light: 1, night: 0, temp: 25, co2: 420, o2: 0.5, water: 0.8, wl: null, openSim: out.stomatalOpenness, warn: 0,
    flags: { photons: 0, pump: 0, ionIn: 0, ionOut: 0, waterIn: 0, waterOut: 0, aba: 0 },
  });
  const tgt = useRef({ out, sim });
  tgt.current = { out, sim };
  const lightRef = useRef<PointLight>(null);
  const tick = useRef({ t: 0, stageT: 0, stage: -1, mode: 'live' as Mode });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), s = S.current, ui = useL05.getState(), { out: o, sim: sm } = tgt.current, k = tick.current;
    s.grass = ui.grass;
    const day = effectiveLight(100, sm.autoDayNight, sm.hourOfDay);
    s.light = effectiveLight(sm.lightPct, sm.autoDayNight, sm.hourOfDay);
    s.night = sm.autoDayNight ? 1 - day : 0;
    s.temp = sm.tempC; s.co2 = sm.co2Ppm; s.o2 = o.o2Evolution; s.water = clamp(sm.waterPct / 100); s.wl = sm.wavelengthNm; s.openSim = o.stomatalOpenness;

    // story timing
    if (ui.mode !== 'live' && ui.playing) {
      k.stageT += dt;
      if (k.stageT > STAGE_DUR) { k.stageT = 0; if (ui.stage < 5) ui.patch({ stage: ui.stage + 1 }); else ui.patch({ playing: false }); }
    }
    if (ui.stage !== k.stage || ui.mode !== k.mode) {
      if (ui.mode !== 'live' && ui.stage === 0 && (k.mode !== ui.mode || k.stage > 0)) { s.T = ui.mode === 'open' ? 0.15 : 1; s.K = ui.mode === 'open' ? 0.1 : 1; }
      k.stage = ui.stage; k.mode = ui.mode; k.stageT = 0;
    }

    const f = s.flags, st = ui.stage;
    let tT: number, tK: number;
    if (ui.mode === 'open') {
      tT = st < 3 ? 0.15 : st === 3 ? 0.4 : 1; tK = st < 2 ? 0.1 : st === 2 ? 0.6 : 1;
      f.photons = st < 3 ? 1 : 0.4; f.pump = st >= 1 ? (st >= 4 ? 0.5 : 1) : 0; f.ionIn = st >= 2 ? (st === 5 ? 0.4 : 1) : 0; f.waterIn = st >= 3 ? (st === 5 ? 0.3 : 1) : 0;
      f.ionOut = 0; f.waterOut = 0; f.aba = 0;
    } else if (ui.mode === 'close') {
      tT = st < 3 ? 1 : st === 3 ? 0.6 : 0.15; tK = st < 2 ? 1 : st === 2 ? 0.6 : 0.1;
      f.aba = st < 4 ? 1 : 0.3; f.ionOut = st >= 2 ? (st === 5 ? 0.4 : 1) : 0; f.waterOut = st >= 3 ? (st === 5 ? 0.3 : 1) : 0;
      f.photons = 0; f.pump = 0; f.ionIn = 0; f.waterIn = 0;
    } else {
      tT = 0.15 + 0.85 * s.openSim; tK = s.openSim;
      const d = tT - s.T, up = clamp(d * 5), down = clamp(-d * 5), maint = s.openSim > 0.25 ? 0.18 * s.light : 0;
      const blue = s.wl === null || s.wl <= 500 ? 1 : 0.25;
      const drought = clamp((50 - sm.waterPct) / 35);
      f.photons = s.light * blue; f.pump = Math.max(up, maint); f.ionIn = Math.max(up, maint * 0.8); f.waterIn = up;
      f.ionOut = down; f.waterOut = down; f.aba = Math.max(drought, down > 0.2 && sm.waterPct < 60 ? 0.6 : 0);
    }
    s.T = damp(s.T, tT, 1.8, dt); s.K = damp(s.K, tK, 1.5, dt); s.o = clamp((s.T - 0.15) / 0.85);
    s.warn = ui.mode === 'live' && s.o < 0.3 && s.temp >= 32 && s.light > 0.2 ? clamp((s.temp - 30) / 10) * s.light * (1 - s.o / 0.3) : 0;
    if (lightRef.current) lightRef.current.intensity = 6 + 30 * s.light;
    k.t += dt;
    if (k.t > 0.1) {
      k.t = 0;
      const l = ui.live;
      if (Math.abs(l.T - s.T) > 0.006 || Math.abs(l.o - s.o) > 0.006 || Math.abs(l.K - s.K) > 0.006) useL05.setState({ live: { T: s.T, o: s.o, K: s.K } });
    }
  });

  const q = quality;
  return (
    <group position={[0, -0.2, 0]} scale={1.15}>
      <pointLight ref={lightRef} position={[0, 7, 4]} color="#fff3c4" distance={0} decay={1.4} />
      <Night S={S} />
      <group rotation={[TILT, 0, 0]}>
        <Epidermis S={S} />
        <Cavity S={S} />
        <GuardPair S={S} q={q} />
        <WarnRing S={S} />
        <Flows S={S} q={q} />
      </group>
      {nodes.filter((n) => BEACONS[n.id]).map((n) => <Beacon key={n.id} id={n.id} position={n.position} color={BEACONS[n.id]} />)}
      {nodes.map((n) => <Pin key={n.id} nodeId={n.id} position={[n.position[0], n.position[1] + 0.55, n.position[2] + 0.3]} alwaysVisible={labels} forceVisible={labels} />)}
      <DomOverlay><L05Overlay /></DomOverlay>
    </group>
  );
}
