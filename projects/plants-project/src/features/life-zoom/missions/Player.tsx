'use client';
/**
 * Session 7 — mission player bar (panel slot "bottom"). Live subtitles in the current language (RTL-correct, revealed word
 * by word in step with the narration clock), step progress, previous / next, play / pause, speed (0.75× · 1× · 1.5×),
 * optional voice narration toggle, exit. Every control is a ≥ 44 px target with an aria-label; the card measures itself so
 * the director can lift the HUD columns above it (see Director.tsx).
 */
import { useEffect, useRef } from 'react';
import { getLevel, getNode } from '../core/registry';
import { T, tx, useLang } from '../core/i18n';
import { useLZ } from '../core/store';
import { useVoiceFor } from './hooks';
import { IconClose, IconFlag, IconPause, IconPlay, IconPrev, IconSound } from './icons';
import { exitMission } from './runner';
import { S } from './strings';
import { useMissionUI } from './ui';
import { getMission, missionColor } from './util';

export function MissionPlayer() {
  const has = useLZ((s) => s.mission !== null);
  return has ? <PlayerCard /> : null;
}

const ctl = 'flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[.035] px-2 text-xs text-slate-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300 disabled:cursor-not-allowed disabled:opacity-35';
const stepCtl = `${ctl} flex-col !gap-1 py-1.5`;

