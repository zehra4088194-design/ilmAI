'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

export interface CaptureDetail {
  requestId?: string;
  /** optional direct callback (alternative to listening for `lifezoom:captured`) */
  respond?: (r: CaptureResult) => void;
}
export interface CaptureResult { requestId?: string; dataUrl: string | null; width: number; height: number; error?: string }

/** Slot 'canvas': answers `lifezoom:capture` by rendering one frame and returning the canvas as a PNG data URL. */
export function CaptureBridge() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const onCapture = (ev: Event) => {
      const d = ((ev as CustomEvent<CaptureDetail>).detail ?? {}) as CaptureDetail;
      let res: CaptureResult;
      try {
        gl.render(scene, camera); // draw immediately so the drawing buffer is valid for toDataURL in the same task
        const c = gl.domElement;
        res = { requestId: d.requestId, dataUrl: c.toDataURL('image/png'), width: c.width, height: c.height };
      } catch (e) {
        res = { requestId: d.requestId, dataUrl: null, width: 0, height: 0, error: e instanceof Error ? e.message : 'capture failed' };
      }
      d.respond?.(res);
      window.dispatchEvent(new CustomEvent<CaptureResult>('lifezoom:captured', { detail: res }));
    };
    window.addEventListener('lifezoom:capture', onCapture);
    return () => window.removeEventListener('lifezoom:capture', onCapture);
  }, [gl, scene, camera]);
  return null;
}
