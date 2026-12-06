'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, MeshStandardMaterial, type PointLight } from 'three';
import { Pin, useLZ, useSimOutputs } from '../../engine/kit';
import { T, tx } from '../../core/i18n';
import type { Bi, SceneProps } from '../../core/types';
import { nodes } from './data';
import { Envelope } from './parts/Envelope';
import { Thylakoids } from './parts/Thylakoids';
import { StromaContents } from './parts/Stroma';
import { Traffic } from './parts/Traffic';
import { Overlay } from './parts/Overlay';
import { SceneControls } from '../../exploration/SceneControls';
import type { Mats } from './parts/shared';

const BTN_ON: Bi = { en: 'Where does what happen?', ur: 'کیا کہاں ہوتا ہے؟' };
const BTN_OFF: Bi = { en: 'Hide the overlay', ur: 'نقشہ چھپائیں' };
const CH_LIGHT: Bi = { en: 'LIGHT REACTIONS · thylakoid membranes', ur: 'ضیائی تعاملات · تھائلاکوئڈ جھلیاں' };
const CH_CALVIN: Bi = { en: 'CALVIN CYCLE · stroma', ur: 'کیلون سائیکل · سٹروما' };
const Z_GRANUM: Bi = { en: 'Double-tap the granum → zoom into the thylakoid', ur: 'گرینم پر ڈبل ٹیپ → تھائلاکوئڈ میں جائیں' };
const Z_STROMA: Bi = { en: 'Double-tap the stroma → zoom into the Calvin cycle', ur: 'سٹروما پر ڈبل ٹیپ → کیلون سائیکل میں جائیں' };
const KEY: Bi = {
  en: 'Particles: gold = light · blue = H₂O · grey = CO₂ · pink = O₂ · amber = ATP · magenta = NADPH · lime = G3P',
  ur: 'ذرات: سنہری = روشنی · نیلا = H₂O · سرمئی = CO₂ · گلابی = O₂ · عنبری = ATP · قرمزی = NADPH · ہرا = G3P',
};

export function ChloroplastScene({ quality }: SceneProps) {
  const lang = useLZ((st) => st.lang);
  const sim = useSimOutputs();
  const [overlay, setOverlay] = useState(true);
  const glow = useRef(0);
  const turn = useRef(0);
  glow.current = sim.lightReactionActivity;
  turn.current = sim.calvinTurnover;
  const light = useRef<PointLight>(null);

  const mats = useMemo<Mats>(() => ({
    thy: new MeshStandardMaterial({ color: '#15803d', emissive: new Color('#22c55e'), emissiveIntensity: 0.2, roughness: 0.5, side: DoubleSide }),
    lamella: new MeshStandardMaterial({ color: '#22c55e', emissive: new Color('#4ade80'), emissiveIntensity: 0.2, roughness: 0.5 }),
    lumen: new MeshStandardMaterial({ color: '#fdba74', emissive: new Color('#fb923c'), emissiveIntensity: 0.6, transparent: true, opacity: 0.9, side: DoubleSide }),
  }), []);
  useEffect(() => {
    // overlay highlights the light-reaction membranes in brand teal
    mats.thy.emissive.set(overlay ? '#2dd4bf' : '#22c55e');
    mats.lamella.emissive.set(overlay ? '#2dd4bf' : '#4ade80');
  }, [overlay, mats]);
  useEffect(() => () => { mats.thy.dispose(); mats.lamella.dispose(); mats.lumen.dispose(); }, [mats]);

  useFrame(() => {
    const g = glow.current;
    // The activity cue remains proportional to light, while the rim shading
    // between adjacent thylakoids stays visible in a fully lit specimen.
    mats.thy.emissiveIntensity = 0.1 + 0.48 * g;
    mats.lamella.emissiveIntensity = 0.1 + 0.42 * g;
    mats.lumen.emissiveIntensity = 0.28 + 0.65 * g;
    if (light.current) light.current.intensity = 10 * g;
  });

  const lbl = overlay ? BTN_OFF : BTN_ON;
  const focus = (id: string) => useLZ.getState().focusNode(id);

  return (
    <group>
      <hemisphereLight args={['#bbf7d0', '#06130d', 0.4]} />
      <pointLight position={[0, 2.5, 4]} intensity={16} distance={16} color="#fff4d6" />
      <pointLight ref={light} position={[-0.9, 0.3, 1.1]} intensity={0} distance={5} color="#fde68a" />

      <Envelope quality={quality} />
      <Thylakoids mats={mats} glow={glow} q={quality} />
      <StromaContents q={quality} turn={turn} overlay={overlay} />
      <Traffic q={quality} />

      {nodes.map((n) => (
        <Pin key={n.id} nodeId={n.id} position={[n.position[0], n.position[1] + 0.5, n.position[2] + 0.3]} />
      ))}

      {overlay && (
        <>
          <Overlay position={[-1.4, 1.75, 0.7]} interactive>
            <button type="button" onClick={() => focus('L07.light-reactions')} aria-label={tx(CH_LIGHT, lang)}
              className="min-h-11 whitespace-nowrap rounded-full border border-teal-300/70 bg-teal-950/85 px-3 text-xs font-semibold text-teal-100 backdrop-blur">
              <T v={CH_LIGHT} />
            </button>
          </Overlay>
          <Overlay position={[1.7, 1.2, 0.8]} interactive>
            <button type="button" onClick={() => focus('L07.calvin-cycle')} aria-label={tx(CH_CALVIN, lang)}
              className="min-h-11 whitespace-nowrap rounded-full border border-amber-300/70 bg-amber-950/85 px-3 text-xs font-semibold text-amber-100 backdrop-blur">
              <T v={CH_CALVIN} />
            </button>
          </Overlay>
        </>
      )}
      <Overlay position={[-0.9, -0.75, 0.9]}>
        <div className="w-44 rounded-lg border border-amber-300/50 bg-slate-900/80 px-2 py-1 text-center text-[11px] text-amber-100 backdrop-blur">🔍 <T v={Z_GRANUM} /></div>
      </Overlay>
      <Overlay position={[1.5, -1.0, 0.9]}>
        <div className="w-44 rounded-lg border border-amber-300/50 bg-slate-900/80 px-2 py-1 text-center text-[11px] text-amber-100 backdrop-blur">🔍 <T v={Z_STROMA} /></div>
      </Overlay>

      <SceneControls>
        <div className="flex w-[min(92vw,26rem)] flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-slate-900/85 p-2.5 text-center text-[11px] text-slate-100 backdrop-blur">
          <button type="button" aria-pressed={overlay} aria-label={tx(lbl, lang)} onClick={() => setOverlay((v) => !v)}
            className="min-h-11 rounded-full bg-teal-300 px-5 text-sm font-semibold text-slate-900 hover:bg-teal-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300">
            <T v={lbl} />
          </button>
          <div><T v={KEY} /></div>
        </div>
      </SceneControls>
    </group>
  );
}
