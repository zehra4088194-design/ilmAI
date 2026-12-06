'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { AdditiveBlending, CatmullRomCurve3, DoubleSide, MathUtils, Object3D, Quaternion, TubeGeometry, Vector3, type InstancedMesh, type Mesh, type ShaderMaterial } from 'three';
import { Interactive, Pin, useLZ } from '../../engine/kit';
import type { QualityTier, SceneProps, Vec3 } from '../../core/types';
import { Anchored, Defer, Field, Fit, useFitK, qpick, rng, useAnimClock, useHighlight } from '../L01-sun-earth/shared';
import { SOIL_V, soilF } from '../L02-ecosystem/landscape';
import { sunInfo, useSkyLights } from '../L02-ecosystem/sky';
import { BR_END, Flower, Fruit, HERO_LEAF_AT, HeroLeaf, ROOT_TIPS, Roots, Shoot, ShootBud, Transport, XrayCtx } from './parts';
import { SceneControls } from '../../exploration/SceneControls';

const DEPTH = 2.4;
const BUBBLE: Vec3 = [2.4, -1.3, 1.25];
const BR = 0.85;
const SOILW: Vec3 = [-2.2, -1.2, 0.5];

/* ------------------------------------------------------------------ soil block (front face at z = 0, roots poke out in front of it) */
function SoilBlock({ quality }: { quality: QualityTier }) {
  const xr = useRef(0);
  const ctx = useMemoCtx();
  const u = useMemo(() => ({ uHL: { value: 0 }, uDay: { value: 1 }, uAlpha: { value: 1 } }), []);
  const top = useRef<{ opacity: number; depthWrite: boolean } | null>(null);
  const hl = useHighlight('L03.soil-water');
  useFrame(() => {
    xr.current = ctx.current;
    u.uAlpha.value = MathUtils.lerp(1, 0.14, xr.current);
    u.uDay.value = Math.max(0.55, sunInfo(useLZ.getState().sim.hourOfDay).day);
    u.uHL.value = hl.current * 0.3;
    if (top.current) top.current.opacity = MathUtils.lerp(1, 0.25, xr.current);
  });
  const oct = qpick(quality, 3, 4, 5);
  return (
    <Interactive id="L03.soil-mineral" position={[0, -DEPTH / 2, -0.7]} scaleOnHover={false}>
    <mesh renderOrder={1}>
      <boxGeometry args={[6.4, DEPTH, 1.4]} />
      {[0, 1, 4, 5].map((i) => <shaderMaterial key={i} attach={`material-${i}`} vertexShader={SOIL_V} fragmentShader={soilF(oct, DEPTH)} uniforms={u} transparent />)}
      <meshStandardMaterial attach="material-2" color="#3d8a34" roughness={1} transparent ref={top as never} />
      <meshStandardMaterial attach="material-3" color="#1a120b" />
    </mesh>
    </Interactive>
  );
}
function useMemoCtx() { return useContextRef(); }
import { useContext } from 'react';
function useContextRef() { return useContext(XrayCtx); }

/* ------------------------------------------------------------------ magnified root hair (osmosis hint) */
const LENS_F = `precision highp float; varying vec3 vN; varying vec3 vV; uniform float uI;
void main(){ float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)),0.0,1.0), 2.4); gl_FragColor = vec4(vec3(0.37,0.92,0.83), f*uI + 0.05); }`;
const LENS_V = `varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }`;

