'use client';
import { Component, Suspense, useEffect, useRef, useState, type CSSProperties, type ErrorInfo, type ReactNode } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import { getLevel } from '../core/registry';
import { PANELS } from '../modules';
import { useLZ } from '../core/store';
import type { LevelId, NodeId } from '../core/types';
import { useViewportInput } from './input';
import { GlLost, LevelError, LiveRegion, TitleCard, WebGLUnsupported, ZoomRing } from './overlays';
import { bootDetect, dprMax, startQualitySync } from './quality';
import { returnVisitIndex, rig } from './rig';
import { EnvRig } from './scene/EnvRig';
import { PostFX } from './scene/PostFX';
import { Ambient } from './scene/Ambient';
import { CameraRig } from './scene/CameraRig';
import { DebugProbe, PerfRig, SceneBoundary } from './scene/Probes';
import { SceneHost, SceneReady, Stage } from './scene/Stage';
import { ThemeRig } from './scene/ThemeRig';
import { PinManager } from './kit/PinManager';
import { LzStyles } from './hud/styles';
import { S } from './strings';
import { useEngine } from './state';
import { beginTransition, startIntro, tr } from './transition';
import { tx } from '../core/i18n';

/** catches fatal Canvas/WebGL creation errors → bilingual fallback instead of a white screen */
class CanvasFence extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[life-zoom] canvas failed', e, info.componentStack);
  }
  render() { return this.state.failed ? <WebGLUnsupported /> : this.props.children; }
}

function CanvasPanels() {
  const panels = PANELS.filter((p) => p.slot === 'canvas');
  return (
    <>
      {panels.map((p) => (
        <SceneBoundary key={p.id} onCatch={() => undefined}><Suspense fallback={null}><p.Component /></Suspense></SceneBoundary>
      ))}
    </>
  );
}

/**
 * The 3D view. One persistent <Canvas>; level scenes are mounted/unmounted inside it behind the cinematic wash.
 * Owns: transitions, navigation input, quality/DPR, tab-visibility pause, WebGL-lost recovery, per-level error fallback.
 */
