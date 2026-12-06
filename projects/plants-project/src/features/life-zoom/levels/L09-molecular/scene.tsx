'use client';
import { useEffect } from 'react';
import { Pin, useLZ } from '../../engine/kit';
import type { SceneProps, Vec3 } from '../../core/types';
import { Fx } from './fx';
import { P } from './layout';
import { resetLive, useL09 } from './sim';
import { useFxPool } from '../useFxPool';
import { CameraRig, FxLayer, SimDriver } from './parts/Flow';
import { Oec } from './parts/Oec';
import { Overlay } from './parts/Overlay';
import { Halos, KokRing, PhotonGlyph, PiCloud, RelayCurve, RelayIcons, SpectrumStrip, StaticMolecules, Zones } from './parts/Stage';

const PINS: [string, Vec3][] = [
  ['L09.chlorophyll-a', [P.hero[0], P.hero[1] + 3.0, 1]], ['L09.p680', [(P.p680A[0] + P.p680B[0]) / 2, P.p680A[1] + 1.6, 1]],
  ['L09.photon-absorption', [P.hero[0] - 3.6, P.hero[1] + 6.0, 1.2]], ['L09.oec-mn-cluster', [P.oec[0] - 1.4, P.oec[1], 0.6]],
  ['L09.water-molecule', [P.bulkWater[0]![0], P.bulkWater[0]![1] + 0.9, 0.5]], ['L09.o2-release', [P.oec[0] + 1.6, P.oec[1] + 3.2, 1.6]],
  ['L09.electron-flow', [P.relay.b6f[0], P.relay.b6f[1] + 3.2, 0]], ['L09.pheophytin', [P.pheo[0] - 1.2, P.pheo[1] - 1.1, 1]],
  ['L09.p700', [(P.p700A[0] + P.p700B[0]) / 2, P.p700A[1] + 1.6, 1]], ['L09.carotenoid', [P.caro[0] - 1.1, P.caro[1] + 5.0, 1.4]],
  ['L09.nadph-formation', [(P.flavin[0] + P.nadp[0]) / 2, P.flavin[1] - 1.8, 0.8]], ['L09.kok-cycle', [P.kokRing[0], P.kokRing[1] + 1.8, 0.4]],
  ['L09.absorption-spectrum', [P.spectrum[0], P.spectrum[1] + 1.8, 0]], ['L09.tyrosine-z', [P.yz[0] - 1.2, P.yz[1], 0.6]],
  ['L09.antenna-transfer', [(P.ant[1]![0] + P.ant[2]![0]) / 2, P.ant[2]![1] + 1.4, 0.6]],
];

export function Scene({ quality }: SceneProps) {
  const fx = useFxPool((n) => new Fx(n), quality === 'low' ? 80 : quality === 'medium' ? 140 : 220);
  const lang = useLZ((s) => s.lang);
  useEffect(() => {
    resetLive();
    return () => { useL09.setState({ view: 'all' }); useLZ.getState().hoverNode(null); };
  }, []);
  void lang;
  return (
    <group>
      <SimDriver fx={fx} />
      <CameraRig />
      <StaticMolecules />
      <Halos />
      <PiCloud />
      <Oec />
      <RelayIcons />
      <RelayCurve />
      <PhotonGlyph />
      <SpectrumStrip />
      <KokRing />
      <Zones />
      <FxLayer fx={fx} />
      {PINS.map(([id, p]) => <Pin key={id} nodeId={id} position={p} />)}
      <Overlay />
    </group>
  );
}
