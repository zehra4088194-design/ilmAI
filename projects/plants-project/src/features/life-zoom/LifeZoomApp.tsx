'use client';
import { useEffect, useRef, useState } from 'react';
import { HostContext } from './core/host';
import { getLevel, getNode, registerLevels } from './core/registry';
import { applyInitialView } from './core/initialView';
import { createHostProgressCoordinator } from './core/hostSync';
import { useExplore } from './exploration/state';
import { getProgressResetGeneration, useLZ } from './core/store';
import type { AnalyticsEvent, IlmAiHost, LevelId, NodeId } from './core/types';
import { LEVELS } from './levels';
import { isScenePreloaded, preloadScene } from './levels/lazyScene';
import { Hud, Viewport } from './engine';
import { rig } from './engine/rig';
import { useEngine } from './engine/state';
import { planScenePreloads, ScenePreloadQueue, scenePreloadPolicy, type PreloadConnection } from './engine/scenePreload';

registerLevels(LEVELS);
const EMPTY_HOST: IlmAiHost = {};

export interface LifeZoomAppProps {
  host?: IlmAiHost;
  className?: string;
  /** Open this existing level and build its actual route history. */
  initialLevel?: LevelId | string | null;
  /** Focus an existing node once its scene has committed. Implies its level when initialLevel is omitted. */
  initialNode?: NodeId | null;
}

export function LifeZoomApp({ host = EMPTY_HOST, className = '', initialLevel = null, initialNode = null }: LifeZoomAppProps) {
  const hostRef = useRef(host);
  hostRef.current = host;
  // Synchronous local hydration precedes child effects, preventing startup quality detection from overwriting progress.
  const [focusAfter] = useState(() => {
    if (typeof window !== 'undefined') void useLZ.persist.rehydrate();
    return applyInitialView(initialLevel, initialNode);
  });

  const [progressSync] = useState(() => createHostProgressCoordinator({
    scope: useLZ,
    get: () => useLZ.getState().progress,
    apply: (progress) => useLZ.getState().applyProgress(progress),
    resetGeneration: getProgressResetGeneration,
    subscribe: (listener) => useLZ.subscribe((state, previous) => { if (state.progress !== previous.progress) listener(state.progress, previous.progress); }),
  }));
  useEffect(() => { progressSync.setHost(host); }, [progressSync, host, host.user?.id, host.loadProgress, host.saveProgress]);
  useEffect(() => {
    progressSync.start();
    const flush = () => progressSync.flush();
    const hide = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => {
      progressSync.stop();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [progressSync]);

  useEffect(() => {
    useLZ.getState().setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (new URLSearchParams(window.location.search).get('debug') === '1') {
      Object.assign(window, { __lz: useLZ, __explore: useExplore, __lzRig: rig, __lzEngine: useEngine });
    }
    const emit = (event: AnalyticsEvent) => { try { hostRef.current.onEvent?.(event); } catch { /* Analytics cannot interrupt exploration. */ } };
    const unsub = useLZ.subscribe((state, previous) => {
      if (state.currentLevel !== previous.currentLevel) emit({ t: 'level_enter', levelId: state.currentLevel });
      if (state.focusedNode && state.focusedNode !== previous.focusedNode) emit({ t: 'node_focus', nodeId: state.focusedNode });
    });
    const original = useLZ.getState().zoomIntoNode;
    const wrapped = (id: NodeId) => { if (getNode(id)?.zoomTo) emit({ t: 'node_zoom', nodeId: id }); original(id); };
    useLZ.setState({ zoomIntoNode: wrapped });

    const connection = (navigator as Navigator & { connection?: PreloadConnection & EventTarget }).connection;
    const preload = new ScenePreloadQueue({
      load: preloadScene,
      loaded: isScenePreloaded,
      policy: () => {
        const engine = useEngine.getState();
        const ready = engine.renderedLevel === useLZ.getState().currentLevel && !engine.transitioning && engine.webgl === 'ok';
        return scenePreloadPolicy(connection, !document.hidden, navigator.onLine !== false, ready);
      },
      schedule: (run, intent) => {
        // A short hover dwell avoids downloading every object crossed while orbiting.
        if (intent) { const id = window.setTimeout(run, 180); return () => window.clearTimeout(id); }
        if (typeof window.requestIdleCallback === 'function') {
          const id = window.requestIdleCallback(run, { timeout: 2500 });
          return () => window.cancelIdleCallback(id);
        }
        const id = window.setTimeout(run, 800);
        return () => window.clearTimeout(id);
      },
    });
    const warm = () => {
      const state = useLZ.getState();
      preload.update(state.currentLevel, planScenePreloads(getLevel(state.currentLevel), state.history, state.hoveredNode, state.focusedNode));
    };
    const availability = () => preload.refresh();
    const network = () => preload.refresh(true);
    warm();
    const unsubWarm = useLZ.subscribe((state, previous) => {
      if (state.currentLevel !== previous.currentLevel || state.hoveredNode !== previous.hoveredNode
          || state.focusedNode !== previous.focusedNode || state.history !== previous.history) warm();
    });
    const unsubEngine = useEngine.subscribe((state, previous) => {
      if (state.transitioning !== previous.transitioning || state.renderedLevel !== previous.renderedLevel || state.webgl !== previous.webgl) availability();
    });
    document.addEventListener('visibilitychange', availability);
    window.addEventListener('online', network); window.addEventListener('offline', network);
    connection?.addEventListener?.('change', network);
    return () => {
      unsub(); unsubWarm(); unsubEngine(); preload.dispose();
      document.removeEventListener('visibilitychange', availability);
      window.removeEventListener('online', network); window.removeEventListener('offline', network);
      connection?.removeEventListener?.('change', network);
      if (useLZ.getState().zoomIntoNode === wrapped) useLZ.setState({ zoomIntoNode: original });
    };
  }, []);

  useEffect(() => {
    if (!focusAfter) return;
    const target = useLZ.getState().currentLevel;
    let done = false;
    const focus = () => {
      if (done) return;
      if (useLZ.getState().currentLevel !== target) { done = true; return; }
      const engine = useEngine.getState();
      if (engine.renderedLevel !== target || engine.transitioning || rig.locked) return;
      done = true;
      useLZ.getState().focusNode(focusAfter);
    };
    const offEngine = useEngine.subscribe(focus);
    const offLevel = useLZ.subscribe((state, previous) => { if (state.currentLevel !== previous.currentLevel) focus(); });
    focus();
    return () => { done = true; offEngine(); offLevel(); };
  }, [focusAfter]);

  return <HostContext.Provider value={host}>
    <div className={`relative h-dvh w-full overflow-hidden bg-slate-950 ${className}`}>
      <Viewport /><Hud />
    </div>
  </HostContext.Provider>;
}
