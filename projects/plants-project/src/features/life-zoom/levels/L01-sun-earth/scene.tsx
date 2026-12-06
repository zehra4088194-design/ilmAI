'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Html } from '@react-three/drei';
import {
  AdditiveBlending, BackSide, Color, DoubleSide, Euler, MathUtils, Object3D, Quaternion, Vector3,
  type Group, type InstancedMesh, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial, type ShaderMaterial,
} from 'three';
import { Interactive, Pin, useLZ, useSimOutputs } from '../../engine/kit';
import type { SceneProps, Vec3 } from '../../core/types';
import { Defer, Fit, glslNoise, useFitK, mmss, mmssUr, qpick, rng, useAnimClock, useHighlight } from './shared';

/* ------------------------------------------------------------------ layout (world units, NOT to scale) */
export const SUN_POS: Vec3 = [-3.3, -0.1, 2.4];
export const EARTH_POS: Vec3 = [3.1, -0.1, -1.0];
const R_S = 1.05;
const R_E = 1.7;
const TILT = 0.4101; // axial tilt 23.5° (rad) about z — Sun overhead at the Tropic of Cancer (June solstice view)
const SUN_V = new Vector3(...SUN_POS);
const EARTH_V = new Vector3(...EARTH_POS);
const AXIS = EARTH_V.clone().sub(SUN_V); // sun → earth
const DIST = AXIS.length();
const AXIS_N = AXIS.clone().normalize();
const SUN_DIR = AXIS_N.clone().negate(); // earth → sun
const TILT_Q = new Quaternion().setFromEuler(new Euler(0, 0, TILT));
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
/** hotspot direction in Earth's local frame: at hour 12 it sits under the Sun */
export const HOT_LOCAL = SUN_DIR.clone().applyQuaternion(TILT_Q.clone().invert()).normalize();
const CAP = 0.24;

/** world direction of the green patch at a given local solar hour */
export function hotWorld(hour: number, out = new Vector3()) {
  const a = ((hour - 12) / 24) * Math.PI * 2;
  return out.copy(HOT_LOCAL).applyAxisAngle(Y, a).applyQuaternion(TILT_Q);
}

/* ------------------------------------------------------------------ shaders */
const VERT_BASIC = /* glsl */ `
varying vec3 vObj; varying vec3 vWN; varying vec3 vWorld; varying vec3 vN; varying vec3 vV;
void main(){
  vObj = position;
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position,1.0);
  vWorld = wp.xyz;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const sunFrag = (oct: number) => /* glsl */ `
precision highp float;
varying vec3 vObj; varying vec3 vN; varying vec3 vV;
uniform float uTime; uniform float uInt; uniform float uHL;
${glslNoise(oct)}
void main(){
  float t = uTime*0.07;
  vec3 p = normalize(vObj);
  float n1 = fbm(p*2.4 + vec3(0.0,t,t*0.6));
  float n2 = fbm(p*7.0 - vec3(t*1.6,0.0,t*0.9));
  float gran = smoothstep(0.28,0.85,n1*0.65+n2*0.55);
  float mu = clamp(dot(normalize(vN), normalize(vV)),0.0,1.0);
  float limb = pow(mu,0.5);
  vec3 cool = vec3(0.96,0.42,0.06), mid = vec3(1.0,0.74,0.22), hot = vec3(1.0,0.97,0.80);
  vec3 c = mix(cool, mid, limb);
  c = mix(c, hot, clamp(gran*0.7*limb + 0.28*limb, 0.0, 1.0));
  c *= 0.82 + 0.4*gran;
  c += vec3(0.25,0.15,0.0)*uHL;
  gl_FragColor = vec4(c*uInt, 1.0);
}`;

const GLOW_FRAG = /* glsl */ `
precision highp float;
varying vec3 vN; varying vec3 vV;
uniform vec3 uCol; uniform float uI; uniform float uPow;
void main(){
  float d = dot(normalize(vN), normalize(vV));
  float f = pow(clamp(-d,0.0,1.0), uPow);
  gl_FragColor = vec4(uCol, f*uI);
}`;

const HALO_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime; uniform float uI; uniform float uCore;
void main(){
  vec2 q = vUv*2.0-1.0;
  float r = length(q);
  if(r>1.0) discard;
  float a = atan(q.y,q.x);
  float falloff = pow(1.0-r, 2.6);
  float rays = 0.55+0.45*pow(abs(sin(a*5.0 + uTime*0.12)),3.0) * (0.6+0.4*sin(a*11.0 - uTime*0.2));
  float core = smoothstep(uCore,0.0,r);
  float v = falloff*(0.35+0.65*rays) + core*0.5;
  gl_FragColor = vec4(vec3(1.0,0.78,0.35), v*uI);
}`;
const HALO_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

