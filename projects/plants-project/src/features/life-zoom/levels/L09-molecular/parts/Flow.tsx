'use client';
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, Color, Object3D, Quaternion, Vector3, type InstancedMesh } from 'three';
import { useLZ, useSimOutputs } from '../../../engine/kit';
import { moveToView, rig, savedView, setLevelOverview } from '../../../engine/rig';
import { tr } from '../../../engine/transition';
import type { Vec3 } from '../../../core/types';
import type { Fx } from '../fx';
import { P } from '../layout';
import { step, useL09 } from '../sim';
import { noRay } from './util';

export function SimDriver({ fx }: { fx: Fx }) {
  const out = useSimOutputs();
  const act = useRef(out.lightReactionActivity);
  act.current = out.lightReactionActivity;
  const lam = useLZ((s) => s.sim.wavelengthNm);
  const lr = useRef(lam);
  lr.current = lam;
  const reduced = useLZ((s) => s.reducedMotion);
  const rd = useRef(reduced);
  rd.current = reduced;
  useFrame((_, dt) => {
    step(Math.min(dt, 0.05), { activity: act.current, reduced: rd.current, fx, lambda: lr.current });
  });
  return null;
}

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
      if (!(fx.act[i] && fx.age[i]! >= 0)) {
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
        o.quaternion.copy(q.setFromUnitVectors(X, D));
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

/** [look-at target, distance factor] for each camera preset (factor × level-fit distance) */
const mid = (a: Vec3, b: Vec3): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0];
export const VIEWS: Record<string, { at: Vec3; f: number }> = {
  all: { at: [0, 0, 0], f: 1 },
  light: { at: [P.hero[0] + 5, P.hero[1] + 1.5, 0], f: 0.52 },
  psii: { at: [P.oec[0] + 0.4, (P.oec[1] + P.pheo[1]) / 2 + 0.6, 0], f: 0.55 },
  psi: { at: [mid(P.p700A, P.fes)[0] - 1.5, mid(P.p700A, P.nadp)[1], 0], f: 0.62 },
};

export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const view = useL09((s) => s.view);
  const base = useMemo(() => Math.max(26, 14 / (Math.tan(25 * Math.PI / 180) * Math.max(0.25, aspect)), 10.8 / Math.tan(25 * Math.PI / 180)), [aspect]);
  const first = useRef(true);
  const pending = useRef(false);
  const previousView = useRef(view);
  useLayoutEffect(() => {
    const overview = setLevelOverview('L09', new Vector3(0, base * 0.06, base));
    if (first.current) {
      first.current = false;
      if (tr.restoreVisit !== null && savedView('L09', tr.restoreVisit)) return;
      moveToView(overview);
      camera.position.copy(overview.position);
      rig.controlsTarget?.copy(overview.target);
      rig.curDist = overview.distance;
    } else if (previousView.current !== view) pending.current = true;
    previousView.current = view;
  }, [view, base, camera]);
  useFrame(() => {
    if (!pending.current || rig.locked) return;
    pending.current = false;
    const v = VIEWS[view] ?? VIEWS.all!;
    const target = new Vector3(...v.at);
    const position = target.clone().add(new Vector3(0, base * 0.06 * v.f, base * v.f));
    moveToView({ target, position, distance: position.distanceTo(target) });
  }, -2.5);
  return null;
}
