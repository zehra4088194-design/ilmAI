'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, MathUtils, Object3D, PlaneGeometry, Vector3, type Group, type InstancedMesh, type Mesh, type MeshLambertMaterial } from 'three';
import { Interactive, Pin, useLZ } from '../../engine/kit';
import type { QualityTier, Vec3 } from '../../core/types';
import { Anchored, glslNoise, qpick, rng, useAnimClock, useHighlight } from '../L01-sun-earth/shared';
import { sunInfo } from './sky';

export const BLOCK = { x0: -4.6, x1: 4.6, z0: -3.0, z1: 2.2, depth: 2.2 };
export const RIVER_PTS: Vec3[] = [[-4.5, 0.02, -2.8], [-3.4, 0.02, -1.5], [-3.1, 0.02, -0.2], [-3.7, 0.02, 1.0], [-4.6, 0.02, 2.0]];
const RIVER_SAMPLES = (() => {
  const curve = new CatmullRomCurve3(RIVER_PTS.map((p) => new Vector3(...p)));
  const samples: Vector3[] = [];
  for (let t = 0; t <= 1; t += 0.02) samples.push(curve.getPoint(t));
  return samples;
})();

/* ------------------------------------------------------------------ soil block with layered cutaway */
export const SOIL_V = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
export const soilF = (oct: number, depth: number = BLOCK.depth) => `
precision highp float; varying vec3 vP; uniform float uHL; uniform float uDay; uniform float uAlpha;
${glslNoise(oct)}
void main(){
  float y = vP.y - ${depth / 2}; // 0 at the top face, negative below
  float n = fbm(vP*2.6);
  float yb = y + (n-0.5)*0.3;
  vec3 top = vec3(0.17,0.10,0.06), sub = vec3(0.45,0.29,0.15), rock = vec3(0.36,0.35,0.34);
  vec3 c = mix(sub, top, smoothstep(-0.62,-0.5,yb));
  c = mix(c, rock, 1.0 - smoothstep(-1.42,-1.3,yb));
  c *= 0.82 + 0.4*n;
  float sp = step(0.86, vnoise(vP*34.0));
  c += vec3(0.12)*sp;
  float peb = step(0.80, vnoise(vP*9.0+4.0)) * (1.0 - smoothstep(-1.5,-1.0,yb));
  c = mix(c, vec3(0.5,0.48,0.45), peb*0.8);
  c = mix(c, vec3(0.22,0.5,0.16), smoothstep(-0.05,-0.01,yb));
  c *= (0.35+0.65*uDay) * (1.0 + uHL*0.35);
  gl_FragColor = vec4(c,uAlpha);
}`;

export function GroundBlock({ quality }: { quality: QualityTier }) {
  const hl = useHighlight('L02.soil');
  const day = useRef(1);
  const u = useMemo(() => ({ uHL: { value: 0 }, uDay: { value: 1 }, uAlpha: { value: 1 } }), []);
  const topMat = useRef<{ color: Color } | null>(null);
  useFrame(() => { u.uHL.value = hl.current; day.current = sunInfo(useLZ.getState().sim.hourOfDay).day; u.uDay.value = day.current; });
  const w = BLOCK.x1 - BLOCK.x0, d = BLOCK.z1 - BLOCK.z0;
  const cx = (BLOCK.x0 + BLOCK.x1) / 2, cz = (BLOCK.z0 + BLOCK.z1) / 2;
  const side = <shaderMaterial vertexShader={SOIL_V} fragmentShader={soilF(qpick(quality, 3, 4, 5))} uniforms={u} attach="material-0" />;
  void topMat; void side;
  return (
    <group>
      <Interactive id="L02.soil" position={[cx, -BLOCK.depth / 2, cz]} scaleOnHover={false}>
      <mesh>
        <boxGeometry args={[w, BLOCK.depth, d]} />
        {[0, 1, 4, 5].map((i) => <shaderMaterial key={i} attach={`material-${i}`} vertexShader={SOIL_V} fragmentShader={soilF(qpick(quality, 3, 4, 5))} uniforms={u} />)}
        <meshStandardMaterial attach="material-2" color="#3d8a34" roughness={1} />
        <meshStandardMaterial attach="material-3" color="#1a120b" />
      </mesh>
      </Interactive>
      <Pin nodeId="L02.soil" position={[-3.2, -1.1, BLOCK.z1 + 0.3]} />
    </group>
  );
}

