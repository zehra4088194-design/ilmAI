'use client';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, CapsuleGeometry, Color, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, Vector3, type Group, type InstancedMesh, type Mesh } from 'three';
import { Interactive, useLZ, useSimOutputs } from '../../../engine/kit';
import { moveToView, rig, savedView, setLevelOverview, type CameraView } from '../../../engine/rig';
import { tr } from '../../../engine/transition';
import type { QualityTier, Vec3 } from '../../../core/types';
import type { Fx } from '../fx';
import { MEM_TOP } from '../layout';
import { NE, evalPath, live, newPoint, pathFor, samplePoly, step, useL08, type PathPoint } from '../sim';
import { Hit, noRay } from './geo';

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Runs the whole simulation once per frame (first child of the scene). */
export function SimDriver({ fx }: { fx: Fx }) {
  const out = useSimOutputs();
  const act = useRef(out.lightReactionActivity);
  act.current = out.lightReactionActivity;
  const reduced = useLZ((s) => s.reducedMotion);
  const rd = useRef(reduced);
  rd.current = reduced;
  useFrame((_, dt) => step({ dt: Math.min(dt, 0.05), activity: act.current, reduced: rd.current, fx }));
  return null;
}

/** cyan electrons (instanced) + a ring marking the one the Z-scheme / camera follows */
export function Electrons() {
  const core = useRef<InstancedMesh>(null);
  const halo = useRef<InstancedMesh>(null);
  const mark = useRef<Mesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const c = useMemo(() => new Color('#22d3ee'), []);
  useLayoutEffect(() => {
    for (const m of [core.current, halo.current]) if (m) for (let i = 0; i < NE; i++) m.setColorAt(i, c);
  }, [c]);
  useFrame(({ camera }) => {
    const p = pathFor(live.mode);
    for (let k = 0; k < NE; k++) {
      const pt = live.pts[k]!;
      const a = live.age[k]!;
      const fade = live.mode === 'linear' ? smooth(Math.min(1, a / 0.4)) * smooth(Math.min(1, (p.total - a) / 0.5)) : 1;
      const s = (k === 0 ? 0.11 : 0.085) * fade;
      o.position.set(pt.x, pt.y, pt.z);
      o.scale.setScalar(s);
      o.updateMatrix();
      core.current?.setMatrixAt(k, o.matrix);
      o.scale.setScalar(s * 2.8);
      o.updateMatrix();
      halo.current?.setMatrixAt(k, o.matrix);
    }
    if (core.current) core.current.instanceMatrix.needsUpdate = true;
    if (halo.current) halo.current.instanceMatrix.needsUpdate = true;
    const t = live.pts[0]!;
    if (mark.current) {
      mark.current.position.set(t.x, t.y, t.z);
      mark.current.quaternion.copy(camera.quaternion);
      mark.current.scale.setScalar(useLZ.getState().reducedMotion ? 1 : 1 + 0.12 * Math.sin(performance.now() / 220));
    }
  });
  return (
    <group>
      <instancedMesh ref={core} args={[undefined, undefined, NE]} raycast={noRay} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial color="#67e8f9" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={halo} args={[undefined, undefined, NE]} raycast={noRay} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.22} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <mesh ref={mark} raycast={noRay}>
        <torusGeometry args={[0.22, 0.014, 6, 24]} />
        <meshBasicMaterial color="#a5f3fc" transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------------- mobile carriers (PQ, PC, Fd) */
const tmp = newPoint();
const tmp2: PathPoint = newPoint();
const out3: Vec3 = [0, 0, 0];

function carrierPos(type: 'pq' | 'pc' | 'fd', k: number, time: number): boolean {
  const p = pathFor(live.mode);
  const seg = p.carrier[type];
  const age = live.age[k]!;
  const s0 = p.cum[seg - 1]!, s1 = p.cum[seg]!;
  let loaded = false;
  if (age >= s0 && age <= s1) {
    evalPath(p, age, k * 1.7, tmp);
    out3[0] = tmp.x; out3[1] = tmp.y; out3[2] = tmp.z;
    loaded = true;
  } else {
    const after = age > s1 ? age - s1 : age + p.total - s1;
    const g = Math.min(1, after / (0.45 * p.total));
    samplePoly(p.polys[seg]!, p.lens[seg]!, 1 - smooth(g), tmp2);
    out3[0] = tmp2.x + 0.07 * Math.sin(time * 0.9 + k * 2.1);
    out3[1] = tmp2.y + 0.05 * Math.sin(time * 1.3 + k);
    out3[2] = tmp2.z + 0.07 * Math.cos(time * 0.8 + k * 1.7);
  }
  return loaded;
}

function Carriers({ type, centre, color, radius, tall }: { type: 'pq' | 'pc' | 'fd'; centre: Vec3; color: string; radius: number; tall?: number }) {
  const groups = useRef<(Group | null)[]>([]);
  const meshes = useRef<(Mesh | null)[]>([]);
  const idle = useMemo(() => new MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: 0.15 }), [color]);
  const loaded = useMemo(() => new MeshStandardMaterial({ color, roughness: 0.4, emissive: '#22d3ee', emissiveIntensity: 0.65 }), [color]);
  const geo = useMemo(() => (tall ? new CapsuleGeometry(radius, tall, 4, 8) : new SphereGeometry(radius, 12, 10)), [radius, tall]);
  useEffect(() => () => { idle.dispose(); loaded.dispose(); }, [idle, loaded]);
  useEffect(() => () => { geo.dispose(); }, [geo]);
  useFrame(({ clock }) => {
    const t = useLZ.getState().reducedMotion ? 0 : clock.elapsedTime;
    for (let k = 0; k < NE; k++) {
      const ld = carrierPos(type, k, t);
      const g = groups.current[k];
      if (g) g.position.set(out3[0] - centre[0], out3[1] - centre[1], out3[2] - centre[2]);
      const m = meshes.current[k];
      if (m) {
        m.material = ld ? loaded : idle;
        if (tall) m.rotation.set(0, 0, Math.PI / 2 + 0.4 * Math.sin(t + k));
      }
    }
  });
  return (
    <>
      {Array.from({ length: NE }, (_, k) => (
        <group key={k} ref={(r) => { groups.current[k] = r; }}>
          <mesh ref={(r) => { meshes.current[k] = r; }} geometry={geo} material={idle} />
          <Hit r={0.3} />
        </group>
      ))}
    </>
  );
}

