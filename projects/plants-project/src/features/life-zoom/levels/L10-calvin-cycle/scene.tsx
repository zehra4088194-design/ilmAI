'use client';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { SceneControls } from '../../exploration/SceneControls';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import { useLZ, useSimOutputs } from '../../engine/kit';
import { focusOnNode } from '../../engine/rig';
import { resolveNodeView } from '../../exploration/selectors';
import { useExplore } from '../../exploration/state';
import type { SceneProps } from '../../core/types';
import { useCycle } from './cycleStore';
import { MODE_XFORM, POS, RING } from './layout';
import { MODE, RT, clamp01 } from './rt';
import { disposeMoleculeTier } from './molGeometry';
import { C4Extra } from './parts/C4Extra';
import { CamExtra } from './parts/CamExtra';
import { AtpMarker, CenterLabel, NadphMarker, Pools, RegenBlob, RingTrack } from './parts/Cycle';
import { Outputs, Envelope } from './parts/Outputs';
import { Co2Cloud, GasStreams, Photorespiration } from './parts/Photoresp';
import { Rubisco } from './parts/Rubisco';
import { EnergyStreams, StepCarriers, Thylakoids } from './parts/Supply';
import { Tag } from './parts/Tag';
import { Overlay } from './ui/Overlay';

/** Writes the simulation into the shared RT object once per render (read by parts inside useFrame). */
function useRates() {
  const out = useSimOutputs();
  const type = useLZ((s) => s.sim.plantType);
  const reduced = useLZ((s) => s.reducedMotion);
  RT.type = type;
  RT.night = out.isNight;
  RT.reduced = reduced;
  RT.S = out.stomatalOpenness;
  RT.L = out.lightReactionActivity;
  RT.frac = out.photorespirationFrac;
  // CAM: no light reactions at night → cycle idle; by day it runs on CO₂ released from malate behind closed stomata.
  RT.T = type === 'cam' ? (out.isNight ? 0 : clamp01(out.lightReactionActivity * 0.9)) : out.calvinTurnover;
  RT.v = clamp01(out.photorespirationFrac * (type === 'c4' ? 2 : 3.2)) * clamp01(RT.T * 4);
  RT.co2 = type === 'c3' ? out.stomatalOpenness * clamp01(RT.T * 2.5) : type === 'c4' ? clamp01(RT.T * 2.5) * (0.4 + 0.6 * out.stomatalOpenness) : clamp01(RT.T * 2.5);
}

/** advances the live loop / autoplay */
function Ticker() {
  const acc = useRef(0);
  const lastStep = useRef(useCycle.getState().changedAt);
  useFrame((_, dt) => {
    const st = useCycle.getState();
    if (lastStep.current !== st.changedAt) { acc.current = 0; lastStep.current = st.changedAt; }
    let interval: number;
    if (st.mode === 'live') {
      if (RT.T < 0.04) { acc.current = 0; return; }
      interval = (RT.reduced ? 5 : 2.4) / (0.35 + RT.T * 1.3);
    } else if (st.playing) interval = 2.8 / st.speed;
    else { acc.current = 0; return; }
    acc.current += dt;
    if (acc.current >= interval) {
      acc.current = 0;
      if (st.mode === 'live') st.advanceLive(); else st.next();
    }
  });
  return null;
}

/** damps the C3 / C4 / CAM blend weights toward the selected plant type */
function explicitModeTarget(): string | null {
  const id = useLZ.getState().focusedNode;
  return id && resolveNodeView(id, useExplore.getState())?.plantType === RT.type ? id : null;
}

function ModeDriver() {
  const previous = useRef(RT.type);
  useLayoutEffect(() => {
    for (const k of ['c3', 'c4', 'cam'] as const) MODE[k] = RT.type === k ? 1 : 0;
  }, []);
  useFrame((_, dt) => {
    const reveal = previous.current !== RT.type && explicitModeTarget();
    previous.current = RT.type;
    const lam = RT.reduced ? 60 : 2.2;
    for (const k of ['c3', 'c4', 'cam'] as const) MODE[k] = reveal ? (RT.type === k ? 1 : 0) : MathUtils.damp(MODE[k], RT.type === k ? 1 : 0, lam, dt);
  });
  return null;
}

