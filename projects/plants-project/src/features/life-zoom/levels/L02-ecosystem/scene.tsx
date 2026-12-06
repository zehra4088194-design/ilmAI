'use client';
import type { SceneProps } from '../../core/types';
import { Fit } from '../L01-sun-earth/shared';
import { SkyDome, SunOrb, Shafts, useSkyLights } from './sky';
import { Forest, GroundBlock, Grass, Hills, Mushrooms, River, Sky2Water } from './landscape';
import { EnergyFlow, Flows, GasMarkers, GrassHit, HeroPlant, Herbivore, HERB_AT, PLANT_AT } from './life';

const TILT = 0.3; // the diorama leans toward the viewer so the ground and the cutaway are both visible
const AVOID = [
  { x: PLANT_AT[0], z: PLANT_AT[2], r: 0.45 },
  { x: HERB_AT[0], z: HERB_AT[2], r: 0.1 },
  { x: -2.3, z: 1.9, r: 0.4 },
];

export function Scene({ quality }: SceneProps) {
  useSkyLights(TILT);
  return (
    <Fit w={11} h={7.6}>
      <group position={[0, -0.7, 0]} rotation={[TILT, 0, 0]}>
        <SkyDome />
        <SunOrb />
        <Hills />
        <GroundBlock quality={quality} />
        <Grass quality={quality} avoid={AVOID} />
        <River />
        <Forest quality={quality} />
        <Mushrooms />
        <GrassHit />
        <Herbivore />
        <HeroPlant quality={quality} />
        <EnergyFlow />
        <Sky2Water quality={quality} />
        <Flows quality={quality} />
        <GasMarkers />
        <Shafts quality={quality} />
      </group>
    </Fit>
  );
}