export function MobileCarriers() {
  return (
    <>
      <Interactive id="L08.plastoquinone" position={[-2.3, 0, 0.8]}>
        <Carriers type="pq" centre={[-2.3, 0, 0.8]} color="#e9d5ff" radius={0.07} tall={0.3} />
      </Interactive>
      <Interactive id="L08.plastocyanin" position={[1.2, 1.9, 0.45]}>
        <Carriers type="pc" centre={[1.2, 1.9, 0.45]} color="#60a5fa" radius={0.2} />
      </Interactive>
      <Interactive id="L08.ferredoxin" position={[4.5, -1.8, 0.5]}>
        <Carriers type="fd" centre={[4.5, -1.8, 0.5]} color="#c2410c" radius={0.16} />
      </Interactive>
    </>
  );
}

/* ---------------------------------------------------------------- pooled FX renderer */
export function FxLayer({ fx }: { fx: Fx }) {
  const ref = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const col = useMemo(() => new Color(), []);
  const q = useMemo(() => new Quaternion(), []);
  const X = useMemo(() => new Vector3(1, 0, 0), []);
  const D = useMemo(() => new Vector3(), []);
  const n = fx.n;
  useLayoutEffect(() => {
    const m = ref.current;
    if (m) for (let i = 0; i < 2 * n; i++) m.setColorAt(i, col.set('#000'));
  }, [n, col]);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    for (let i = 0; i < n; i++) {
      const live_ = fx.act[i] && fx.age[i]! >= 0;
      if (!live_) {
        o.scale.setScalar(0);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setMatrixAt(n + i, o.matrix);
        continue;
      }
      const a = fx.alpha(i);
      const sz = fx.size[i]!;
      o.position.set(fx.pos[i * 3]!, fx.pos[i * 3 + 1]!, fx.pos[i * 3 + 2]!);
      if (fx.stretch[i]! > 1) {
        D.set(fx.dir[i * 3]!, fx.dir[i * 3 + 1]!, fx.dir[i * 3 + 2]!);
        q.setFromUnitVectors(X, D);
        o.quaternion.copy(q);
      } else o.quaternion.identity();
      o.scale.set(sz * fx.stretch[i]!, sz, sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      col.setRGB(fx.col[i * 3]! * a, fx.col[i * 3 + 1]! * a, fx.col[i * 3 + 2]! * a);
      m.setColorAt(i, col);
      o.quaternion.identity();
      o.scale.setScalar(sz * 2.8);
      o.updateMatrix();
      m.setMatrixAt(n + i, o.matrix);
      const h = fx.halo[i]! * a;
      col.setRGB(fx.col[i * 3]! * h, fx.col[i * 3 + 1]! * h, fx.col[i * 3 + 2]! * h);
      m.setColorAt(n + i, col);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n * 2]} raycast={noRay} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}