function RootHairLens({ quality }: { quality: QualityTier }) {
  const hl = useHighlight('L03.root-hair');
  const hairs = useRef<InstancedMesh>(null);
  const lens = useRef<ShaderMaterial>(null);
  const clock = useAnimClock();
  const nHair = qpick(quality, 14, 22, 32);
  const hairData = useMemo(() => { const r = rng(15); return Array.from({ length: nHair }, () => ({ x: (r() - 0.5) * 1.3, a: r() * 6.28, l: 0.3 + r() * 0.22, ph: r() * 6 })); }, [nHair]);
  const soilBits = useMemo(() => { const r = rng(16); return Array.from({ length: 18 }, () => { const a = r() * 6.28, b = Math.acos(2 * r() - 1), d = 0.45 + r() * 0.3; return { p: [Math.sin(b) * Math.cos(a) * d, Math.cos(b) * d, Math.sin(b) * Math.sin(a) * d * 0.6] as Vec3, s: 0.05 + r() * 0.05 }; }); }, []);
  const dummy = useMemo(() => new Object3D(), []);
  const lu = useMemo(() => ({ uI: { value: 1 } }), []);
  const waterPairs = useMemo<[Vec3, Vec3][]>(() => hairData.map((h) => [[h.x * 1.1, Math.cos(h.a) * 0.78, Math.sin(h.a) * 0.78 * 0.6], [h.x, Math.cos(h.a) * (0.22 + h.l * 0.6), Math.sin(h.a) * (0.22 + h.l * 0.6)]] as [Vec3, Vec3]), [hairData]);
  const ionPairs = useMemo<[Vec3, Vec3][]>(() => hairData.map((h) => [[h.x + 0.1, Math.cos(h.a + 0.5) * 0.8, Math.sin(h.a + 0.5) * 0.5], [h.x, Math.cos(h.a) * 0.2, Math.sin(h.a) * 0.2]] as [Vec3, Vec3]), [hairData]);
  const tip = ROOT_TIPS.find((t) => t[0] > 1.0) ?? ROOT_TIPS[ROOT_TIPS.length - 1]!;
  const lead = useMemo(() => {
    const a = new Vector3(...tip), b = new Vector3(...BUBBLE), d = b.clone().sub(a).normalize();
    return new TubeGeometry(new CatmullRomCurve3([a, b.clone().sub(d.multiplyScalar(BR * 0.98))]), 6, 0.006, 4, false);
  }, [tip]);
  useFrame(() => {
    const m = hairs.current; if (!m) return;
    const t = clock.current;
    hairData.forEach((h, i) => {
      dummy.position.set(h.x, Math.cos(h.a) * (0.2 + h.l * 0.5), Math.sin(h.a) * (0.2 + h.l * 0.5));
      dummy.rotation.set(h.a - Math.PI / 2 + Math.sin(t * 1.2 + h.ph) * 0.05, 0, 0);
      dummy.rotation.x = -h.a + Math.PI / 2 * 0 + 0; // aligned below
      dummy.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, Math.cos(h.a), Math.sin(h.a)));
      dummy.scale.set(1, h.l, 1);
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    lu.uI.value = 0.8 + 0.9 * hl.current;
  });
  void lens;
  return (
    <group>
      <mesh geometry={lead}><meshBasicMaterial color="#5eead4" transparent opacity={0.5} toneMapped={false} /></mesh>
      <Anchored id="L03.root-hair" at={BUBBLE}>
        <group position={BUBBLE}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 1.7, 20]} /><meshStandardMaterial color="#e9d8b0" roughness={0.8} /></mesh>
          <instancedMesh ref={hairs} args={[undefined, undefined, nHair]} frustumCulled={false}>
            <cylinderGeometry args={[0.012, 0.006, 1, 5]} /><meshStandardMaterial color="#fff4d6" emissive="#a8955a" emissiveIntensity={0.3} />
          </instancedMesh>
          {soilBits.map((s, i) => <mesh key={i} position={s.p}><sphereGeometry args={[s.s, 8, 8]} /><meshStandardMaterial color={i % 3 ? '#6b4a2b' : '#8a6a45'} roughness={1} /></mesh>)}
          <Field pairs={waterPairs} count={qpick(quality, 18, 30, 46)} color="#60a5fa" size={0.03} speed={0.18} seed={41} spread={0.03} wobble={0.015} />
          <Field pairs={ionPairs} count={qpick(quality, 10, 16, 24)} color="#34d399" size={0.034} speed={0.12} seed={42} spread={0.03} wobble={0.01} />
          <mesh>
            <sphereGeometry args={[BR, 32, 24]} />
            <shaderMaterial vertexShader={LENS_V} fragmentShader={LENS_F} uniforms={lu} transparent depthWrite={false} blending={AdditiveBlending} />
          </mesh>
        </group>
      </Anchored>
      <Pin nodeId="L03.root-hair" position={[BUBBLE[0], BUBBLE[1] + BR + 0.3, BUBBLE[2]]} />
      <Defer><LensCaption /></Defer>
    </group>
  );
}
function LensCaption() {
  const fk = useFitK(7.8, 6.9);
  const lang = useLZ((s) => s.lang);
  return (
    <Html position={[BUBBLE[0], BUBBLE[1] - BR - 0.25, BUBBLE[2]]} center distanceFactor={10 * Math.max(0.6, fk)} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`${lang === 'ur' ? 'lz-ur' : ''} w-52 text-center rounded-lg border border-teal-300/30 bg-slate-900/70 px-2 py-1 text-[10px] text-teal-100 backdrop-blur`}>
        {lang === 'ur' ? 'بڑا کر کے: پانی (نیلا) تناضح سے، معدنی آئن (سبز) فعال نقل سے' : 'Magnified: water (blue) by osmosis, ions (green) by active transport'}
      </div>
    </Html>
  );
}