/** the whole chloroplast (ring, thylakoids, outputs…) moves/shrinks into the bundle-sheath cell or CAM cell */
function Chloroplast({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null);
  const st = useRef<{ x: number; y: number; s: number }>({ ...MODE_XFORM[RT.type] });
  const previous = useRef(RT.type);
  const refocus = useRef<{ id: string; frames: number } | null>(null);
  useFrame((_, dt) => {
    const t = MODE_XFORM[RT.type];
    const lam = RT.reduced ? 60 : 2.4;
    const c = st.current;
    if (previous.current !== RT.type) {
      previous.current = RT.type;
      const id = explicitModeTarget();
      if (id) { Object.assign(c, t); refocus.current = { id, frames: 2 }; }
    }
    c.x = MathUtils.damp(c.x, t.x, lam, dt);
    c.y = MathUtils.damp(c.y, t.y, lam, dt);
    c.s = MathUtils.damp(c.s, t.s, lam, dt);
    if (g.current) {
      g.current.position.set(c.x + (1 - c.s) * RING.cx, c.y + (1 - c.s) * RING.cy, 0);
      g.current.scale.setScalar(c.s);
    }
    if (refocus.current && --refocus.current.frames <= 0) {
      if (useLZ.getState().focusedNode === refocus.current.id) focusOnNode(refocus.current.id);
      refocus.current = null;
    }
  });
  return <group ref={g}>{children}</group>;
}

/** scales a sub-group to nothing (about its own pivot) when the weight falls — used for C3-only detail */
function Shrink({ pivot, weight, children }: { pivot: [number, number, number]; weight: () => number; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(() => {
    const s = Math.max(0.0001, weight());
    if (g.current) { g.current.scale.setScalar(s); g.current.visible = s > 0.02; }
  });
  return (
    <group position={pivot} ref={g}>
      <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{children}</group>
    </group>
  );
}

/** keeps the whole diagram inside the viewport for any aspect ratio (camera distance 9, fov 50) */
function Fit({ children }: { children: ReactNode }) {
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  const h = 2 * 9 * Math.tan((25 * Math.PI) / 180);
  const W = aspect >= 1.1 ? 18 : MathUtils.lerp(11, 18, clamp01((aspect - 0.6) / 0.5));
  const s = Math.min(1, (h * 0.95) / 11.4, (h * aspect * 0.95) / W);
  return <group scale={s} position={[-1 * s, -0.2 * s, 0]}>{children}</group>;
}

export function Scene({ quality }: SceneProps) {
  useRates();
  useEffect(() => () => { disposeMoleculeTier(quality); }, [quality]);
  return (
    <group>
      <Ticker />
      <ModeDriver />
      <Fit>
        <Chloroplast>
          <Envelope />
          <RingTrack />
          <Pools />
          <AtpMarker />
          <NadphMarker />
          <RegenBlob />
          <Rubisco />
          <Tag position={[POS.rubisco[0] + 0.1, POS.rubisco[1] + 1.35, 0]} only="c3" tone="teal">RuBisCO · L₈S₈ · ≈ 550 kDa</Tag>
          <CenterLabel />
          <Thylakoids />
          <EnergyStreams />
          <StepCarriers />
          <GasStreams />
          <Co2Cloud />
          <Shrink pivot={[6, 2.5, 0]} weight={() => MODE.c3}><Photorespiration /></Shrink>
          <Shrink pivot={[1, -4.4, 0]} weight={() => MODE.c3}><Outputs /></Shrink>
        </Chloroplast>
        <C4Extra />
        <CamExtra />
      </Fit>
      <SceneControls>
        <Overlay />
      </SceneControls>
    </group>
  );
}