/* ---------------------------------------------------------------- resident H⁺ clouds */
export function ProtonCloud({ quality }: { quality: QualityTier }) {
  const N = quality === 'low' ? 70 : quality === 'medium' ? 130 : 210;
  const M = 18;
  const lum = useRef<InstancedMesh>(null);
  const str = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const base = useMemo(() => {
    let s = 11;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const l = Array.from({ length: N }, () => [-9.3 + r() * 18.2, MEM_TOP + 0.15 + Math.pow(r(), 1.5) * 3.6, -2.8 + r() * 5.2] as Vec3);
    const st = Array.from({ length: M }, () => [-9.3 + r() * 18.2, -MEM_TOP - 0.2 - r() * 3.4, -2.8 + r() * 5.2] as Vec3);
    return { l, st };
  }, [N]);
  useFrame(({ clock }) => {
    const t = useLZ.getState().reducedMotion ? 0 : clock.elapsedTime;
    const cl = Math.round(N * Math.pow(live.L, 1.3));
    const cs = Math.round(M * (1 - 0.55 * live.L));
    const put = (m: InstancedMesh | null, pts: Vec3[], cnt: number) => {
      if (!m) return;
      m.count = cnt;
      for (let i = 0; i < cnt; i++) {
        const b = pts[i]!;
        o.position.set(b[0] + Math.sin(t * 0.7 + i) * 0.12, b[1] + Math.cos(t * 0.9 + i * 1.3) * 0.1, b[2] + Math.sin(t * 0.5 + i * 0.7) * 0.1);
        o.scale.setScalar(1);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    };
    put(lum.current, base.l, cl);
    put(str.current, base.st, cs);
  });
  const mat = <meshBasicMaterial color="#fb923c" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />;
  return (
    <group>
      <instancedMesh ref={lum} args={[undefined, undefined, N]} raycast={noRay} frustumCulled={false}>
        <sphereGeometry args={[0.045, 6, 5]} />
        {mat}
      </instancedMesh>
      <instancedMesh ref={str} args={[undefined, undefined, M]} raycast={noRay} frustumCulled={false}>
        <sphereGeometry args={[0.045, 6, 5]} />
        {mat}
      </instancedMesh>
    </group>
  );
}

/* ---------------------------------------------------------------- "Follow an electron" camera */
const NODE_OF: Record<string, string> = {
  psii: 'L08.psii', oec: 'L08.oec-water-splitting', pq: 'L08.plastoquinone', b6f: 'L08.cytochrome-b6f',
  pc: 'L08.plastocyanin', psi: 'L08.psi', fd: 'L08.ferredoxin', fnr: 'L08.fnr-nadp-reductase',
};

export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const follow = useL08((s) => s.follow);
  const home = useRef<CameraView | null>(null);
  const following = useRef(false);
  const framed = useRef(false);
  const lastNode = useRef('');
  const offset = useMemo(() => new Vector3(1.4, 0.9, 4.2), []);

  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useLayoutEffect(() => {
    // level framing: whole membrane patch (±10 u wide) regardless of screen aspect
    const d = Math.max(11, 10.5 / (Math.tan(25 * Math.PI / 180) * Math.max(0.25, aspect)));
    const view = setLevelOverview('L08', new Vector3(0, d * 0.12, d));
    if (framed.current) return;
    framed.current = true;
    if (tr.restoreVisit !== null && savedView('L08', tr.restoreVisit)) return;
    moveToView(view);
    camera.position.copy(view.position);
    rig.controlsTarget?.copy(view.target);
    rig.curDist = view.distance;
  }, [camera, aspect]);

  useFrame(() => {
    // Stage owns the camera while a scene is arriving/leaving.
    if (rig.locked) return;
    if (follow && !following.current) {
      const target = (rig.controlsTarget ?? rig.goalTarget).clone();
      home.current = { position: camera.position.clone(), target, distance: camera.position.distanceTo(target) };
      following.current = true;
    } else if (!follow && following.current) {
      following.current = false;
      if (home.current) moveToView(home.current);
      useLZ.getState().hoverNode(null);
      lastNode.current = '';
    }
    if (following.current) {
      const t = live.pts[0]!;
      rig.goalTarget.set(t.x, t.y, t.z);
      rig.goalDist = offset.length();
      rig.goalDirection.copy(offset).normalize();
      rig.homeDirection = true;
      const node = NODE_OF[live.cap.cx] ?? '';
      if (node && node !== lastNode.current) {
        lastNode.current = node;
        useLZ.getState().hoverNode(node);
      }
    }
  }, -2.5);
  return null;
}

