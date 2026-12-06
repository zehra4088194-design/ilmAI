'use client';
/** Quality detection + auto/manual control. Uses only the frozen store (quality) + engine state (mode). */
import { useLZ } from '../core/store';
import type { QualityTier } from '../core/types';
import { useEngine } from './state';
import { AutoQualityGovernor } from './autoQuality';

export interface Boot { supported: boolean; tier: QualityTier; gpu: string }

let cached: Boot | null = null;

const LOW_GPU = /Mali-4|Mali-T|Mali-G(31|51|52)|Adreno \(TM\) [2-5]\d\d|Adreno [2-5]\d\d|PowerVR|SwiftShader|llvmpipe|Software|Microsoft Basic|Intel.*(HD|GMA)/i;
const HIGH_GPU = /RTX|GTX|Radeon (RX|Pro)|Apple (M\d|GPU)|Adreno \(TM\) [7-9]\d\d|Adreno [7-9]\d\d|NVIDIA|Mali-G(7|8|9)\d|Intel.*(Iris|Arc)/i;

/** Creates one throw-away context to read the GPU string and confirm WebGL support, then releases it. */
export function bootDetect(): Boot {
  if (cached) return cached;
  if (typeof window === 'undefined') return { supported: true, tier: 'medium', gpu: '' };
  let supported = false;
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (gl) {
      supported = true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) ?? '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    supported = false;
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 4;
  const cores = nav.hardwareConcurrency ?? 4;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const dpr = window.devicePixelRatio || 1;
  let score = 0;
  if (mem <= 2) score -= 2; else if (mem <= 4) score -= 0.5; else if (mem >= 8) score += 1;
  if (cores <= 4) score -= 1; else if (cores >= 8) score += 1;
  if (mobile) score -= 1;
  if (dpr >= 3 && mobile) score -= 0.5;
  if (LOW_GPU.test(gpu)) score -= 2;
  if (HIGH_GPU.test(gpu)) score += 2;
  // CPU/RAM abundance cannot compensate for a software or known low-end renderer.
  const tier: QualityTier = LOW_GPU.test(gpu) || score <= -2 ? 'low' : score >= 2 ? 'high' : 'medium';
  cached = { supported, tier, gpu };
  return cached;
}

export const DPR_RANGE: Record<QualityTier, [number, number]> = { low: [0.75, 1], medium: [1, 1.5], high: [1, 2] };

export function dprMax(tier: QualityTier): number {
  const dev = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  return Math.max(0.75, Math.min(DPR_RANGE[tier][1], dev));
}
export function dprMin(tier: QualityTier): number {
  return Math.min(DPR_RANGE[tier][0], dprMax(tier));
}

/** the last tier written by auto mode (to tell it apart from a user/other-module choice) */
let lastAuto: QualityTier | null = null;
const governor = new AutoQualityGovernor();
export const mountedAt = { t: 0 };

export function applyAuto(tier: QualityTier) {
  governor.reset();
  lastAuto = tier;
  useEngine.setState({ detected: tier, qualityMode: 'auto' });
  if (useLZ.getState().quality !== tier) useLZ.getState().setQuality(tier);
}

export type QualityChoice = 'auto' | QualityTier;
export function chooseQuality(c: QualityChoice) {
  if (c === 'auto') {
    applyAuto(useEngine.getState().detected);
    return;
  }
  lastAuto = null;
  governor.reset();
  useEngine.setState({ qualityMode: 'manual' });
  useLZ.getState().setQuality(c);
}

export function currentChoice(): QualityChoice {
  return useEngine.getState().qualityMode === 'auto' ? 'auto' : useLZ.getState().quality;
}

/** Called by the Viewport; returns the unsubscribe. Treats outside writes of `quality` as a manual choice. */
export function startQualitySync(boot: Boot): () => void {
  mountedAt.t = performance.now();
  applyAuto(boot.tier);
  return useLZ.subscribe((s, p) => {
    if (s.quality === p.quality) return;
    const eng = useEngine.getState();
    if (eng.qualityMode !== 'auto' || s.quality === lastAuto) return;
    // persisted-state rehydration right after mount: auto detection wins over the stored default
    if (performance.now() - mountedAt.t < 1500) {
      useLZ.getState().setQuality(eng.detected);
      return;
    }
    useEngine.setState({ qualityMode: 'manual' });
  });
}

const ORDER: QualityTier[] = ['low', 'medium', 'high'];
/** Auto mode only: step one tier down after sustained low fps. */
export function autoStepDown(): boolean {
  const eng = useEngine.getState();
  if (eng.qualityMode !== 'auto') return false;
  const cur = useLZ.getState().quality;
  const i = ORDER.indexOf(cur);
  if (i <= 0) return false;
  const next = ORDER[i - 1] as QualityTier;
  governor.reset();
  lastAuto = next;
  useLZ.getState().setQuality(next);
  return true;
}

/** Called with complete performance windows; manual choices and the detected device ceiling win. */
export function sampleAutoQuality(sample: { now: number; fps: number; factor: number; refreshRate: number; eligible: boolean }): boolean {
  const app = useLZ.getState(), engine = useEngine.getState();
  const next = governor.sample({ ...sample, tier: app.quality, ceiling: engine.detected,
    automatic: engine.qualityMode === 'auto', scene: app.currentLevel });
  if (!next || useEngine.getState().qualityMode !== 'auto') return false;
  lastAuto = next;
  useLZ.getState().setQuality(next);
  return true;
}
