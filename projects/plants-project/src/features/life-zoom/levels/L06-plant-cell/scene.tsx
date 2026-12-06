'use client';
import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { Pin, useLZ, useSimOutputs } from '../../engine/kit';
import { T, tx } from '../../core/i18n';
import type { Bi, SceneProps } from '../../core/types';
import { nodes } from './data';
import { CX, Walls } from './parts/Walls';
import { Cytoplasm, ErGolgi, HeroChloroplast, Mitochondria, Nucleus, Peroxisome, StreamingChloroplasts, Vacuole } from './parts/Organelles';
import { GasExchange, TurgorArrows, WaterFlow } from './parts/Exchange';
import { Membrane } from './parts/Membrane';
import { SceneControls } from '../../exploration/SceneControls';

const BTN_ADD: Bi = { en: 'Add strong salt solution', ur: 'نمک کا گاڑھا محلول ڈالیں' };
const BTN_RINSE: Bi = { en: 'Rinse with pure water', ur: 'خالص پانی سے دھو لیں' };
const ST_TURGID: Bi = { en: 'Turgid: the vacuole presses the protoplast against the wall.', ur: 'ٹرگڈ: ویکیول پروٹوپلاسٹ کو دیوار سے دبائے رکھتا ہے۔' };
const ST_PLASMO: Bi = { en: 'Plasmolysis: water leaves by osmosis and the membrane pulls away from the wall.', ur: 'پلازمولائسس: تناضح سے پانی نکلتا ہے اور جھلی دیوار سے الگ ہو جاتی ہے۔' };
const ST_DAY: Bi = { en: 'Day: chloroplasts take in CO₂ and release O₂ — mitochondria still respire.', ur: 'دن: کلوروپلاسٹ CO₂ لیتے اور O₂ چھوڑتے ہیں — مائٹوکانڈریا پھر بھی تنفس کرتے ہیں۔' };
const ST_NIGHT: Bi = { en: 'Night: light reactions stop; only respiration (O₂ in, CO₂ out).', ur: 'رات: ضیائی تعاملات رک جاتے ہیں؛ صرف تنفس (O₂ اندر، CO₂ باہر)۔' };

export function PlantCellScene({ quality }: SceneProps) {
  const reduced = useLZ((st) => st.reducedMotion);
  const lang = useLZ((st) => st.lang);
  const sim = useSimOutputs();
  const [plasmo, setPlasmo] = useState(false);
  const [moving, setMoving] = useState(false);
  const s = useRef(1);
  const mv = useRef(false);
  const glow = useRef(0);
  glow.current = sim.lightReactionActivity;

  useFrame((_, dt) => {
    const target = plasmo ? 0.72 : 1;
    s.current = MathUtils.damp(s.current, target, reduced ? 60 : 1.6, dt);
    const m = Math.abs(s.current - target) > 0.012;
    if (m !== mv.current) { mv.current = m; setMoving(m); }
  });

  const lbl = plasmo ? BTN_RINSE : BTN_ADD;
  const night = sim.isNight || sim.lightReactionActivity < 0.04;

  return (
    <group>
      <hemisphereLight args={['#bbf7d0', '#0b1b14', 0.35]} />
      <pointLight position={[0, 2.5, 4]} intensity={18} distance={16} color="#fff4d6" />

      <Walls quality={quality} />
      <Cytoplasm s={s} />
      <Vacuole s={s} q={quality} />
      <Nucleus s={s} q={quality} />
      <Mitochondria s={s} />
      <ErGolgi s={s} q={quality} />
      <Peroxisome s={s} />
      <HeroChloroplast s={s} q={quality} glow={glow} />
      <StreamingChloroplasts s={s} q={quality} glow={glow} />
      <TurgorArrows s={s} />
      <WaterFlow plasmo={plasmo} moving={moving} q={quality} />
      <GasExchange q={quality} plasmo={plasmo} />

      {/* plasma membrane: bright outline of the cut face + back sheet, shrinks away from the wall in plasmolysis */}
      <Membrane s={s} />

      {nodes.map((n) => (
        <Pin key={n.id} nodeId={n.id} position={[n.position[0], n.position[1] + 0.55, n.position[2] + 0.25]} />
      ))}

      <SceneControls>
        <div className="flex w-[min(92vw,25rem)] flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-slate-900/85 p-2.5 text-center text-xs text-slate-100 backdrop-blur">
          <button
            type="button"
            aria-pressed={plasmo}
            aria-label={tx(lbl, lang)}
            onClick={() => setPlasmo((v) => !v)}
            className="min-h-11 rounded-full bg-amber-400 px-5 text-sm font-semibold text-slate-900 hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
          >
            <T v={lbl} />
          </button>
          <div aria-live="polite"><T v={plasmo ? ST_PLASMO : ST_TURGID} /></div>
          <div className={night ? 'text-indigo-200' : 'text-lime-200'}><T v={night ? ST_NIGHT : ST_DAY} /></div>
        </div>
      </SceneControls>
    </group>
  );
}
