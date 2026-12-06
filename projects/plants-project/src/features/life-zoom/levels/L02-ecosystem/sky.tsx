'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BackSide, Color, DoubleSide, MathUtils, Quaternion, Vector3, type AmbientLight, type DirectionalLight, type Group, type Light, type Mesh, type MeshBasicMaterial, type ShaderMaterial } from 'three';
import { Interactive, Pin, useLZ } from '../../engine/kit';
import type { QualityTier } from '../../core/types';
import { glslNoise, qpick, rng, useAnimClock, useHighlight } from '../L01-sun-earth/shared';

/** Stylised sun path (kept inside the camera frame): orb position, light direction, day factor */
export function sunInfo(hour: number) {
  const a = ((hour - 6) / 12) * Math.PI;
  const s = Math.sin(a), c = Math.cos(a);
  const up = s >= 0;
  const k = up ? 1 : -1;
  return {
    elev: s,
    day: MathUtils.smoothstep(s, -0.05, 0.28),
    orb: new Vector3(-c * 6.5 * k, 0.2 + Math.abs(s) * 3.0, -3.5), // sun by day, moon by night
    light: new Vector3(-c * 0.8, Math.max(s, 0.08), 0.55).normalize(),
    up,
  };
}

const SKY_V = `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const skyF = `
precision highp float;
varying vec3 vDir; uniform vec3 uSun; uniform float uDay; uniform float uTime; uniform float uLight;
${glslNoise(1)}
void main(){
  vec3 d = normalize(vDir);
  float t = pow(max(d.y,0.0),0.5);
  vec3 dayC = mix(vec3(0.72,0.88,1.0), vec3(0.14,0.45,0.85), t);
  vec3 nightC = mix(vec3(0.05,0.08,0.18), vec3(0.01,0.02,0.07), t);
  vec3 col = mix(nightC, dayC, uDay);
  float low = exp(-pow(uSun.y/0.2,2.0));
  float toSun = max(dot(d,normalize(vec3(uSun.x,uSun.y*0.35,uSun.z))),0.0);
  col += vec3(1.0,0.52,0.22)*low*pow(toSun,2.5)*0.85*(0.25+0.75*uDay);
  float lum = dot(col,vec3(0.333));
  col = mix(vec3(lum)*0.92, col, 0.5+0.5*uLight);
  vec3 sp = d*110.0;
  float st = step(0.9968, hash31(floor(sp)))*(1.0-uDay)*smoothstep(-0.05,0.25,d.y);
  col += vec3(st)*(0.55+0.45*sin(uTime*2.0+sp.x));
  gl_FragColor = vec4(col,1.0);
}`;

export function SkyDome() {
  const mat = useRef<ShaderMaterial>(null);
  const clock = useAnimClock();
  const u = useMemo(() => ({ uSun: { value: new Vector3(0, 1, -0.5) }, uDay: { value: 1 }, uTime: { value: 0 }, uLight: { value: 1 } }), []);
  useFrame(() => {
    const s = useLZ.getState().sim;
    const info = sunInfo(s.hourOfDay);
    u.uSun.value.copy(info.orb).normalize();
    u.uSun.value.y = info.elev;
    u.uDay.value = info.day; u.uTime.value = clock.current; u.uLight.value = s.lightPct / 100;
  });
  return (
    <mesh renderOrder={-10} frustumCulled={false} userData={{ lzIgnorePick: true }} raycast={() => undefined}>
      <sphereGeometry args={[60, 32, 20]} />
      <shaderMaterial ref={mat} vertexShader={SKY_V} fragmentShader={skyF} uniforms={u} side={BackSide} depthWrite={false} />
    </mesh>
  );
}

/** Drives the host's lights (ambient + directional) from the hour/light so night really is dark. Restores them on unmount. */
export function useSkyLights(tilt: number) {
  const scene = useThree((s) => s.scene);
  const saved = useRef<{ l: Light; i: number; c: Color; p: Vector3 }[]>([]);
  useEffect(() => {
    const list: typeof saved.current = [];
    scene.traverse((o) => { const l = o as Light; if (l.isLight) list.push({ l, i: l.intensity, c: l.color.clone(), p: l.position.clone() }); });
    saved.current = list;
    return () => { for (const s of list) { s.l.intensity = s.i; s.l.color.copy(s.c); s.l.position.copy(s.p); } };
  }, [scene]);
  const tmpC = useMemo(() => new Color(), []);
  const night = useMemo(() => new Color('#5b7bd6'), []);
  const warm = useMemo(() => new Color('#fff1d6'), []);
  useFrame(() => {
    const st = useLZ.getState().sim;
    const info = sunInfo(st.hourOfDay);
    const k = 0.35 + 0.65 * (st.lightPct / 100);
    for (const s of saved.current) {
      if ((s.l as AmbientLight).isAmbientLight) {
        s.l.intensity = s.i * (0.22 + 0.78 * info.day) * (0.7 + 0.3 * k);
        s.l.color.copy(night).lerp(new Color('#ffffff'), info.day);
      } else if ((s.l as DirectionalLight).isDirectionalLight) {
        const dir = info.light.clone().applyAxisAngle(new Vector3(1, 0, 0), tilt).multiplyScalar(10);
        s.l.position.copy(dir);
        s.l.intensity = s.i * (0.12 + 0.88 * info.day) * k;
        tmpC.copy(night).lerp(warm, info.day); s.l.color.copy(tmpC);
      }
    }
  });
}

/** Sun (or moon at night) orb you can tap (L02.sunlight) */
export function SunOrb() {
  const g = useRef<Group>(null);
  const core = useRef<Mesh>(null);
  const hl = useHighlight('L02.sunlight');
  useFrame(() => {
    const st = useLZ.getState().sim;
    const info = sunInfo(st.hourOfDay);
    if (g.current) g.current.position.copy(info.orb);
    if (core.current) {
      const m = core.current.material as MeshBasicMaterial;
      m.color.set(info.up ? '#fff3c4' : '#dfe8ff');
      core.current.scale.setScalar(1 + hl.current * 0.25);
    }
  });
  return (
    <group ref={g}>
      <Interactive id="L02.sunlight">
        <mesh ref={core}><sphereGeometry args={[0.38, 20, 20]} /><meshBasicMaterial color="#fff3c4" toneMapped={false} /></mesh>
        <mesh renderOrder={3} userData={{ lzIgnorePick: true }} raycast={() => undefined}><sphereGeometry args={[0.8, 20, 20]} /><meshBasicMaterial color="#ffd36b" transparent opacity={0.12} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <mesh renderOrder={3} userData={{ lzIgnorePick: true }} raycast={() => undefined}><sphereGeometry args={[1.5, 20, 20]} /><meshBasicMaterial color="#ffb347" transparent opacity={0.04} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        <mesh userData={{ lzIgnorePick: true }} raycast={() => undefined}><sphereGeometry args={[1.1, 8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
      </Interactive>
      <Pin nodeId="L02.sunlight" position={[0, 1.3, 0]} />
    </group>
  );
}

const SHAFT_F = `
precision highp float; varying vec2 vUv; uniform float uI; uniform float uTime; uniform float uPh;
void main(){
  float along = vUv.y;
  float edge = 1.0 - abs(vUv.x*2.0-1.0);
  float a = pow(edge,1.6) * smoothstep(0.0,0.15,along)*(1.0-smoothstep(0.55,1.0,along));
  a *= 0.65+0.35*sin(uTime*0.8+uPh);
  gl_FragColor = vec4(vec3(1.0,0.92,0.62), a*uI);
}`;
const SHAFT_V = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

/** god-rays through the canopy, follow the sun direction and fade with light */
export function Shafts({ quality }: { quality: QualityTier }) {
  const n = qpick(quality, 3, 5, 7);
  const grp = useRef<Group>(null);
  const clock = useAnimClock();
  const data = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: n }, (_, i) => ({ x: 1.6 + (i / n) * 2.8 + r() * 0.3, z: -1.8 + r() * 2.0, w: 0.35 + r() * 0.35, ph: r() * 6, u: { uI: { value: 0 }, uTime: { value: 0 }, uPh: { value: r() * 6 } } }));
  }, [n]);
  const q = useMemo(() => new Quaternion(), []);
  const Y = useMemo(() => new Vector3(0, 1, 0), []);
  useFrame(() => {
    const st = useLZ.getState().sim;
    const info = sunInfo(st.hourOfDay);
    q.setFromUnitVectors(Y, info.light);
    const g = grp.current; if (!g) return;
    g.children.forEach((c, i) => {
      c.quaternion.copy(q);
      const d = data[i]; if (!d) return;
      d.u.uI.value = 0.38 * info.day * (st.lightPct / 100);
      d.u.uTime.value = clock.current;
    });
  });
  return (
    <group ref={grp} userData={{ lzIgnorePick: true }}>
      {data.map((d, i) => (
        <mesh key={i} position={[d.x, 0, d.z]} renderOrder={5} frustumCulled={false}>
          <planeGeometry args={[d.w, 7]} />
          <shaderMaterial vertexShader={SHAFT_V} fragmentShader={SHAFT_F} uniforms={d.u} transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
