'use client';
/**
 * Session 7 — 3D mission tracer (panel slot "canvas"). Lives INSIDE the R3F <Canvas>, so it talks to the app only through
 * the zustand stores (useLZ for mission/level, useMissionUI for the step clock) and getNode() for positions.
 *
 *  • a glowing head with a fading trail travels from → to along a curved (quadratic Bézier) path, colour per mission
 *  • a pulsing ring marks the destination node; thin steady rings mark a step's `highlight` nodes
 *  • safe by construction: missing `from` → continues from the previous destination or pops in; missing node → draws nothing
 *  • quality-aware (trail length), reduced-motion-aware (no travel / pulse / orbit), no per-frame allocations,
 *    depth-test off so it is never hidden inside an organelle
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, MathUtils,
  Mesh, MeshBasicMaterial, PerspectiveCamera, Points, RingGeometry, ShaderMaterial, Vector3,
} from 'three';
import { getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { useMissionUI } from './ui';
import { getMission, missionColor } from './util';

const VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
varying float vAlpha;
uniform float uPx;
uniform float uK;
void main() {
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(2.0, aSize * uK * uPx / max(0.0001, -mv.z));
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uFade;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float glow = pow(1.0 - d, 2.0);
  float core = smoothstep(0.38, 0.0, d);
  vec3 col = uColor * (0.7 + 0.8 * core) + vec3(core * 0.55);
  gl_FragColor = vec4(col, vAlpha * glow * uFade);
}`;

const makePointMaterial = () =>
  new ShaderMaterial({
    uniforms: { uColor: { value: new Color('#ffffff') }, uPx: { value: 400 }, uK: { value: 1 }, uFade: { value: 1 } },
    vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
  });

function pointsGeometry(n: number, sizes: (i: number) => number, alphas: (i: number) => number): BufferGeometry {
  const g = new BufferGeometry();
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  for (let i = 0; i < n; i++) { size[i] = sizes(i); alpha[i] = alphas(i); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage));
  g.setAttribute('aSize', new BufferAttribute(size, 1));
  g.setAttribute('aAlpha', new BufferAttribute(alpha, 1));
  return g;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const TRAVEL_MAX_MS = 3600;
const TRAVEL_FRAC = 0.55; // share of the step's narration time spent travelling
const MAX_HL = 4;
const N_DEST = 3; // steady core ring + two staggered pulse rings

export function Tracer() {
  const quality = useLZ((s) => s.quality);
  const n = quality === 'low' ? 22 : quality === 'medium' ? 36 : 52;

  const trailMat = useMemo(makePointMaterial, []);
  const headMat = useMemo(makePointMaterial, []);
  const trailGeo = useMemo(() => pointsGeometry(n, (i) => MathUtils.lerp(0.2, 0.04, i / n), (i) => 0.75 * Math.pow(1 - i / n, 1.7)), [n]);
  const headGeo = useMemo(() => pointsGeometry(2, (i) => (i === 0 ? 1.25 : 0.5), (i) => (i === 0 ? 0.5 : 1)), []); // [halo, core]
  const ringGeo = useMemo(() => new RingGeometry(0.93, 1, 64), []);
  const ringMats = useMemo(
    () => Array.from({ length: N_DEST + MAX_HL }, () => new MeshBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
    })),
    [],
  );
  useEffect(() => () => trailGeo.dispose(), [trailGeo]);
  useEffect(() => () => {
    trailMat.dispose(); headMat.dispose(); headGeo.dispose(); ringGeo.dispose(); ringMats.forEach((m) => m.dispose());
  }, [trailMat, headMat, headGeo, ringGeo, ringMats]);

  const root = useRef<Group>(null);
  const trailPts = useRef<Points>(null);
  const rings = useRef<(Mesh | null)[]>([]);

  const st = useRef({
    key: -1, t: 0, travel: 0, sample: 0, landed: 0, clock: 0, pop: 0, trailCount: 0,
    hasHead: false, destOk: false, hasPath: false, hlCount: 0,
    a: new Vector3(), c: new Vector3(), b: new Vector3(),
    head: new Vector3(), prev: new Vector3(), tmp: new Vector3(), dir: new Vector3(), nrm: new Vector3(),
    hl: Array.from({ length: MAX_HL }, () => new Vector3()),
    color: new Color('#fbbf24'), colorId: '',
  });

  useFrame((state, dt0) => {
    const g = root.current;
    if (!g) return;
    const s = st.current;
    const lz = useLZ.getState();
    const ui = useMissionUI.getState();
    const m = lz.mission;
    const def = m ? getMission(m.id) : undefined;
    const step = def && m ? def.steps[m.step] : undefined;
    if (!def || !step || step.levelId !== lz.currentLevel || ui.phase === 'idle') {
      g.visible = false; s.hasHead = false; s.key = -1;
      return;
    }
    if (ui.phase !== 'running') { g.visible = false; return; }
    const dt = Math.min(dt0, 0.05);
    const reduced = lz.reducedMotion;

    // colour per mission
    if (s.colorId !== def.id) { s.colorId = def.id; s.color.set(missionColor(def.id)); }
    (trailMat.uniforms.uColor.value as Color).copy(s.color);
    (headMat.uniforms.uColor.value as Color).copy(s.color);
    for (const rm of ringMats) rm.color.copy(s.color);

    // screen-space size constants (marker keeps a roughly constant on-screen size whatever the camera distance)
    const cam = state.camera as PerspectiveCamera;
    const fov = cam.isPerspectiveCamera ? cam.fov : 50;
    const px = (state.size.height * state.viewport.dpr) / (2 * Math.tan(MathUtils.degToRad(fov) / 2));
    const k = MathUtils.clamp(Math.max(1, cam.position.length()) / 9, 0.55, 3);
    trailMat.uniforms.uPx.value = px; headMat.uniforms.uPx.value = px;
    trailMat.uniforms.uK.value = k; headMat.uniforms.uK.value = k;

    const tp = trailGeo.getAttribute('position') as BufferAttribute;
    const trail = tp.array as Float32Array;
    if (s.trailCount !== n) {
      s.trailCount = n;
      for (let i = 0; i < n; i++) { trail[i * 3] = s.head.x; trail[i * 3 + 1] = s.head.y; trail[i * 3 + 2] = s.head.z; }
      s.prev.copy(s.head);
      s.sample = 0;
    }

    // ---- a new step started running → plan its path ----
    if (ui.phase === 'running' && s.key !== ui.stepKey) {
      s.key = ui.stepKey;
      const to = getNode(step.to);
      s.destOk = !!to && to.position.every(Number.isFinite);
      s.hasPath = false;
      s.travel = 0;
      if (s.destOk && to) {
        s.b.set(to.position[0], to.position[1], to.position[2]);
        const from = step.from ? getNode(step.from) : undefined;
        if (from && from.position.every(Number.isFinite)) { s.a.set(from.position[0], from.position[1], from.position[2]); s.hasPath = true; }
        else if (s.hasHead) { s.a.copy(s.head); s.hasPath = true; } // continue from where the marker is parked
        if (s.hasPath) {
          const dist = s.a.distanceTo(s.b);
          if (dist < 0.05) s.hasPath = false;
          else {
            // control point: midpoint pushed sideways and up, so the route arcs instead of cutting straight through
            s.dir.copy(s.b).sub(s.a).normalize();
            s.nrm.set(0, 1, 0).cross(s.dir);
            if (s.nrm.lengthSq() < 1e-4) s.nrm.set(1, 0, 0);
            s.nrm.normalize();
            s.c.copy(s.a).add(s.b).multiplyScalar(0.5).addScaledVector(s.nrm, dist * 0.22).addScaledVector(s.tmp.set(0, 1, 0), dist * 0.16);
            s.travel = reduced ? 0 : Math.min(TRAVEL_MAX_MS, step.durationMs * TRAVEL_FRAC);
          }
        }
        s.head.copy(s.hasPath && s.travel > 0 ? s.a : s.b);
        s.hasHead = true;
        s.prev.copy(s.head);
        for (let i = 0; i < n; i++) { trail[i * 3] = s.head.x; trail[i * 3 + 1] = s.head.y; trail[i * 3 + 2] = s.head.z; } // no streak from the last step
      }
      s.t = 0; s.pop = 0; s.landed = 0; s.sample = 0;
      s.hlCount = 0;
      for (const id of step.highlight ?? []) {
        const hn = getNode(id);
        if (hn && s.hlCount < MAX_HL && hn.position.every(Number.isFinite)) s.hl[s.hlCount++].set(hn.position[0], hn.position[1], hn.position[2]);
      }
    }

    g.visible = true;
    const playing = !!m && m.playing && !ui.strayed;
    const running = ui.phase === 'running' && s.destOk;
    if (running && playing) { s.t += dt * 1000 * ui.speed; s.clock += dt * ui.speed; }

    // ---- head position ----
    let landed = false;
    if (running) {
      if (!reduced && s.hasPath && s.travel > 0) {
        const p = MathUtils.clamp(s.t / s.travel, 0, 1);
        const e = easeInOut(p);
        const u = 1 - e;
        s.head.set(0, 0, 0).addScaledVector(s.a, u * u).addScaledVector(s.c, 2 * u * e).addScaledVector(s.b, e * e);
        landed = p >= 1;
        s.landed = landed ? (s.t - s.travel) / 1000 : 0;
      } else {
        s.head.copy(s.b);
        landed = true;
        s.pop = Math.min(1, s.pop + (playing ? dt * 2.5 : 0));
        s.landed = s.t / 1000;
      }
    }
    // gentle orbit once parked at the destination — alive, but static under reduced motion
    s.tmp.copy(s.head);
    if (running && landed && !reduced) {
      const w = s.clock * 2.2;
      s.tmp.x += Math.cos(w) * 0.1 * k; s.tmp.y += Math.sin(w * 1.3) * 0.08 * k; s.tmp.z += Math.sin(w) * 0.1 * k;
    }

    // ---- geometry ----
    const showHead = s.hasHead && s.destOk;
    const hp = headGeo.getAttribute('position') as BufferAttribute;
    hp.setXYZ(0, s.tmp.x, s.tmp.y, s.tmp.z); hp.setXYZ(1, s.tmp.x, s.tmp.y, s.tmp.z); hp.needsUpdate = true;
    // Trail: one sample per 1/45 s of mission time. On slow frames several samples are inserted by interpolating from the
    // previous head position, so the trail stays continuous (no dotted line) at 20–30 fps on mid-range phones.
    if (running && playing) {
      s.sample += dt;
      const interval = 1 / 45;
      let steps = Math.floor(s.sample / interval);
      if (steps > 0) {
        s.sample -= steps * interval;
        steps = Math.min(steps, n - 1);
        trail.copyWithin(steps * 3, 0, (n - steps) * 3);
        for (let j = 0; j < steps; j++) {
          const f = 1 - j / steps; // j = 0 is the newest sample (the current head)
          trail[j * 3] = s.prev.x + (s.tmp.x - s.prev.x) * f;
          trail[j * 3 + 1] = s.prev.y + (s.tmp.y - s.prev.y) * f;
          trail[j * 3 + 2] = s.prev.z + (s.tmp.z - s.prev.z) * f;
        }
        s.prev.copy(s.tmp);
      }
    }
    trail[0] = s.tmp.x; trail[1] = s.tmp.y; trail[2] = s.tmp.z;
    tp.needsUpdate = true;

    const popScale = reduced || s.hasPath ? 1 : easeInOut(s.pop);
    // the trail dissolves shortly after landing (otherwise the collapsed trail stacks into a blown-out additive blob)
    const trailFade = landed ? MathUtils.clamp(1 - s.landed * 1.4, 0, 1) * 0.9 : 1;
    trailMat.uniforms.uFade.value = showHead && !reduced ? trailFade : 0;
    headMat.uniforms.uFade.value = showHead ? popScale * (0.92 + (reduced ? 0 : 0.08 * Math.sin(s.clock * 6))) : 0;
    if (trailPts.current) trailPts.current.visible = showHead;

    // ---- destination rings (steady core + two pulses) and highlight rings (steady, dimmer) ----
    const baseR = 0.55 * k;
    const q = state.camera.quaternion;
    for (let i = 0; i < N_DEST; i++) {
      const r = rings.current[i];
      if (!r) continue;
      r.visible = running;
      if (!running) continue;
      r.position.copy(s.b);
      r.quaternion.copy(q);
      const mat = ringMats[i];
      if (i === 0) { r.scale.setScalar(baseR * 0.62); mat.opacity = 0.9; }
      else {
        const p = reduced ? 0.5 : (s.clock * 0.9 + (i === 1 ? 0 : 0.5)) % 1;
        r.scale.setScalar(baseR * (0.65 + 1.35 * p));
        mat.opacity = reduced ? (i === 1 ? 0.45 : 0) : (1 - p) * 0.75;
      }
    }
    for (let i = 0; i < MAX_HL; i++) {
      const r = rings.current[N_DEST + i];
      if (!r) continue;
      const on = running && i < s.hlCount;
      r.visible = on;
      if (!on) continue;
      r.position.copy(s.hl[i]);
      r.quaternion.copy(q);
      r.scale.setScalar(baseR * (0.5 + (reduced ? 0 : 0.06 * Math.sin(s.clock * 3 + i))));
      ringMats[N_DEST + i].opacity = 0.5;
    }
  });

  return (
    <group ref={root} visible={false}>
      <points ref={trailPts} geometry={trailGeo} material={trailMat} frustumCulled={false} renderOrder={998} />
      <points geometry={headGeo} material={headMat} frustumCulled={false} renderOrder={1000} />
      {ringMats.map((mat, i) => (
        <mesh key={i} ref={(el) => { rings.current[i] = el; }} geometry={ringGeo} material={mat} visible={false} frustumCulled={false} renderOrder={997 - i} />
      ))}
    </group>
  );
}