/* ------------------------------------------------------------------ soil water pool (touch target) */
function SoilWater({ quality }: { quality: QualityTier }) {
  const hl = useHighlight('L03.soil-water');
  const m = useRef<Mesh>(null);
  const clock = useAnimClock();
  const tip = ROOT_TIPS.find((t) => t[0] < -1.0) ?? ROOT_TIPS[1]!;
  const pairs = useMemo<[Vec3, Vec3][]>(() => [[SOILW, tip], [[SOILW[0] - 0.3, SOILW[1] - 0.2, SOILW[2]], [tip[0], tip[1] + 0.1, tip[2]]]], [tip]);
  useFrame(() => { if (m.current) { m.current.scale.setScalar(1 + 0.04 * Math.sin(clock.current * 1.5) + hl.current * 0.15); (m.current.material as { opacity: number }).opacity = 0.1 + 0.1 * hl.current; } });
  return (
    <group>
      <Anchored id="L03.soil-water" at={SOILW}>
        <mesh ref={m} position={SOILW}><sphereGeometry args={[0.65, 20, 16]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.1} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </Anchored>
      <Field pairs={pairs} count={qpick(quality, 10, 16, 24)} color="#60a5fa" size={0.03} speed={0.1} seed={51} spread={0.3} wobble={0.04} />
      <Pin nodeId="L03.soil-water" position={[SOILW[0], SOILW[1] + 0.85, SOILW[2]]} />
    </group>
  );
}