/* ------------------------------------------------------------------ backdrop hills */
export function Hills() {
  const geo = useMemo(() => {
    const g = new IcosahedronGeometry(1, 3);
    const p = g.attributes.position!;
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 3.1) * Math.cos(v.z * 2.7) * 0.07 + Math.sin(v.x * 7) * 0.02;
      v.multiplyScalar(1 + n); v.y = Math.max(v.y, -0.05);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const mats = useRef<{ color: Color }[]>([]);
  useFrame(() => {
    const d = sunInfo(useLZ.getState().sim.hourOfDay).day;
    mats.current.forEach((m, i) => { m.color.set(i === 0 ? '#3a8062' : i === 1 ? '#4a9070' : '#6aa98c').multiplyScalar(0.25 + 0.75 * d); });
  });
  const hills: [Vec3, Vec3][] = [[[-6.5, -0.6, -9], [4.5, 1.7, 3]], [[4.5, -0.6, -10], [5.5, 2.1, 3.2]], [[-0.5, -0.6, -14], [9, 2.2, 3]]];
  return (
    <group>
      {hills.map(([p, s], i) => (
        <Interactive key={i} id="L02.soil" position={p} scaleOnHover={false}>
          <mesh geometry={geo} scale={s}>
            <meshStandardMaterial ref={(m) => { if (m) mats.current[i] = m as unknown as { color: Color }; }} color="#2c6b52" flatShading roughness={1} />
          </mesh>
        </Interactive>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ instanced, wind-swaying grass */
const GRASS_V = `
uniform float uTime; uniform float uWind;
varying float vH; varying float vR;
void main(){
  vec3 p = position; float h = p.y*2.9; vH = h;
  vec4 w = instanceMatrix * vec4(p,1.0);
  float ph = instanceMatrix[3].x*1.7 + instanceMatrix[3].z*1.3;
  float sway = sin(uTime*1.6+ph)*0.07*h*h*uWind + sin(uTime*3.1+ph*2.0)*0.02*h*uWind;
  w.x += sway; w.z += sway*0.5;
  vR = fract(sin(ph*12.9898)*43758.5453);
  gl_Position = projectionMatrix*viewMatrix*modelMatrix*w;
}`;
const GRASS_F = `precision highp float; varying float vH; varying float vR; uniform float uDay;
void main(){ vec3 base=vec3(0.06,0.26,0.07), tip=vec3(0.45,0.78,0.2); vec3 c=mix(base,tip,vH)*(0.85+0.3*vR); gl_FragColor=vec4(c*(0.28+0.72*uDay),1.0);} `;

export function Grass({ quality, avoid }: { quality: QualityTier; avoid: { x: number; z: number; r: number }[] }) {
  const mesh = useRef<InstancedMesh>(null);
  // Bake the blade position/taper into geometry, so CPU picking matches the visible surface.
  const blade = useMemo(() => {
    const g = new PlaneGeometry(0.07, 0.34, 1, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.17;
      p.setXYZ(i, p.getX(i) * (1 - y * 2.6), y, p.getZ(i));
    }
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }, []);
  const n = qpick(quality, 1800, 3600, 6500);
  const u = useMemo(() => ({ uTime: { value: 0 }, uWind: { value: 1 }, uDay: { value: 1 } }), []);
  const clock = useAnimClock();
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    const r = rng(77), d = new Object3D();
    let i = 0, guard = 0;
    while (i < n && guard++ < n * 6) {
      const x = BLOCK.x0 + 0.1 + r() * (BLOCK.x1 - BLOCK.x0 - 0.2), z = BLOCK.z0 + 0.1 + r() * (BLOCK.z1 - BLOCK.z0 - 0.2);
      // keep clear of the river
      let bad = false;
      for (const a of avoid) if ((x - a.x) ** 2 + (z - a.z) ** 2 < a.r * a.r) { bad = true; break; }
      if (!bad && x < -2.3 && x > -4.4 && z > -3 && z < 2.2) { const cx = riverX(z); if (Math.abs(x - cx) < 0.7) bad = true; }
      if (bad) continue;
      d.position.set(x, 0, z); d.rotation.set(0, r() * 6.28, (r() - 0.5) * 0.3);
      const s = 0.6 + r() * 0.9; d.scale.set(s, s * (0.8 + r() * 0.8), s);
      d.updateMatrix(); m.setMatrixAt(i++, d.matrix);
    }
    m.count = i; m.instanceMatrix.needsUpdate = true;
  }, [n, avoid]);
  useFrame(() => {
    u.uTime.value = clock.current;
    u.uDay.value = sunInfo(useLZ.getState().sim.hourOfDay).day;
  });
  return (
    <Interactive id="L02.grass" scaleOnHover={false}>
      <instancedMesh ref={mesh} args={[blade, undefined, n]} frustumCulled={false}>
        <shaderMaterial vertexShader={GRASS_V} fragmentShader={GRASS_F} uniforms={u} side={DoubleSide} />
      </instancedMesh>
    </Interactive>
  );
}

/** x of the river centre at a given z (for planting grass and the evaporation source) */
export function riverX(z: number) {
  let best = RIVER_PTS[0]![0], bd = 1e9;
  for (const p of RIVER_SAMPLES) { const d = Math.abs(p.z - z); if (d < bd) { bd = d; best = p.x; } }
  return best;
}

/* ------------------------------------------------------------------ river */
const RIV_V = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `;
const RIV_F = `precision highp float; varying vec2 vUv; uniform float uTime; uniform float uDay; uniform float uHL;
${glslNoise(3)}
void main(){
  float edge = abs(vUv.x*2.0-1.0);
  vec2 q = vec2(vUv.x*3.0, vUv.y*14.0 - uTime*0.9);
  float n = fbm(vec3(q, uTime*0.1));
  vec3 deep = vec3(0.05,0.28,0.62), lite = vec3(0.35,0.7,0.95);
  vec3 c = mix(deep, lite, n*0.9);
  float foam = smoothstep(0.78,0.95,edge) + smoothstep(0.72,0.8,n)*0.35;
  c = mix(c, vec3(0.9,0.97,1.0), clamp(foam,0.0,1.0)*0.7);
  c *= (0.3+0.7*uDay)*(1.0+uHL*0.4);
  gl_FragColor = vec4(c, 0.96 - smoothstep(0.9,1.0,edge)*0.4);
}`;

export function River() {
  const hl = useHighlight('L02.river');
  const clock = useAnimClock();
  const u = useMemo(() => ({ uTime: { value: 0 }, uDay: { value: 1 }, uHL: { value: 0 } }), []);
  const geo = useMemo(() => {
    const c = new CatmullRomCurve3(RIVER_PTS.map((p) => new Vector3(...p)));
    const N = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const up = new Vector3(0, 1, 0), t = new Vector3(), s = new Vector3();
    for (let i = 0; i <= N; i++) {
      const f = i / N; const p = c.getPoint(f); c.getTangent(f, t); s.crossVectors(t, up).normalize();
      const w = 0.5 + 0.08 * Math.sin(f * 9);
      pos.push(p.x - s.x * w, p.y, p.z - s.z * w, p.x + s.x * w, p.y, p.z + s.z * w);
      uv.push(0, f, 1, f);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }, []);
  useFrame(() => { u.uTime.value = clock.current; u.uHL.value = hl.current; u.uDay.value = sunInfo(useLZ.getState().sim.hourOfDay).day; });
  return (
    <group>
      <Interactive id="L02.river" position={[-3.5, 0, -0.4]}>
        <mesh geometry={geo} position={[3.5, 0, 0.4]} renderOrder={1}>
          <shaderMaterial vertexShader={RIV_V} fragmentShader={RIV_F} uniforms={u} transparent side={DoubleSide} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      </Interactive>
      <Pin nodeId="L02.river" position={[-3.5, 0.9, -0.4]} />
    </group>
  );
}

/* ------------------------------------------------------------------ forest (instanced trunks + blobby canopies) */
export const TREES: { p: Vec3; h: number; s: number; hue: number }[] = (() => {
  const r = rng(314);
  const out: { p: Vec3; h: number; s: number; hue: number }[] = [];
  for (let i = 0; i < 16; i++) out.push({ p: [1.9 + r() * 2.4, 0, -2.6 + r() * 2.7], h: 1.2 + r() * 1.0, s: 0.65 + r() * 0.5, hue: r() });
  for (let i = 0; i < 4; i++) out.push({ p: [-2.3 + r() * 1.8, 0, -2.7 + r() * 1.1], h: 1.0 + r() * 0.7, s: 0.55 + r() * 0.35, hue: r() });
  return out;
})();
/** world positions of canopy blob centres (used by gas / vapour particle fields) */
export const CANOPY_POINTS: Vec3[] = TREES.map((t) => [t.p[0], t.h + 0.35 * t.s, t.p[2]] as Vec3);

export function Forest({ quality }: { quality: QualityTier }) {
  const nTree = qpick(quality, 12, 16, TREES.length);
  const trunks = useRef<InstancedMesh>(null);
  const blobs = useRef<InstancedMesh>(null);
  const hl = useHighlight('L02.forest-canopy');
  const clock = useAnimClock();
  const dummy = useMemo(() => new Object3D(), []);
  const blobGeo = useMemo(() => new IcosahedronGeometry(1, 1), []);
  const BL = 3;
  const mat = useRef<MeshLambertMaterial>(null);
  useEffect(() => {
    const m = blobs.current; if (!m) return;
    const r = rng(5), c = new Color();
    for (let i = 0; i < nTree; i++) for (let k = 0; k < BL; k++) {
      c.setHSL(0.27 + (TREES[i]!.hue - 0.5) * 0.06, 0.55, 0.2 + r() * 0.12 + k * 0.02);
      m.setColorAt(i * BL + k, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [nTree]);
  useFrame(() => {
    const t = clock.current;
    const tm = trunks.current, bm = blobs.current; if (!tm || !bm) return;
    for (let i = 0; i < nTree; i++) {
      const T = TREES[i]!;
      dummy.position.set(T.p[0], T.h * 0.5, T.p[2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(T.s * 0.9, T.h, T.s * 0.9);
      dummy.updateMatrix(); tm.setMatrixAt(i, dummy.matrix);
      const sw = Math.sin(t * 0.9 + T.p[0] * 2) * 0.03;
      for (let k = 0; k < BL; k++) {
        const ang = (k / BL) * 6.28 + T.hue * 6;
        const off = k === 0 ? 0 : 0.32 * T.s;
        dummy.position.set(T.p[0] + Math.cos(ang) * off + sw * (T.h + 0.4), T.h + 0.1 + (k === 0 ? 0.35 : 0.05) * T.s, T.p[2] + Math.sin(ang) * off);
        const sc = (k === 0 ? 0.62 : 0.5) * T.s + 0.12; dummy.scale.setScalar(sc); dummy.rotation.set(k, ang, 0);
        dummy.updateMatrix(); bm.setMatrixAt(i * BL + k, dummy.matrix);
      }
    }
    tm.instanceMatrix.needsUpdate = true; bm.instanceMatrix.needsUpdate = true;
    if (mat.current) mat.current.emissive.setRGB(0, 0.1 * hl.current, 0.02 * hl.current);
  });
  return (
    <group>
    <Anchored id="L02.tree-trunk" at={[3.1, 0.7, -1.2]}>
      <instancedMesh ref={trunks} args={[undefined, undefined, nTree]} frustumCulled={false}>
        <cylinderGeometry args={[0.07, 0.12, 1, 6]} /><meshLambertMaterial color="#7a5230" />
      </instancedMesh>
    </Anchored>
    <Anchored id="L02.forest-canopy" at={[3.1, 1.2, -1.2]}>
      <instancedMesh ref={blobs} args={[blobGeo, undefined, nTree * BL]} frustumCulled={false}>
        <meshLambertMaterial ref={mat} color="#ffffff" flatShading />
      </instancedMesh>
    </Anchored>
    </group>
  );
}

/* ------------------------------------------------------------------ clouds & rain (the water cycle) */
export const RAIN_CLOUD: Vec3 = [-2.9, 3.15, -2.2];

function Puffs({ at, scale = 1, dark }: { at: Vec3; scale?: number; dark: React.MutableRefObject<number> }) {
  const mats = useRef<MeshLambertMaterial[]>([]);
  const puffs: [number, number, number, number][] = [[0, 0, 0, 0.62], [0.6, -0.08, 0.1, 0.5], [-0.62, -0.1, 0, 0.48], [0.25, 0.28, 0, 0.45], [-0.3, 0.22, 0.1, 0.4], [1.0, -0.18, 0, 0.32]];
  useFrame(() => {
    const d = sunInfo(useLZ.getState().sim.hourOfDay).day;
    mats.current.forEach((m) => m.color.setRGB(0.95, 0.97, 1).multiplyScalar((0.25 + 0.75 * d) * (1 - 0.35 * dark.current)));
  });
  return (
    <Interactive id="L02.water-cycle" position={at} scale={scale}>
      {puffs.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} scale={[1.15, 0.8, 0.9]}>
          <sphereGeometry args={[r, 12, 10]} />
          <meshLambertMaterial ref={(m) => { if (m) mats.current[i] = m; }} color="#fff" transparent opacity={0.96} />
        </mesh>
      ))}
    </Interactive>
  );
}

export function Sky2Water({ quality }: { quality: QualityTier }) {
  const hl = useHighlight('L02.water-cycle');
  const dark = useRef(0);
  const rain = useRef<InstancedMesh>(null);
  const drift = useRef<Group>(null);
  const clock = useAnimClock();
  const dummy = useMemo(() => new Object3D(), []);
  const n = qpick(quality, 40, 80, 140);
  const drops = useMemo(() => { const r = rng(4); return Array.from({ length: n }, () => ({ x: (r() - 0.5) * 1.8, z: (r() - 0.5) * 1.2, ph: r(), sp: 0.9 + r() * 0.6 })); }, [n]);
  useFrame(() => {
    const t = clock.current;
    const cyc = (Math.sin((t / 18) * Math.PI * 2 - 1.2) + 1) / 2; // slow wet/dry cycle (≈ 18 s)
    const amt = MathUtils.smoothstep(cyc, 0.55, 0.8);
    dark.current = amt;
    const m = rain.current; if (m) {
      const vis = Math.floor(n * amt);
      m.count = vis;
      for (let i = 0; i < vis; i++) {
        const d = drops[i]!; const u = (d.ph + t * 0.9 * d.sp) % 1;
        dummy.position.set(RAIN_CLOUD[0] + d.x, RAIN_CLOUD[1] - 0.3 - u * (RAIN_CLOUD[1] - 0.25), RAIN_CLOUD[2] + 0.6 + d.z + 1.2);
        dummy.scale.set(0.012, 0.11, 0.012); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    if (drift.current) drift.current.position.x = ((t * 0.12 + 6) % 14) - 7;
  });
  void hl;
  return (
    <group>
      <Puffs at={RAIN_CLOUD} scale={1.1} dark={dark} />
      <Pin nodeId="L02.water-cycle" position={[RAIN_CLOUD[0], RAIN_CLOUD[1] + 1.0, RAIN_CLOUD[2]]} />
      <group ref={drift}>
        <Puffs at={[0, 3.6, -3.4]} scale={0.8} dark={dark} />
        <Puffs at={[4.5, 3.0, -2.8]} scale={0.65} dark={dark} />
      </group>
      <Interactive id="L02.water-cycle">
        <instancedMesh ref={rain} args={[undefined, undefined, n]} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 4]} /><meshBasicMaterial color="#7cb8ff" toneMapped={false} transparent opacity={0.8} />
        </instancedMesh>
      </Interactive>
    </group>
  );
}

/* ------------------------------------------------------------------ mushrooms (decomposers) */
export function Mushrooms() {
  const hl = useHighlight('L02.decomposers');
  const g = useRef<Group>(null);
  useFrame(() => { if (g.current) g.current.scale.setScalar(1 + hl.current * 0.15); });
  const ms: [number, number, number, number][] = [[-2.45, 1.95, 1, 0.1], [-2.2, 1.8, 0.7, 0.08], [-2.0, 2.0, 0.8, 0.07]];
  return (
    <group>
      <Interactive id="L02.decomposers" position={[-2.3, 0.15, 1.9]}>
        <group ref={g}>
          {ms.map(([x, z, h, r], i) => (
            <group key={i} position={[x + 2.3, 0, z - 1.9]}>
              <mesh position={[0, h * 0.12, 0]}><cylinderGeometry args={[r * 0.35, r * 0.45, h * 0.24, 8]} /><meshLambertMaterial color="#efe6d2" /></mesh>
              <mesh position={[0, h * 0.26, 0]} scale={[1, 0.6, 1]}><sphereGeometry args={[r * 1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshLambertMaterial color="#c2412d" /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.1, 0]} userData={{ lzIgnorePick: true }} raycast={() => undefined}><sphereGeometry args={[0.45, 8, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      </Interactive>
      <Pin nodeId="L02.decomposers" position={[-2.3, 0.7, 1.9]} />
    </group>
  );
}