const earthFrag = (oct: number) => /* glsl */ `
precision highp float;
varying vec3 vObj; varying vec3 vWN; varying vec3 vWorld;
uniform vec3 uSunDir; uniform float uSunI; uniform float uTw; uniform float uTime;
${glslNoise(oct)}
void main(){
  vec3 n = normalize(vWN);
  vec3 o = normalize(vObj);
  float ndl = dot(n,uSunDir);
  vec3 p = o*2.1;
  float h = fbm(p+3.7);
  float land = smoothstep(0.50,0.535,h);
  float lat = abs(o.y);
  float veg = fbm(p*2.6+11.0);
  vec3 ocean = mix(vec3(0.015,0.08,0.24), vec3(0.04,0.30,0.55), smoothstep(0.36,0.5,h));
  vec3 landC = mix(vec3(0.60,0.52,0.30), vec3(0.10,0.42,0.15), smoothstep(0.32,0.62,veg));
  landC = mix(landC, vec3(0.78,0.70,0.48), smoothstep(0.55,0.4,veg)*(1.0-lat)*0.5);
  vec3 alb = mix(ocean, landC, land);
  float ice = smoothstep(0.80,0.88,lat + (h-0.5)*0.12);
  alb = mix(alb, vec3(0.93,0.97,1.0), ice);
  float day = smoothstep(-0.10,0.20,ndl);
  float lam = max(ndl,0.0);
  vec3 col = alb*(0.035 + 1.1*lam*uSunI);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 H = normalize(uSunDir+V);
  float spec = pow(max(dot(n,H),0.0),70.0)*(1.0-land)*(1.0-ice)*day;
  col += vec3(1.0,0.93,0.78)*spec*0.55*uSunI;
  float tw = exp(-pow(ndl/uTw,2.0));
  col += vec3(0.95,0.38,0.10)*tw*0.16*(1.0-ice);
  float lights = step(0.80,vnoise(p*13.0))*land*(1.0-day)*(1.0-ice);
  col += vec3(1.0,0.78,0.38)*lights*0.45;
  col += alb*vec3(0.02,0.035,0.09)*(1.0-day);
  gl_FragColor = vec4(col,1.0);
}`;

const cloudFrag = (oct: number) => /* glsl */ `
precision highp float;
varying vec3 vObj; varying vec3 vWN;
uniform vec3 uSunDir; uniform float uSunI;
${glslNoise(oct)}
void main(){
  float ndl = dot(normalize(vWN),uSunDir);
  float c = fbm(normalize(vObj)*2.8 + 5.0);
  float a = smoothstep(0.52,0.74,c);
  float lit = smoothstep(-0.12,0.35,ndl);
  vec3 col = vec3(1.0)*(0.05 + 0.95*lit*uSunI);
  gl_FragColor = vec4(col, a*0.85);
}`;

