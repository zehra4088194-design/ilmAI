'use client';
/**
 * Code-splitting helper for level scenes (Session 11).
 * Each level's heavy 3D scene lives in its own chunk; only the pure data (meta/nodes/quiz) stays in the main bundle.
 * The engine already mounts every scene inside <Suspense> + <SceneReady/> and holds the cinematic wash (with the bilingual
 * level title card) until the scene has committed, so the title card IS the loading skeleton.
 * `preloadScene(id)` warms a likely destination through LifeZoomApp's prioritized background queue.
 */
import { createElement, lazy, type ComponentType } from 'react';
import type { LevelId, SceneProps } from '../core/types';

type SceneModule = { default: ComponentType<SceneProps> };
type Loader = () => Promise<SceneModule>;
interface SceneLoad { load: Loader; promise: Promise<SceneModule> | null; ready: boolean }
const loaders = new Map<LevelId, SceneLoad>();
const resetters = new Map<LevelId, () => void>();

function loadOnce(entry: SceneLoad): Promise<SceneModule> {
  if (entry.promise) return entry.promise;
  const promise = Promise.resolve().then(entry.load);
  entry.promise = promise;
  promise.then(() => { if (entry.promise === promise) entry.ready = true; }, () => {
    if (entry.promise === promise) { entry.promise = null; entry.ready = false; }
  });
  return promise;
}

export function lazyScene(id: LevelId, load: Loader): ComponentType<SceneProps> {
  const entry: SceneLoad = { load, promise: null, ready: false };
  loaders.set(id, entry);
  let Lazy = lazy(() => loadOnce(entry));
  // React.lazy caches a rejected import. An error-boundary remount alone cannot
  // retry that promise after a temporary chunk/network failure.
  resetters.set(id, () => { entry.promise = null; entry.ready = false; Lazy = lazy(() => loadOnce(entry)); });
  const Scene = (props: SceneProps) => createElement(Lazy, props);
  Scene.displayName = `LazyScene(${id})`;
  return Scene;
}

export function retryScene(id: LevelId): void { resetters.get(id)?.(); }

export function isScenePreloaded(id: LevelId): boolean { return loaders.get(id)?.ready ?? false; }

/** The scheduler can await completion; demand rendering shares the same promise and always bypasses its queue. */
export function preloadScene(id: LevelId): Promise<boolean> {
  const entry = loaders.get(id);
  return entry ? loadOnce(entry).then(() => true, () => false) : Promise.resolve(false);
}