/* ------------------------------------------------------------------ sunlight in */
const RAY_V = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `;
const RAY_F = `precision highp float; varying vec2 vUv; uniform float uI; uniform float uT; uniform float uPh;
void main(){ float e = pow(1.0-abs(vUv.x*2.0-1.0),1.5); float a = e*smoothstep(0.0,0.2,vUv.y)*(1.0-smoothstep(0.82,1.0,vUv.y)); a*=0.7+0.3*sin(uT*1.2+uPh); gl_FragColor=vec4(1.0,0.9,0.55,a*uI);} `;
const SUN_D = new Vector3(0.6, -0.8, -0.2).normalize();
const RAY_TARGETS: Vec3[] = [[HERO_LEAF_AT[0] + 0.4, HERO_LEAF_AT[1] + 0.25, HERO_LEAF_AT[2]], [BR_END('r1')[0] + 0.3, BR_END('r1')[1] + 0.1, BR_END('r1')[2]], [BR_END('l2')[0] - 0.2, BR_END('l2')[1] + 0.1, BR_END('l2')[2]], [0.1, 2.9, 0.1]];

function SunIn({ quality }: { quality: QualityTier }) {
  const hl = useHighlight('L03.sunlight-in');
  const clock = useAnimClock();
  const q = useMemo(() => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), SUN_D), []);
  const us = useMemo(() => RAY_TARGETS.map((_, i) => ({ uI: { value: 0 }, uT: { value: 0 }, uPh: { value: i * 1.7 } })), []);
  const [light, setLight] = useState(1);
  useFrame(() => {
    const st = useLZ.getState().sim;
    const l = (st.lightPct / 100) * sunInfo(st.hourOfDay).day;
    us.forEach((u) => { u.uI.value = (0.7 + 0.4 * hl.current) * l; u.uT.value = clock.current; });
    const r = Math.round(l * 10) / 10; setLight((o) => (o === r ? o : r));
  });
  const pairs = useMemo<[Vec3, Vec3][]>(() => RAY_TARGETS.map((t) => [[t[0] - SUN_D.x * 3.2, t[1] - SUN_D.y * 3.2, t[2] - SUN_D.z * 3.2], t] as [Vec3, Vec3]), []);
  return (
    <group>
      {RAY_TARGETS.map((t, i) => (
        <mesh key={i} position={[t[0] - SUN_D.x * 2.2, t[1] - SUN_D.y * 2.2, t[2] - SUN_D.z * 2.2]} quaternion={q} renderOrder={5}>
          <planeGeometry args={[0.45, 4.4]} />
          <shaderMaterial vertexShader={RAY_V} fragmentShader={RAY_F} uniforms={us[i]} transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} />
        </mesh>
      ))}
      <Field pairs={pairs} count={qpick(quality, 18, 30, 48)} color="#fde68a" size={0.034} speed={0.1 + 0.25 * light} seed={61} spread={0.12} wobble={0.0} additive opacity={0.9} />
      <Anchored id="L03.sunlight-in" at={[-1.3, 3.2, 1.0]}>
        <mesh position={[-1.3, 3.2, 1.0]}><sphereGeometry args={[0.55, 12, 10]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Anchored>
      <Pin nodeId="L03.sunlight-in" position={[-1.3, 3.9, 1.0]} />
      <Pin nodeId="L03.transpiration-stream" position={[1.9, 3.0, 0.3]} />
      <Anchored id="L03.transpiration-stream" at={[1.9, 2.6, 0.3]}>
        <mesh position={[1.9, 2.6, 0.3]}><boxGeometry args={[1.2, 1.4, 0.8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Anchored>
    </group>
  );
}

/* ------------------------------------------------------------------ X-ray toggle (DOM, bilingual) */
function XrayButton({ on, set }: { on: boolean; set: (b: boolean) => void }) {
  const lang = useLZ((s) => s.lang);
  return (
    <Defer>
      <SceneControls>
        <button type="button" aria-pressed={on} aria-label={lang === 'ur' ? 'ایکس رے منظر' : 'X-ray view'} onClick={() => set(!on)}
          className={`${lang === 'ur' ? 'lz-ur' : ''} min-h-11 min-w-11 whitespace-nowrap rounded-full border px-4 py-2 text-sm backdrop-blur ${on ? 'border-teal-300 bg-teal-400/30 text-teal-50' : 'border-white/20 bg-slate-900/70 text-slate-100 hover:bg-slate-800'}`}>
          {on ? '◉ ' : '◎ '}{lang === 'ur' ? 'ایکس رے' : 'X-ray'}
        </button>
      </SceneControls>
    </Defer>
  );
}

export function Scene({ quality }: SceneProps) {
  const xr = useRef(0);
  const [xray, setXray] = useState(false);
  useSkyLights(0);
  useFrame((_, dt) => { xr.current = MathUtils.damp(xr.current, xray ? 1 : 0, 5, dt); });
  useEffect(() => { /* keep the toggle meaningful for reduced-motion users too */ }, []);
  return (
    <XrayCtx.Provider value={xr}>
      <Fit w={7.8} h={6.9}>
        <group position={[0, -0.55, 0]}>
          <SoilBlock quality={quality} />
          <Roots quality={quality} />
          <Shoot quality={quality} />
          <HeroLeaf />
          <Fruit quality={quality} />
          <Flower />
          <ShootBud />
          <Transport quality={quality} />
          <SunIn quality={quality} />
          <SoilWater quality={quality} />
          <RootHairLens quality={quality} />
          <XrayButton on={xray} set={setXray} />
        </group>
      </Fit>
    </XrayCtx.Provider>
  );
}