export function Viewport() {
  const levelId = useLZ((s) => s.currentLevel);
  const transitionKey = useLZ((s) => s.transitionKey);
  const quality = useLZ((s) => s.quality);
  const lang = useLZ((s) => s.lang);
  const sceneEpoch = useEngine((s) => s.sceneEpoch);
  const canvasEpoch = useEngine((s) => s.canvasEpoch);
  const dpr = useEngine((s) => s.dpr);

  const [boot] = useState(() => bootDetect());
  const [aa] = useState(() => boot.tier !== 'low');
  const [initial] = useState(() => {
    startIntro(useLZ.getState().currentLevel, useLZ.getState().reducedMotion);
    const l = getLevel(useLZ.getState().currentLevel);
    return { sky: l?.theme.sky ?? '#020617', accent: l?.theme.accent ?? '#2dd4bf' };
  });
  const [shown, setShown] = useState<LevelId>(levelId);
  const [visitEpoch, setVisitEpoch] = useState(0);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<NodeId | null>(null);
  const lastKey = useRef(transitionKey);
  const lastNavigation = useRef({ history: [...useLZ.getState().history] });
  useViewportInput(rootRef, boxRef);

  // mount: quality auto-detection, initial DPR, swap callback, visibility pause
  useEffect(() => {
    const stop = startQualitySync(boot);
    rig.locked = tr.phase !== 'idle';
    useEngine.setState({ dpr: dprMax(useLZ.getState().quality), transitioning: tr.phase !== 'idle', titleLevel: useLZ.getState().currentLevel });
    tr.onSwap = () => {
      setShown(useLZ.getState().currentLevel);
      // A breadcrumb can return to an earlier specimen at the same level.
      // Remount that visit so its SceneReady effect releases the transition.
      setVisitEpoch((epoch) => epoch + 1);
      useEngine.setState({ levelError: null });
    };
    const vis = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', vis);
    vis();
    setMounted(true);
    return () => { stop(); document.removeEventListener('visibilitychange', vis); tr.onSwap = null; rig.locked = false; };
  }, [boot]);

  // tier change → reset adaptive DPR ceiling
  useEffect(() => { useEngine.setState({ dpr: dprMax(quality) }); }, [quality]);

  // remember the last focused node (the store clears focus when the level changes)
  useEffect(() => useLZ.subscribe((s, p) => {
    if (s.currentLevel === p.currentLevel && s.focusedNode) lastFocus.current = s.focusedNode;
  }), []);

  // transitionKey → cinematic transition
  useEffect(() => {
    if (lastKey.current === transitionKey) return;
    lastKey.current = transitionKey;
    const s = useLZ.getState();
    const previous = lastNavigation.current;
    const restoreVisit = returnVisitIndex(previous, s);
    lastNavigation.current = { history: [...s.history] };
    if (s.currentLevel === shownRef.current && tr.phase === 'idle' && restoreVisit === null) return;
    beginTransition({
      from: shownRef.current,
      to: s.currentLevel,
      dir: s.direction ?? 'jump',
      reduced: s.reducedMotion,
      lastFocus: lastFocus.current,
      low: s.quality === 'low',
      fromVisit: previous.history.length,
      restoreVisit,
    });
    lastFocus.current = null;
  }, [transitionKey]);

  const level = getLevel(shown);
  const Scene = level?.Scene;

  const onCreated = ({ gl }: RootState) => {
    gl.toneMapping = ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    const c = gl.domElement;
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); useEngine.setState({ webgl: 'lost' }); });
    c.addEventListener('webglcontextrestored', () => useEngine.setState({ webgl: 'ok' }));
  };
  const onMissed = () => {
    if (performance.now() - rig.dblAt < 600 || rig.locked) return;
    const s = useLZ.getState();
    if (s.focusedNode) s.focusNode(null);
    if (useEngine.getState().kbNode) useEngine.setState({ kbNode: null });
  };

  const [debug, setDebug] = useState(false);
  useEffect(() => { setDebug(new URLSearchParams(window.location.search).get('debug') === '1'); }, []);

  const washStyle = {
    opacity: 1, visibility: 'visible', '--wash-sky': initial.sky, '--wash-glow': initial.accent, '--r': '220%', '--x': '50%', '--y': '50%',
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      role="application"
      aria-roledescription="3D scene"
      aria-label={tx(S.sceneLabel, lang)}
      lang={lang}
      className="lz-viewport absolute inset-0 z-0 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-300/80"
      style={{ background: initial.sky }}
    >
      <LzStyles />
      <div ref={(el) => { boxRef.current = el; tr.boxEl = el; }} className="absolute inset-0 touch-none">
        {boot.supported && mounted && (
          <CanvasFence>
            <Canvas
              key={canvasEpoch}
              frameloop={visible ? 'always' : 'never'}
              dpr={dpr}
              camera={{ position: [0, 1.5, 9], fov: 50, near: 0.05, far: 220 }}
              gl={{ antialias: aa, alpha: false, stencil: false, powerPreference: 'high-performance' }}
              onCreated={onCreated}
              onPointerMissed={onMissed}
            >
              <ThemeRig />
              <Ambient quality={quality} />
              <EnvRig quality={quality} />
              <PostFX quality={quality} />
              <Stage>
                <SceneBoundary key={`${shown}:${sceneEpoch}:${visitEpoch}`} levelId={shown}>
                  <SceneHost>
                    <Suspense fallback={null}>
                      {Scene ? <Scene quality={quality} /> : null}
                      <SceneReady levelId={shown} />
                    </Suspense>
                  </SceneHost>
                </SceneBoundary>
              </Stage>
              <CanvasPanels />
              <CameraRig />
              <PinManager />
              <PerfRig />
              {debug && <DebugProbe />}
            </Canvas>
          </CanvasFence>
        )}
      </div>
      {!boot.supported && <WebGLUnsupported />}
 <canvas ref={(el) => { tr.ghostEl = el; }} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" style={{ opacity: 0, visibility: 'hidden', willChange: 'transform, opacity' }} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 46%, transparent 52%, rgba(2,6,23,0.38) 100%)' }} />
      <div ref={(el) => { tr.washEl = el; }} className="lz-wash" style={washStyle} aria-hidden />
      <TitleCard />
      <ZoomRing />
      <LevelError />
      <GlLost />
      <LiveRegion />
    </div>
  );
}
