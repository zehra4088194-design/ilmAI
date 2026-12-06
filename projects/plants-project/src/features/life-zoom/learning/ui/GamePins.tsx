'use client';
import { Html } from '@react-three/drei';
import { useEffect } from 'react';
import { tx } from '../../core/i18n';
import { getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { useEngine } from '../../engine/state';
import { useExp } from '../../experience/store';
import { useMenu } from '../../exploration/menuState';
import { useExplore } from '../../exploration/state';
import { gameContextKey, useLearn } from '../lib/store';

/**
 * Canvas slot: numbered DOM pins at every label target's node position. Reads only zustand stores
 * (React context is not bridged into <Canvas>). While the game runs we clear hover/focus so the
 * scene's own labels and the info card cannot reveal the answers.
 */
export function GamePins() {
  const game = useLearn((s) => s.game);
  const current = useLZ((s) => s.currentLevel);
  const lang = useLZ((s) => s.lang);
  const focused = useLZ((s) => s.focusedNode);
  const hovered = useLZ((s) => s.hoveredNode);
  const reduced = useLZ((s) => s.reducedMotion);
  const modalOpen = useLZ((s) => !!s.openModal);
  const menuOpen = useMenu((s) => s.open);
  const experienceOpen = useExp((s) => s.tourOpen || s.introOpen || s.coachOpen);
  const sceneReady = useEngine((s) => s.renderedLevel === current && !s.transitioning && s.webgl === 'ok' && !s.levelError);
  const contextKey = useExplore((s) => gameContextKey(current, s));
  const visible = !!game && game.levelId === current && game.contextKey === contextKey && !modalOpen && !menuOpen && !experienceOpen && sceneReady;
  const playing = visible && !game.finishedAt;

  useEffect(() => {
    if (!playing) return;
    const lz = useLZ.getState();
    if (focused) lz.focusNode(null);
    if (hovered) lz.hoverNode(null);
  }, [playing, focused, hovered]);

  if (!game || !visible) return null;
  return (
    <>
      {game.pins.map((pin) => {
        const node = getNode(pin.nodeId);
        if (!node) return null;
        const done = pin.state === 'done';
        const selected = game.selected === pin.nodeId;
        const label = tx(node.label, lang);
        return (
          <Html key={pin.nodeId} position={node.position} center zIndexRange={[30, 0]}>
            <div className="flex items-center gap-1" dir={lang === 'ur' ? 'rtl' : 'ltr'} style={{ pointerEvents: 'none' }}>
              <button type="button" disabled={done || !!game.finishedAt}
                onClick={() => useLearn.getState().selectPin(selected ? null : pin.nodeId)}
                onKeyDown={(e) => { if (e.key === 'Backspace' || e.key === 'Escape') e.stopPropagation(); }}
                aria-label={done ? `${lang === 'ur' ? 'پن' : 'Pin'} ${pin.n}: ${label} ✓` : `${lang === 'ur' ? 'پن' : 'Pin'} ${pin.n}`}
                aria-pressed={selected}
                style={{ pointerEvents: 'auto', touchAction: 'manipulation' }}
                className={`grid h-11 w-11 place-items-center rounded-full border-2 text-base font-bold shadow-lg backdrop-blur transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${
                  done ? 'border-emerald-300 bg-emerald-500/80 text-white' : selected ? `${reduced ? '' : 'scale-110 animate-pulse'} border-amber-300 bg-amber-400 text-slate-950` : 'border-teal-200 bg-slate-900/85 text-teal-100 hover:bg-teal-500/40'}`}>
                {done ? '✓' : pin.n}
              </button>
              {done && (
                <span lang={lang} className={`${lang === 'ur' ? 'lz-ur' : ''} whitespace-nowrap rounded-full border border-emerald-300/50 bg-slate-900/85 px-2 py-0.5 text-xs text-emerald-100`}>{label}</span>
              )}
            </div>
          </Html>
        );
      })}
    </>
  );
}
