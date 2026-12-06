'use client';
import { Component, useRef, type ErrorInfo, type ReactNode } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { LevelId } from '../../core/types';
import { useLZ } from '../../core/store';
import { dprMax, dprMin, sampleAutoQuality } from '../quality';
import { frameRateBounds } from '../autoQuality';
import { tr } from '../transition';
import { useEngine } from '../state';

/** Resolution adapts first; geometry recovers only after sustained measured headroom. */
export function PerfRig() {
  const eligible = () => {
    const engine = useEngine.getState();
    return !document.hidden && !engine.transitioning && !engine.levelError && engine.webgl === 'ok' && !useLZ.getState().openModal;
  };
  const sample = ({ factor, fps, refreshrate, averages }: { factor: number; fps: number; refreshrate: number; averages: number[] }) => {
    sampleAutoQuality({ factor, fps: averages.length ? averages.reduce((a, b) => a + b, 0) / averages.length : fps,
      refreshRate: refreshrate, now: performance.now(), eligible: eligible() });
  };
  return (
    <PerformanceMonitor
      ms={300}
      iterations={8}
      bounds={frameRateBounds}
      onIncline={sample}
      onDecline={sample}
      onChange={({ factor }) => {
        if (!eligible()) return;
        const tier = useLZ.getState().quality;
        const lo = dprMin(tier), hi = dprMax(tier);
        const dpr = Math.round((lo + (hi - lo) * factor) * 20) / 20;
        if (useEngine.getState().dpr !== dpr) useEngine.setState({ dpr });
      }}
    />
  );
}

/** ?debug=1 — publishes FPS / draw calls / triangles / GPU memory counters twice a second. */
export function DebugProbe() {
  const gl = useThree((s) => s.gl);
  const acc = useRef({ t: 0, f: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    a.t += dt; a.f++;
    if (a.t < 0.5) return;
    const info = gl.info;
    useEngine.setState({
      debug: { fps: Math.round(a.f / a.t), calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures, dpr: Math.round(gl.getPixelRatio() * 100) / 100 },
    });
    a.t = 0; a.f = 0;
  });
  return null;
}

interface BProps { children: ReactNode; levelId?: LevelId; onCatch?: (msg: string) => void }
interface BState { failed: boolean }
/** Error boundary that lives INSIDE the Canvas (renders nothing; the DOM layer shows the friendly bilingual fallback). */
export class SceneBoundary extends Component<BProps, BState> {
  state: BState = { failed: false };
  static getDerivedStateFromError(): BState { return { failed: true }; }
  componentDidCatch(err: unknown, info: ErrorInfo) {
    const msg = err instanceof Error ? err.message : String(err);
    tr.ready = true; // never keep the transition waiting for a scene that failed
    if (this.props.onCatch) this.props.onCatch(msg);
    else if (this.props.levelId) useEngine.setState({ levelError: { levelId: this.props.levelId, message: msg } });
    // eslint-disable-next-line no-console
    console.error('[life-zoom] scene error', err, info.componentStack);
  }
  render() { return this.state.failed ? null : this.props.children; }
}
