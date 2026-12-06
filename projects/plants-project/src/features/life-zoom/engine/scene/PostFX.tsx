'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector2 } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { QualityTier } from '../../core/types';

/**
 * Cinematic glow (soft bloom on the brightest light/particle pixels) — High tier only, so mid-range phones never pay for it.
 * Takes over the render call (priority 1) with MSAA render targets; tone mapping/sRGB are applied by OutputPass.
 */
export function PostFX({ quality }: { quality: QualityTier }) {
  return quality === 'high' ? <Bloom /> : null;
}

function Bloom() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const ratio = useRef(0);
  const composer = useMemo(() => {
    const c = new EffectComposer(gl);
    c.renderTarget1.samples = 4;
    c.renderTarget2.samples = 4;
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.2, 0.45, 0.9));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);

  useEffect(() => { composer.setSize(size.width, size.height); ratio.current = 0; }, [composer, size.width, size.height]);
  useEffect(() => () => {
    // EffectComposer only releases its own ping-pong targets/copy pass. Bloom and
    // OutputPass own additional targets/materials which otherwise survive every
    // High → Low toggle and Canvas recovery.
    composer.passes.forEach((pass) => pass.dispose());
    composer.dispose();
  }, [composer]);

  useFrame(() => {
    const r = gl.getPixelRatio();
    if (r !== ratio.current) { ratio.current = r; composer.setPixelRatio(r); composer.setSize(size.width, size.height); }
    composer.render();
  }, 1);
  return null;
}
