'use client';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { addAfterEffect, useFrame, useThree } from '@react-three/fiber';
import type { Group, PerspectiveCamera } from 'three';
import { disposeTree } from '../fx';
import { captureGhost, tickTransition, tr } from '../transition';
import { useEngine } from '../state';
import type { LevelId } from '../../core/types';

/**
 * Persistent root for the level scene. Drives the transition state machine and applies the scene grow/shrink
 * (scale about a pivot) during zoom transitions.
 */
export function Stage({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;

  const glEl = useThree((s) => s.gl.domElement);
  useEffect(() => { tr.camera = camera; return () => { if (tr.camera === camera) tr.camera = null; }; }, [camera]);
  // S11: keep the freshest rendered frame for the cross-dissolve (runs right after each render, only does work during a transition)
  useEffect(() => {
    tr.glCanvas = glEl;
    const off = addAfterEffect(() => { captureGhost(); });
    return () => { off(); if (tr.glCanvas === glEl) tr.glCanvas = null; };
  }, [glEl]);

  useFrame((_, dt) => {
    tickTransition(dt);
    const G = g.current;
    if (!G) return;
    G.scale.setScalar(tr.sceneScale);
    G.position.copy(tr.scenePos);
  }, -3);

  return <group ref={g}>{children}</group>;
}

/**
 * One mounted level (keyed by level id + epoch). When it unmounts, everything the scene created
 * (geometries, materials, and textures made outside JSX) is released — no GPU growth after repeated zooming.
 */
export function SceneHost({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null);
  const gl = useThree((s) => s.gl);
  // S11: LAYOUT-effect cleanup. A passive-effect cleanup runs after React/R3F has already detached the children, so
  // disposeTree() traversed an empty group and every manually-built geometry leaked (≈11 per L02 visit). The layout
  // cleanup runs while the scene graph is still intact.
  useLayoutEffect(() => {
    const root = g.current;
    return () => { disposeTree(root); gl.renderLists.dispose(); };
  }, [gl]);
  return <group ref={g}>{children}</group>;
}

/** Fires when its sibling scene has committed (effects inside a suspended boundary don't run until it resolves). */
export function SceneReady({ levelId }: { levelId: LevelId }) {
  useEffect(() => { tr.ready = true; useEngine.setState({ renderedLevel: levelId }); }, [levelId]);
  return null;
}