const ATMO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vN; varying vec3 vV; varying vec3 vWN;
uniform vec3 uCol; uniform vec3 uSunDir; uniform float uI; uniform float uPow; uniform float uBack;
void main(){
  float d = dot(normalize(vN), normalize(vV));
  float f = uBack>0.5 ? pow(clamp(-d,0.0,1.0),uPow) : pow(clamp(1.0-d,0.0,1.0),uPow);
  float s = dot(normalize(vWN),uSunDir);
  float lit = smoothstep(-0.38,0.55,s);
  vec3 col = mix(uCol, vec3(1.0,0.50,0.20), exp(-pow(s/0.22,2.0))*0.7);
  gl_FragColor = vec4(col, f*lit*uI);
}`;

/* ------------------------------------------------------------------ small pieces */
function Stars({ quality }: { quality: SceneProps['quality'] }) {
  const ref = useRef<Group>(null);
  const positions = useMemo(() => {
    const n = qpick(quality, 450, 800, 1400);
    const r = rng(7);
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, rr = 30 + r() * 12, s = Math.sqrt(1 - u * u);
      a[i * 3] = rr * s * Math.cos(th); a[i * 3 + 1] = rr * u; a[i * 3 + 2] = rr * s * Math.sin(th);
    }
    return a;
  }, [quality]);
  const clock = useAnimClock();
  useFrame(() => { if (ref.current) ref.current.rotation.y = clock.current * 0.004; });
  return (
    <group ref={ref}>
      <points frustumCulled={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <pointsMaterial color="#cfe0ff" size={0.09} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
      </points>
    </group>
  );
}

function AtmoShell({ radius, color, intensity, power, back, segs, sunDir }: { radius: number; color: string; intensity: number; power: number; back: boolean; segs: number; sunDir: Vector3 }) {
  const uniforms = useMemo(() => ({
    uCol: { value: new Color(color) }, uSunDir: { value: sunDir }, uI: { value: intensity }, uPow: { value: power }, uBack: { value: back ? 1 : 0 },
  }), [color, sunDir, intensity, power, back]);
  return (
    <mesh renderOrder={5} userData={{ lzIgnorePick: true }} raycast={() => undefined}>
      <sphereGeometry args={[radius, segs, segs]} />
      <shaderMaterial vertexShader={VERT_BASIC} fragmentShader={ATMO_FRAG} uniforms={uniforms}
        transparent depthWrite={false} blending={AdditiveBlending} side={back ? BackSide : undefined} />
    </mesh>
  );
}

/** invisible annulus that always faces the camera: lets the thin limb layers be clicked without blocking the planet */
function LimbRing({ inner, outer }: { inner: number; outer: number }) {
  return (
    <Billboard>
      <mesh>
        <ringGeometry args={[inner, outer, 40]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} />
      </mesh>
    </Billboard>
  );
}

/* ------------------------------------------------------------------ Sun */
function Sun({ quality }: { quality: SceneProps['quality'] }) {
  const sim = useLZ((s) => s.sim);
  const light = sim.lightPct / 100;
  const hl = useHighlight('L01.sun');
  const clock = useAnimClock();
  const segs = qpick(quality, 32, 48, 64);
  const body = useRef<ShaderMaterial>(null);
  const halo = useRef<ShaderMaterial>(null);
  const bodyU = useMemo(() => ({ uTime: { value: 0 }, uInt: { value: 1 }, uHL: { value: 0 } }), []);
  const haloU = useMemo(() => ({ uTime: { value: 0 }, uI: { value: 1 }, uCore: { value: 0.3 } }), []);
  const g1 = useMemo(() => ({ uCol: { value: new Color('#ff9a2a') }, uI: { value: 0.9 }, uPow: { value: 2.2 } }), []);
  const g2 = useMemo(() => ({ uCol: { value: new Color('#ffc766') }, uI: { value: 0.5 }, uPow: { value: 2.0 } }), []);
  const g3 = useMemo(() => ({ uCol: { value: new Color('#ffdf9a') }, uI: { value: 0.22 }, uPow: { value: 1.6 } }), []);
  const pulse = useRef(0);
  useFrame((_, dt) => {
    pulse.current += dt;
    const k = 0.62 + 0.38 * light;
    const breathe = 1 + 0.025 * Math.sin(clock.current * 1.3);
    bodyU.uTime.value = clock.current; bodyU.uInt.value = (0.78 + 0.3 * light) * breathe; bodyU.uHL.value = hl.current;
    haloU.uTime.value = clock.current; haloU.uI.value = (0.35 + 0.5 * k) * (1 + hl.current * 0.5);
    g1.uI.value = 0.9 * k; g2.uI.value = 0.5 * k; g3.uI.value = 0.22 * k;
  });
  void body; void halo;
  return (
    <group position={SUN_POS}>
      <Interactive id="L01.sun">
        <mesh>
          <sphereGeometry args={[R_S, segs, segs]} />
          <shaderMaterial ref={body} vertexShader={VERT_BASIC} fragmentShader={sunFrag(qpick(quality, 3, 4, 5))} uniforms={bodyU} />
        </mesh>
      </Interactive>
      {/* layered additive glow shells */}
      {([[1.16, g1], [1.5, g2], [2.15, g3]] as const).map(([k, u], i) => (
        <mesh key={i} renderOrder={4} userData={{ lzIgnorePick: true }} raycast={() => undefined}>
          <sphereGeometry args={[R_S * k, 32, 32]} />
          <shaderMaterial vertexShader={VERT_BASIC} fragmentShader={GLOW_FRAG} uniforms={u} transparent depthWrite={false} blending={AdditiveBlending} side={BackSide} />
        </mesh>
      ))}
      <Billboard>
        <mesh renderOrder={3} userData={{ lzIgnorePick: true }} raycast={() => undefined}>
          <planeGeometry args={[R_S * 7.5, R_S * 7.5]} />
          <shaderMaterial ref={halo} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} uniforms={haloU} transparent depthWrite={false} blending={AdditiveBlending} />
        </mesh>
      </Billboard>
      <Pin nodeId="L01.sun" position={[0, R_S + 0.9, 0]} />
    </group>
  );
}

/* ------------------------------------------------------------------ beams of photons / UV */
interface BeamProps {
  count: number; size: number; speed: number; colorA: string; colorB: string; endRadius: number;
  spreadStart: number; spreadEnd: number; seed: number; stretch?: number; wobble?: number; intensity: number;
}
function Beam({ count, size, speed, colorA, colorB, endRadius, spreadStart, spreadEnd, seed, stretch = 2.4, wobble = 0, intensity }: BeamProps) {
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const q = useMemo(() => new Quaternion().setFromUnitVectors(Z, AXIS_N), []);
  const e1 = useMemo(() => new Vector3().crossVectors(AXIS_N, Y).normalize(), []);
  const e2 = useMemo(() => new Vector3().crossVectors(AXIS_N, e1).normalize(), [e1]);
  const parts = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => ({
      ang: r() * Math.PI * 2, rho: Math.sqrt(r()), ph: r(), sp: 0.85 + r() * 0.3, w: r() * Math.PI * 2, s: 0.7 + r() * 0.6,
    }));
  }, [count, seed]);
  const clock = useAnimClock();
  const tmp = useMemo(() => new Vector3(), []);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    const ca = new Color(colorA), cb = new Color(colorB), c = new Color();
    parts.forEach((p, i) => { c.copy(ca).lerp(cb, (p.s - 0.7) / 0.6); m.setColorAt(i, c); });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [parts, colorA, colorB]);
  useFrame(() => {
    const m = mesh.current; if (!m) return;
    const vis = Math.max(1, Math.floor(count * intensity));
    m.count = vis;
    for (let i = 0; i < vis; i++) {
      const p = parts[i]; if (!p) continue;
      const u = (p.ph + clock.current * speed * p.sp) % 1;
      const rs = spreadStart * p.rho, re = spreadEnd * p.rho;
      const s0 = Math.sqrt(Math.max(0.01, R_S * R_S - rs * rs)) + 0.05;
      const e = DIST - Math.sqrt(Math.max(0.01, endRadius * endRadius - re * re));
      const ease = u * u * (3 - 2 * u);
      const rr = rs + (re - rs) * ease;
      const ax = s0 + (e - s0) * u;
      tmp.copy(SUN_V).addScaledVector(AXIS_N, ax).addScaledVector(e1, Math.cos(p.ang) * rr).addScaledVector(e2, Math.sin(p.ang) * rr);
      if (wobble) { const w = Math.sin(u * 40 + p.w) * wobble; tmp.addScaledVector(e1, w * Math.cos(p.ang)).addScaledVector(e2, w * Math.sin(p.ang)); }
      dummy.position.copy(tmp);
      dummy.quaternion.copy(q);
      const fade = Math.min(1, u / 0.05) * (1 - MathUtils.smoothstep(u, 0.93, 1));
      const sc = size * p.s * fade;
      dummy.scale.set(sc, sc, sc * stretch);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={6}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#ffffff" toneMapped={false} transparent opacity={0.95} blending={AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  );
}

function PhotonStream({ quality }: { quality: SceneProps['quality'] }) {
  const sim = useLZ((s) => s.sim);
  const lang = useLZ((s) => s.lang);
  const light = sim.lightPct / 100;
  const fk = useFitK(11.2, 5.4);
  const n = qpick(quality, 70, 110, 170);
  const hl = useHighlight('L01.photon-stream');
  const packet = useRef<Mesh>(null);
  const packetGlow = useRef<Mesh>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const clock = useAnimClock();
  const lastShown = useRef(-1);
  const lastLang = useRef('en');
  const mid = useMemo(() => SUN_V.clone().addScaledVector(AXIS_N, DIST / 2), []);
  const q = useMemo(() => new Quaternion().setFromUnitVectors(Y, AXIS_N), []);
  useFrame(() => {
    // visual loop: 8 s travel, 1.6 s hold at arrival
    const reduced = useLZ.getState().reducedMotion;
    const T = 8, H = 1.6;
    const c = reduced ? 0.55 * T : clock.current % (T + H);
    const prog = Math.min(1, c / T);
    const ease = prog; // constant speed (light does not accelerate)
    const ax = R_S * 1.05 + (DIST - R_S * 1.05 - R_E * 1.06) * ease;
    if (packet.current) {
      packet.current.position.copy(SUN_V).addScaledVector(AXIS_N, ax);
      const s = 0.1 + 0.015 * Math.sin(clock.current * 9);
      packet.current.scale.setScalar(s * (1 + hl.current * 0.5));
    }
    if (packetGlow.current) { packetGlow.current.position.copy(packet.current?.position ?? mid); packetGlow.current.scale.setScalar(0.2 + hl.current * 0.12); }
    const sec = Math.floor(prog * 500);
    const lg = useLZ.getState().lang;
    if (sec !== lastShown.current || lg !== lastLang.current) {
      lastLang.current = lg;
      lastShown.current = sec;
      if (timeRef.current) timeRef.current.textContent = useLZ.getState().lang === 'ur' ? mmssUr(sec) : mmss(sec);
      if (barRef.current) barRef.current.style.width = `${(prog * 100).toFixed(1)}%`;
    }
  });
  const hitLen = DIST * 0.55;
  return (
    <group>
      <Beam count={n} size={0.02} speed={0.16} colorA="#fff6d8" colorB="#ffc24d" endRadius={R_E * 1.04} spreadStart={R_S * 0.7} spreadEnd={R_E * 0.98} seed={11} wobble={0.018} stretch={3.4} intensity={0.25 + 0.75 * light} />
      {/* the travelling "pulse" whose clock is shown in the readout */}
      <mesh ref={packet} renderOrder={7}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshBasicMaterial color="#fffbe8" toneMapped={false} />
      </mesh>
      <mesh ref={packetGlow} renderOrder={6}>
        <sphereGeometry args={[1, 14, 14]} />
        <meshBasicMaterial color="#ffd36b" transparent opacity={0.28} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <Interactive id="L01.photon-stream" position={[mid.x, mid.y, mid.z]}>
        <mesh quaternion={q}>
          <cylinderGeometry args={[0.32, 0.32, hitLen, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </Interactive>
      <Pin nodeId="L01.photon-stream" position={[mid.x, mid.y + 0.7, mid.z]} />
      {/* live readout (DOM so Urdu shapes correctly) */}
      <Defer><Html position={[mid.x + 0.1, mid.y + 2.1, mid.z]} center distanceFactor={10 * Math.max(0.55, fk)} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}
          className={`${lang === 'ur' ? 'lz-ur' : ''} w-56 rounded-xl border border-amber-300/40 bg-slate-900/75 px-3 py-2 text-center text-amber-100 backdrop-blur`}>
          <div className="text-[11px] uppercase tracking-wide text-amber-200/80">{lang === 'ur' ? 'روشنی کا سفری وقت' : 'Light travel time'}</div>
          <div className="text-xl font-semibold text-amber-300">{lang === 'ur' ? '8 منٹ 20 سیکنڈ' : '8 min 20 s'}</div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded bg-white/10"><div ref={barRef} className="h-full w-0 bg-amber-300" /></div>
          <div className="mt-1 text-[11px] text-slate-300"><span ref={timeRef} /> / {lang === 'ur' ? '8 منٹ 20 سیکنڈ' : '8 min 20 s'}</div>
          <div className="mt-1 text-[10px] leading-tight text-slate-400">{lang === 'ur' ? 'فاصلہ سکیڑا گیا ہے — پیمانے کے مطابق نہیں' : 'Distance compressed — not to scale'}</div>
        </div>
      </Html></Defer>
    </group>
  );
}

/* ------------------------------------------------------------------ CO₂ in / O₂ out hint (lives on the rotating planet) */
function GasExchange({ quality }: { quality: SceneProps['quality'] }) {
  const out = useSimOutputs();
  const n = qpick(quality, 10, 16, 24);
  const co2 = useRef<InstancedMesh>(null);
  const o2 = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const parts = useMemo(() => { const r = rng(5); return Array.from({ length: n }, () => ({ ph: r(), x: (r() - 0.5) * 0.34, z: (r() - 0.5) * 0.34 })); }, [n]);
  const clock = useAnimClock();
  const speedRef = useRef(0.2);
  const phase = useRef(0);
  useFrame((_, dt) => {
    const target = 0.12 + 0.28 * Math.min(1, out.grossRate / 24);
    speedRef.current = MathUtils.damp(speedRef.current, target, 3, dt);
    if (!useLZ.getState().reducedMotion) phase.current += dt * speedRef.current;
    void clock;
    for (const [ref, dir, off] of [[co2, -1, -0.32], [o2, 1, 0.32]] as const) {
      const m = ref.current; if (!m) continue;
      for (let i = 0; i < n; i++) {
        const p = parts[i]; if (!p) continue;
        const u = (p.ph + phase.current) % 1;
        const y = dir < 0 ? 1.0 - u * 0.9 : 0.1 + u * 0.9;
        dummy.position.set(off + p.x * 0.5, y, p.z * 0.5);
        const s = 0.034 * (1 - MathUtils.smoothstep(u, 0.85, 1)) * Math.min(1, u / 0.1 + 0.2);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
  });
  const hl = useHighlight('L01.gas-exchange');
  const ringRef = useRef<Mesh>(null);
  useFrame(() => { if (ringRef.current) ringRef.current.scale.setScalar(1 + hl.current * 0.25); });
  return (
    <group>
      <instancedMesh ref={co2} args={[undefined, undefined, n]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#a99bd6" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={o2} args={[undefined, undefined, n]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} /><meshBasicMaterial color="#fb6f8a" toneMapped={false} />
      </instancedMesh>
      {/* arrow heads: CO₂ goes DOWN into the patch, O₂ comes UP out */}
      <mesh position={[-0.32, 0.55, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.05, 0.12, 10]} /><meshBasicMaterial color="#a99bd6" toneMapped={false} /></mesh>
      <mesh position={[0.32, 0.55, 0]}><coneGeometry args={[0.05, 0.12, 10]} /><meshBasicMaterial color="#fb6f8a" toneMapped={false} /></mesh>
      <Interactive id="L01.gas-exchange" position={[0, 0.9, 0]}>
        <mesh ref={ringRef}>
          <cylinderGeometry args={[0.4, 0.4, 0.6, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ green hotspot patch */
function Hotspot({ quality }: { quality: SceneProps['quality'] }) {
  const hl = useHighlight('L01.earth-surface');
  const ring1 = useRef<Mesh>(null);
  const ring2 = useRef<Mesh>(null);
  const patch = useRef<Mesh>(null);
  const trees = useRef<InstancedMesh>(null);
  const clock = useAnimClock();
  const quat = useMemo(() => new Quaternion().setFromUnitVectors(Y, HOT_LOCAL), []);
  const nTrees = qpick(quality, 10, 16, 24);
  useEffect(() => {
    const m = trees.current; if (!m) return;
    const r = rng(21), d = new Object3D();
    for (let i = 0; i < nTrees; i++) {
      const a = r() * Math.PI * 2, t = Math.sqrt(r()) * CAP * 0.82;
      const x = Math.sin(t) * Math.cos(a), z = Math.sin(t) * Math.sin(a), y = Math.cos(t);
      const nrm = new Vector3(x, y, z);
      d.position.copy(nrm).multiplyScalar(R_E * 1.008);
      d.quaternion.setFromUnitVectors(Y, nrm);
      d.scale.setScalar(0.7 + r() * 0.6);
      d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [nTrees]);
  useFrame(() => {
    const t = clock.current;
    const p1 = (t * 0.45) % 1, p2 = (t * 0.45 + 0.5) % 1;
    if (ring1.current) { ring1.current.scale.setScalar(1 + p1 * 0.6); (ring1.current.material as MeshBasicMaterial).opacity = (1 - p1) * (0.55 + hl.current * 0.4); }
    if (ring2.current) { ring2.current.scale.setScalar(1 + p2 * 0.6); (ring2.current.material as MeshBasicMaterial).opacity = (1 - p2) * (0.55 + hl.current * 0.4); }
    if (patch.current) { const mat = patch.current.material as MeshStandardMaterial; mat.emissiveIntensity = 0.55 + 0.25 * Math.sin(t * 2.2) + hl.current * 0.6; }
  });
  const ringR = Math.sin(CAP) * R_E * 1.04;
  return (
    <Interactive id="L01.earth-surface">
      <group quaternion={quat}>
        <mesh ref={patch}>
          <sphereGeometry args={[R_E * 1.007, 28, 8, 0, Math.PI * 2, 0, CAP]} />
          <meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.6} roughness={0.7} />
        </mesh>
        {[ring1, ring2].map((rf, i) => (
          <mesh key={i} ref={rf} position={[0, R_E * 1.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[ringR * 0.96, ringR * 1.08, 40]} />
            <meshBasicMaterial color="#5eead4" transparent opacity={0.5} depthWrite={false} side={DoubleSide} toneMapped={false} />
          </mesh>
        ))}
        {/* invisible, more generous touch target */}
        <mesh>
          <sphereGeometry args={[R_E * 1.02, 16, 8, 0, Math.PI * 2, 0, CAP * 1.6]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} />
        </mesh>
        <instancedMesh ref={trees} args={[undefined, undefined, nTrees]} frustumCulled={false}>
          <coneGeometry args={[0.035, 0.11, 6]} />
          <meshStandardMaterial color="#14532d" emissive="#166534" emissiveIntensity={0.5} />
        </instancedMesh>
      </group>
      <Defer><Pin nodeId="L01.earth-surface" position={[HOT_LOCAL.x * R_E * 1.95, HOT_LOCAL.y * R_E * 1.95, HOT_LOCAL.z * R_E * 1.95]} alwaysVisible /></Defer>
    </Interactive>
  );
}

/* ------------------------------------------------------------------ Earth */
function Earth({ quality }: { quality: SceneProps['quality'] }) {
  const sim = useLZ((s) => s.sim);
  const light = sim.lightPct / 100;
  const spin = useRef<Group>(null);
  const clouds = useRef<Group>(null);
  const clock = useAnimClock();
  const segs = qpick(quality, 40, 56, 80);
  const oct = qpick(quality, 3, 4, 5);
  const sunDir = useMemo(() => SUN_DIR.clone(), []);
  const eU = useMemo(() => ({ uSunDir: { value: sunDir }, uSunI: { value: 1 }, uTw: { value: 0.12 }, uTime: { value: 0 } }), [sunDir]);
  const cU = useMemo(() => ({ uSunDir: { value: sunDir }, uSunI: { value: 1 } }), [sunDir]);
  const hlAtmo = useHighlight('L01.atmosphere');
  const hlOzone = useHighlight('L01.ozone-layer');
  const hlTerm = useHighlight('L01.day-night-line');
  const atmoU = useMemo(() => ({ uCol: { value: new Color('#5aa9ff') }, uSunDir: { value: sunDir }, uI: { value: 1.1 }, uPow: { value: 2.4 }, uBack: { value: 1 } }), [sunDir]);
  const atmoFront = useMemo(() => ({ uCol: { value: new Color('#7cc0ff') }, uSunDir: { value: sunDir }, uI: { value: 0.9 }, uPow: { value: 3.2 }, uBack: { value: 0 } }), [sunDir]);
  const ozU = useMemo(() => ({ uCol: { value: new Color('#c4a7ff') }, uSunDir: { value: sunDir }, uI: { value: 0.35 }, uPow: { value: 2.2 }, uBack: { value: 1 } }), [sunDir]);
  const termMat = useRef<{ opacity: number } | null>(null);
  const alpha = useRef(0);
  const qTerm = useMemo(() => new Quaternion().setFromUnitVectors(Z, SUN_DIR), []);
  const qGas = useMemo(() => new Quaternion().setFromUnitVectors(Y, HOT_LOCAL), []);

  useFrame((_, dt) => {
    const target = ((sim.hourOfDay - 12) / 24) * Math.PI * 2;
    // shortest-path damped spin so dragging the hour slider rotates the planet smoothly
    let d = target - alpha.current;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    alpha.current += useLZ.getState().reducedMotion ? d : d * (1 - Math.exp(-5 * dt));
    if (spin.current) spin.current.rotation.y = alpha.current;
    if (clouds.current) clouds.current.rotation.y = clock.current * 0.012;
    eU.uSunI.value = 0.45 + 0.65 * light;
    eU.uTw.value = 0.08 + 0.1 * (1 - light);
    eU.uTime.value = clock.current;
    cU.uSunI.value = 0.45 + 0.65 * light;
    atmoU.uI.value = (0.5 + 0.7 * light) * (1 + hlAtmo.current * 0.9);
    atmoFront.uI.value = (0.4 + 0.6 * light) * (1 + hlAtmo.current * 0.8);
    ozU.uI.value = 0.3 * (1 + hlOzone.current * 2.2);
    if (termMat.current) termMat.current.opacity = 0.22 + 0.78 * hlTerm.current;
  });

  return (
    <group position={EARTH_POS}>
      <group rotation={[0, 0, TILT]}>
        <group ref={spin}>
          <Interactive id="L01.earth-surface" scaleOnHover={false}>
            <mesh>
              <sphereGeometry args={[R_E, segs, segs]} />
              <shaderMaterial vertexShader={VERT_BASIC} fragmentShader={earthFrag(oct)} uniforms={eU} />
            </mesh>
          </Interactive>
          <Hotspot quality={quality} />
          <group quaternion={qGas} position={[HOT_LOCAL.x * R_E * 1.008, HOT_LOCAL.y * R_E * 1.008, HOT_LOCAL.z * R_E * 1.008]}>
            <GasExchange quality={quality} />
          </group>
        </group>
        <group ref={clouds} userData={{ lzIgnorePick: true }}>
          <mesh>
            <sphereGeometry args={[R_E * 1.018, Math.max(24, segs - 8), Math.max(24, segs - 8)]} />
            <shaderMaterial vertexShader={VERT_BASIC} fragmentShader={cloudFrag(qpick(quality, 3, 4, 4))} uniforms={cU} transparent depthWrite={false} />
          </mesh>
        </group>
      </group>
      {/* atmosphere: drawn much thicker than reality so it can be seen */}
      <AtmoShell radius={R_E * 1.16} color="#5aa9ff" intensity={1} power={2.4} back segs={48} sunDir={sunDir} />
      <mesh renderOrder={5} userData={{ lzIgnorePick: true }} raycast={() => undefined}>
        <sphereGeometry args={[R_E * 1.04, 48, 48]} />
        <shaderMaterial vertexShader={VERT_BASIC} fragmentShader={ATMO_FRAG} uniforms={atmoFront} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      {/* ozone layer */}
      <mesh renderOrder={5} userData={{ lzIgnorePick: true }} raycast={() => undefined}>
        <sphereGeometry args={[R_E * 1.27, 40, 40]} />
        <shaderMaterial vertexShader={VERT_BASIC} fragmentShader={ATMO_FRAG} uniforms={ozU} transparent depthWrite={false} blending={AdditiveBlending} side={BackSide} />
      </mesh>
      <Interactive id="L01.atmosphere"><LimbRing inner={R_E * 1.0} outer={R_E * 1.17} /></Interactive>
      <Interactive id="L01.ozone-layer"><LimbRing inner={R_E * 1.19} outer={R_E * 1.32} /></Interactive>
      <Pin nodeId="L01.atmosphere" position={[R_E * 0.95, R_E * 1.1, 0.3]} />
      <Pin nodeId="L01.ozone-layer" position={[R_E * 0.3, R_E * 1.45, 0.3]} />
      {/* terminator (day–night line): great circle ⟂ sun direction */}
      <Interactive id="L01.day-night-line">
        <group quaternion={qTerm}>
          <mesh renderOrder={8}>
            <torusGeometry args={[R_E * 1.012, 0.014, 8, 96]} />
            <meshBasicMaterial ref={termMat as never} color="#fbbf24" transparent opacity={0.25} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh>
            <torusGeometry args={[R_E * 1.012, 0.1, 6, 48]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </Interactive>
      <Pin nodeId="L01.day-night-line" position={[0.2, -R_E * 1.25, R_E * 0.9]} />
      <UVStream quality={quality} />
      <LocalClock />
    </group>
  );
}

/** UV that is stopped at the ozone layer (violet), drawn separately from the visible beam */
function UVStream({ quality }: { quality: SceneProps['quality'] }) {
  const n = qpick(quality, 10, 16, 26);
  const light = useLZ((s) => s.sim.lightPct) / 100;
  // Beam lives in world space, so cancel the Earth group's translation
  return (
    <group position={[-EARTH_POS[0], -EARTH_POS[1], -EARTH_POS[2]]}>
      <Beam count={n} size={0.026} speed={0.13} colorA="#b794ff" colorB="#e0c8ff" endRadius={R_E * 1.27} spreadStart={R_S * 0.45} spreadEnd={R_E * 1.05} seed={33} stretch={2.0} intensity={0.3 + 0.7 * light} />
    </group>
  );
}

/** bilingual local-time readout for the green patch: shows when the patch crosses into night */
function LocalClock() {
  const fk = useFitK(11.2, 5.4);
  const hour = useLZ((s) => s.sim.hourOfDay);
  const lang = useLZ((s) => s.lang);
  const elev = hotWorld(hour).dot(SUN_DIR);
  const isDay = elev > 0;
  const hh = Math.floor(hour) % 24, mm = Math.floor((hour % 1) * 60);
  const time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  return (
    <Defer><Html position={[0, -R_E * 1.55, 0.4]} center distanceFactor={10 * Math.max(0.55, fk)} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}
        className={`${lang === 'ur' ? 'lz-ur' : ''} w-56 rounded-lg border border-emerald-300/30 bg-slate-900/70 px-3 py-1 text-center text-xs text-emerald-100 backdrop-blur`}>
        {lang === 'ur' ? `سبز خطے میں مقامی وقت ${time} — ` : `Local time at the green patch ${time} — `}
        <b className={isDay ? 'text-amber-300' : 'text-sky-300'}>{isDay ? (lang === 'ur' ? '☀︎ دن: ضیائی تالیف جاری' : '☀︎ day: photosynthesis on') : (lang === 'ur' ? '☾ رات: صرف تنفس' : '☾ night: respiration only')}</b>
      </div>
    </Html></Defer>
  );
}

export function Scene({ quality }: SceneProps) {
  return (
    <Fit w={11.2} h={5.4}>
      <Stars quality={quality} />
      <Sun quality={quality} />
      <PhotonStream quality={quality} />
      <Earth quality={quality} />
    </Fit>
  );
}
