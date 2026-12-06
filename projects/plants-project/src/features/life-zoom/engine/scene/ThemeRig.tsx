'use client';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, Fog, type DirectionalLight, type HemisphereLight } from 'three';
import { getLevel } from '../../core/registry';
import { useLZ } from '../../core/store';

/**
 * Tone-mapped background + subtle fog from meta.theme, plus one consistent lighting rig for every level.
 * Colours follow the TARGET level and ease toward it, so the theme blends smoothly through a zoom transition.
 */
export function ThemeRig() {
  const scene = useThree((s) => s.scene);
  const hemi = useRef<HemisphereLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const initial = useMemo(() => {
    const l = getLevel(useLZ.getState().currentLevel);
    return { sky: l?.theme.sky ?? '#020617', fog: l?.theme.fog ?? l?.theme.sky ?? '#020617', accent: l?.theme.accent ?? '#2dd4bf' };
  }, []);
  const tgt = useMemo(() => ({ id: '', sky: new Color(initial.sky), fog: new Color(initial.fog), accent: new Color(initial.accent), tint: new Color(), daylight: new Color('#dcebf7') }), [initial]);

  useFrame((_, dt) => {
    const id = useLZ.getState().currentLevel;
    if (id !== tgt.id) {
      const l = getLevel(id);
      if (l) { tgt.id = id; tgt.sky.set(l.theme.sky); tgt.fog.set(l.theme.fog ?? l.theme.sky); tgt.accent.set(l.theme.accent); }
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3.5);
    if (scene.background instanceof Color) scene.background.lerp(tgt.sky, k);
    if (scene.fog instanceof Fog) scene.fog.color.lerp(tgt.fog, k);
    rim.current?.color.lerp(tgt.accent, k);
    // Keep a neutral fill even in a dark scene: the sky is a backdrop, not the
    // colour of the specimen. A light accent tint retains each level's mood
    // without turning the shaded side of every organelle muddy green/purple.
    if (hemi.current) { tgt.tint.copy(tgt.daylight).lerp(tgt.accent, 0.12); hemi.current.color.lerp(tgt.tint, k); }
  });

  return (
    <>
      <color attach="background" args={[initial.sky]} />
      <fog attach="fog" args={[initial.fog, 26, 85]} />
      <hemisphereLight ref={hemi} args={['#dcebf7', '#182539', 0.5]} />
      <ambientLight intensity={0.16} />
      <directionalLight position={[6, 9, 6]} intensity={1.4} color="#fff4e0" />
      <directionalLight ref={rim} position={[-7, 3, -9]} intensity={0.65} color={initial.accent} />
      <directionalLight position={[-5, -3, 5]} intensity={0.3} color="#bdcffa" />
    </>
  );
}
