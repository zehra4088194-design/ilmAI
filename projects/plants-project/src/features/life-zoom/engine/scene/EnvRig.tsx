'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { QualityTier } from '../../core/types';

/**
 * Procedural image-based lighting (no asset files): a soft "studio" environment gives every PBR material in every level
 * believable specular highlights and ambient reflections instead of flat cartoon shading. Skipped on the Low tier.
 */
export function EnvRig({ quality }: { quality: QualityTier }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    if (quality === 'low') { scene.environment = null; return; }
    const pm = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const rt = pm.fromScene(room, 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = quality === 'high' ? 0.45 : 0.32;
    room.dispose?.();
    pm.dispose();
    return () => { if (scene.environment === rt.texture) scene.environment = null; rt.dispose(); };
  }, [gl, scene, quality]);
  return null;
}
