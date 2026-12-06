'use client';
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { tr } from '../transition';
import { MAX_PINS, PIN_FADE_FAR, PIN_FADE_NEAR, pins, type PinEntry } from './pinRegistry';

/** One pass for all labels: choose the ≤12 nearest (hover/focus always win), fade by distance, smooth opacity. Runs inside the Canvas. */
export function PinManager() {
  const camera = useThree((s) => s.camera);
  const v = useRef(new Vector3()).current;
  const dist = useRef(new Map<PinEntry, number>()).current;
  const frame = useRef(0);

  useFrame((_, dtRaw) => {
    if (pins.size === 0) { dist.clear(); return; }
    const dt = Math.min(dtRaw, 0.05);
    frame.current++;
    if (frame.current % 3 === 1) {
      // Entries leave the shared registry on unmount/label hiding. Do not retain
      // every label that has ever been visited in this persistent manager.
      dist.clear();
      const rest: PinEntry[] = [];
      let used = 0;
      const calm = tr.phase === 'idle' ? 1 : 0;
      for (const p of pins) {
        if (!p.obj) { p.target = 0; continue; }
        p.obj.getWorldPosition(v);
        const d = v.distanceTo(camera.position);
        dist.set(p, d);
        if (p.active) { p.target = calm; used++; } else rest.push(p);
      }
      rest.sort((a, b) => (dist.get(a) ?? 0) - (dist.get(b) ?? 0));
      rest.forEach((p, i) => {
        const d = dist.get(p) ?? 0;
        const fade = d <= PIN_FADE_NEAR ? 1 : Math.max(0, 1 - (d - PIN_FADE_NEAR) / (PIN_FADE_FAR - PIN_FADE_NEAR));
        p.target = i < Math.max(0, MAX_PINS - used) ? fade * calm : 0;
      });
    }
    const k = 1 - Math.exp(-dt * 9);
    for (const p of pins) {
      p.cur += (p.target - p.cur) * k;
      const el = p.el;
      if (!el) continue;
      const o = p.cur < 0.02 ? 0 : p.cur;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o === 0 ? 'hidden' : 'visible';
    }
  });
  return null;
}