function PlayerCard() {
  const mission = useLZ((s) => s.mission);
  const lang = useLang();
  const reduced = useLZ((s) => s.reducedMotion);
  const speed = useMissionUI((s) => s.speed);
  const narrate = useMissionUI((s) => s.narrate);
  const strayed = useMissionUI((s) => s.strayed);
  const voice = useVoiceFor(lang);
  const card = useRef<HTMLDivElement>(null);

  // report the bottom slot's height so the HUD can reserve it
  useEffect(() => {
    if (card.current?.closest('.lzm-panel')) {
      useMissionUI.getState().setBottomInset(0);
      return;
    }
    const el = card.current?.parentElement;
    if (!el) return;
    const publish = () => {
      // container = card + its own p-3; the HUD row sits 12 px above the bottom edge and wants an 8 px gap above the card
      useMissionUI.getState().setBottomInset(Math.max(0, Math.ceil(el.getBoundingClientRect().height) - 16));
    };
    publish();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    ro?.observe(el);
    window.addEventListener('resize', publish);
    return () => { ro?.disconnect(); window.removeEventListener('resize', publish); useMissionUI.getState().setBottomInset(0); };
  }, []);

  const def = mission ? getMission(mission.id) : undefined;
  if (!mission || !def) return null;
  const n = def.steps.length;
  const idx = Math.min(mission.step, n - 1);
  const step = def.steps[idx];
  const color = missionColor(def.id);
  const level = getLevel(step.levelId);
  const target = getNode(step.to);
  const playing = mission.playing && !strayed;
  const last = idx === n - 1;

  const lz = useLZ.getState;
  const togglePlay = () => {
    if (strayed) { lz().setMissionPlaying(true); useMissionUI.getState().restart(); return; }
    lz().setMissionPlaying(!mission.playing);
  };
  const goStep = (i: number) => lz().setMissionStep(i);

  return (
    <div ref={card} className="pointer-events-auto w-full min-w-0 max-w-2xl rounded-xl border border-white/10 bg-slate-900/60 p-3 text-slate-100" role="region" aria-label={tx(def.title, lang)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold" style={{ color }}>
          <span aria-hidden="true">{def.icon}</span>
          <span className="truncate"><T v={def.title} /></span>
        </span>
        <span className="shrink-0 tabular-nums text-slate-300"><T v={S.step} /> {idx + 1} <T v={S.of} /> {n}</span>
      </div>
      <div className="mt-0.5 truncate text-[11px] text-slate-400">
        {level && <T v={level.title} />}
        {target && <span> · <span aria-hidden="true">→ </span><span className="sr-only"><T v={S.heading} />: </span><T v={target.label} /></span>}
      </div>

      {strayed && (
        <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/30 bg-amber-300/10 p-2 text-xs text-amber-100">
          <span className="min-w-0"><T v={S.strayed} /></span>
          <button type="button" onClick={togglePlay} className="min-h-11 shrink-0 rounded-full bg-amber-300 px-4 font-semibold text-slate-900 hover:bg-amber-200"><T v={S.resume} /></button>
        </div>
      )}

      <Subtitle text={step.narration[lang] || step.narration.en} lang={lang} instant={reduced} />
      <p className="sr-only" aria-live="polite">{step.narration[lang] || step.narration.en}</p>

      <StepBar count={n} index={idx} color={color} />

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <button type="button" className={stepCtl} onClick={() => goStep(idx - 1)} disabled={idx === 0} aria-label={tx(S.prev, lang)}><IconPrev /><span>{lang === 'ur' ? 'پچھلا' : 'Previous'}</span></button>
        <button type="button" className={stepCtl} onClick={togglePlay} aria-label={tx(playing ? S.pause : S.play, lang)} aria-pressed={!playing} style={{ background: `${color}22`, borderColor: `${color}66` }}>
          {playing ? <IconPause /> : <IconPlay />}<T v={playing ? S.pause : S.play} />
        </button>
        <button type="button" className={stepCtl} onClick={() => goStep(idx + 1)} aria-label={tx(last ? S.finish : S.next, lang)}>{last ? <IconFlag /> : <IconPrev flip />}<span>{lang === 'ur' ? (last ? 'مکمل' : 'اگلا') : (last ? 'Finish' : 'Next')}</span></button>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button type="button" className={`${ctl} flex-1 font-medium tabular-nums`} onClick={() => useMissionUI.getState().cycleSpeed()} aria-label={`${tx(S.speed, lang)}: ${speed}×`}><span>{lang === 'ur' ? 'رفتار' : 'Speed'}</span><span dir="ltr">{speed}×</span></button>
        {voice.supported && (
          <button
            type="button"
            className={`${ctl} flex-1`}
            disabled={!voice.available}
            aria-pressed={narrate && voice.available}
            aria-label={voice.available ? tx(narrate ? S.narrationOn : S.narrationOff, lang) : tx(S.noVoice, lang)}
            title={voice.available ? undefined : tx(S.noVoice, lang)}
            onClick={() => useMissionUI.getState().setNarrate(!narrate)}
            style={narrate && voice.available ? { background: `${color}33`, borderColor: `${color}88` } : undefined}
          >
            <IconSound on={narrate && voice.available} /><span>{lang === 'ur' ? 'آواز' : 'Voice'}</span>
          </button>
        )}
        <button type="button" className={`${ctl} flex-1`} onClick={exitMission} aria-label={tx(S.exit, lang)}><IconClose /><span>{lang === 'ur' ? 'ختم کریں' : 'End'}</span></button>
      </div>
    </div>
  );
}

/** Word-by-word reveal in step with the narration clock; under reduced motion (or while settling) it shows the full text. */
function Subtitle({ text, lang, instant }: { text: string; lang: 'en' | 'ur'; instant: boolean }) {
  const progress = useMissionUI((s) => s.progress);
  const phase = useMissionUI((s) => s.phase);
  const words = text.split(/\s+/).filter(Boolean);
  const upto = instant ? words.length : phase === 'running' ? Math.ceil(words.length * Math.min(1, progress / 0.88)) : 0;
  return (
    <p
      aria-hidden="true"
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
      lang={lang}
      className={`mt-2 max-h-[7.5rem] overflow-y-auto ${lang === 'ur' ? 'lz-ur' : ''}`}
      style={{ fontSize: lang === 'ur' ? 15 : 13.5, lineHeight: lang === 'ur' ? 1.95 : 1.5 }}
    >
      {words.map((w, i) => (
        <span key={i} className={i < upto ? 'text-white' : 'text-slate-500'}>{w}{' '}</span>
      ))}
    </p>
  );
}

function StepBar({ count, index, color }: { count: number; index: number; color: string }) {
  const progress = useMissionUI((s) => s.progress);
  return (
    <div className="mt-2 flex gap-1" role="progressbar" aria-valuemin={1} aria-valuemax={count} aria-valuenow={index + 1}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <span className="block h-full rounded-full" style={{ background: color, width: i < index ? '100%' : i === index ? `${Math.round(progress * 100)}%` : '0%' }} />
        </span>
      ))}
    </div>
  );
}
