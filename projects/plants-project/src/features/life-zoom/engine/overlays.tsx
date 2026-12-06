'use client';
import { useEffect, useRef, useState } from 'react';
import { getLevel, getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { T, tx } from '../core/i18n';
import { S } from './strings';
import { tr } from './transition';
import { useEngine } from './state';
import { retryScene } from '../levels/lazyScene';
import { getVisibleNodes } from '../exploration/selectors';
import { useExplore } from '../exploration/state';

const urCls = (lang: string) => (lang === 'ur' ? 'lz-ur' : '');

/** "keep zooming to enter" progress ring with hysteresis driven by rig.push */
export function ZoomRing() {
  const hint = useEngine((s) => s.zoomHint);
  const lang = useLZ((s) => s.lang);
  const history = useLZ((s) => s.history);
  if (!hint || hint.value < 0.04) return null;
  const node = hint.nodeId ? getNode(hint.nodeId) : undefined;
  const parent = history.length ? getLevel(history[history.length - 1] as never) : undefined;
  const target = hint.kind === 'in' ? (node ? node.label : undefined) : parent?.title;
  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute left-1/2 top-[56%] z-[6] flex -translate-x-1/2 flex-col items-center gap-2">
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden>
        <circle cx="44" cy="44" r={R} fill="rgba(2,6,23,.45)" stroke="rgba(255,255,255,.18)" strokeWidth="5" />
        <circle cx="44" cy="44" r={R} fill="none" stroke={hint.value > 0.9 ? '#fbbf24' : '#2dd4bf'} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, hint.value))} transform="rotate(-90 44 44)" />
        <text x="44" y="53" textAnchor="middle" fontSize="28" fill="#e2e8f0">{hint.kind === 'in' ? '＋' : '－'}</text>
      </svg>
      <div className={`${urCls(lang)} rounded-full border border-white/15 bg-slate-900/80 px-3 py-1 text-center text-xs text-slate-100 backdrop-blur`}>
        <T v={hint.kind === 'in' ? S.keepZoomIn : S.keepZoomOut} />
        {target ? <> · <b className="text-teal-200"><T v={target} /></b></> : null}
      </div>
    </div>
  );
}

/** level title card shown at the peak of a transition (opacity driven imperatively by the state machine) */
export function TitleCard() {
  const to = useEngine((s) => s.titleLevel);
  const last = useRef(to);
  if (to) last.current = to;
  const l = last.current ? getLevel(last.current) : undefined;
  return (
    <div ref={(el) => { tr.titleEl = el; }} aria-hidden style={{ opacity: 0, visibility: 'hidden' }}
      className="pointer-events-none absolute inset-0 z-[6] flex flex-col items-center justify-center gap-1 px-6 text-center">
      {l && (
        <>
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-teal-200/80"><T v={S.level} /> {l.order} · {l.scaleLabel}</div>
          <div className="text-3xl font-semibold text-white drop-shadow md:text-5xl"><T v={l.title} /></div>
          <div className="max-w-md text-sm text-slate-200/90"><T v={l.tagline} /></div>
        </>
      )}
    </div>
  );
}

/** friendly per-level fallback when a scene throws */
export function LevelError() {
  const err = useEngine((s) => s.levelError);
  const cur = useLZ((s) => s.currentLevel);
  const canBack = useLZ((s) => s.history.length > 0);
  if (!err || err.levelId !== cur) return null;
  return (
    <div role="alert" className="absolute inset-0 z-[7] grid place-items-center bg-slate-950/70 p-6 backdrop-blur-sm">
      <div className="lz-pop w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900/90 p-5 text-center text-slate-100">
        <div className="text-3xl" aria-hidden>🌱</div>
        <h2 className="mt-2 text-lg font-semibold text-amber-200"><T v={S.levelErrTitle} /></h2>
        <p className="mt-2 text-sm text-slate-300"><T v={S.levelErrBody} /></p>
        <div className="mt-4 flex justify-center gap-2">
          <button className="min-h-11 rounded-full bg-teal-400 px-4 text-sm font-medium text-slate-950" onClick={() => { retryScene(err.levelId); useEngine.setState((s) => ({ levelError: null, sceneEpoch: s.sceneEpoch + 1 })); }}><T v={S.retry} /></button>
          {canBack && <button className="min-h-11 rounded-full border border-white/20 px-4 text-sm" onClick={() => { useEngine.setState({ levelError: null }); useLZ.getState().back(); }}><T v={S.back} /></button>}
        </div>
      </div>
    </div>
  );
}

/** bilingual "WebGL not supported" screen (self-contained: can show before the store is even readable) */
export function WebGLUnsupported() {
  return (
    <div role="alert" className="absolute inset-0 z-[8] grid place-items-center bg-slate-950 p-6 text-slate-100">
      <div className="max-w-md text-center">
        <div className="text-4xl" aria-hidden>🔭</div>
        <h2 className="mt-3 text-xl font-semibold text-amber-200">{S.glUnsupportedTitle.en}</h2>
        <p className="mt-2 text-sm text-slate-300">{S.glUnsupportedBody.en}</p>
        <div dir="rtl" lang="ur" className="lz-ur mt-5 border-t border-white/10 pt-4">
          <h2 className="text-xl font-semibold text-amber-200">{S.glUnsupportedTitle.ur}</h2>
          <p className="mt-2 text-sm text-slate-300">{S.glUnsupportedBody.ur}</p>
        </div>
      </div>
    </div>
  );
}

/** WebGL context lost → restore overlay; after a few seconds offer a manual canvas remount */
export function GlLost() {
  const webgl = useEngine((s) => s.webgl);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (webgl !== 'lost') { setSlow(false); return; }
    const t = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(t);
  }, [webgl]);
  if (webgl !== 'lost') return null;
  return (
    <div role="status" className="absolute inset-0 z-[7] grid place-items-center bg-slate-950/75 p-6 text-slate-100">
      <div className="text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-teal-300 border-t-transparent" aria-hidden />
        <div className="text-sm"><T v={S.glLost} /></div>
        {slow && (
          <button className="mt-3 min-h-11 rounded-full bg-teal-400 px-4 text-sm font-medium text-slate-950"
            onClick={() => useEngine.setState((s) => ({ webgl: 'ok', canvasEpoch: s.canvasEpoch + 1 }))}><T v={S.reloadView} /></button>
        )}
      </div>
    </div>
  );
}

/** ?debug=1 */
export function DebugOverlay() {
  const d = useEngine((s) => s.debug);
  const mode = useEngine((s) => s.qualityMode);
  const q = useLZ((s) => s.quality);
  return (
    <div className="pointer-events-none absolute bottom-2 left-2 z-50 rounded-md bg-black/70 px-2 py-1 font-mono text-[11px] leading-4 text-lime-300" dir="ltr">
      <div>FPS {d.fps} · dpr {d.dpr}</div>
      <div>calls {d.calls} · tris {d.triangles}</div>
      <div>geo {d.geometries} · tex {d.textures}</div>
      <div>quality {q} ({mode})</div>
    </div>
  );
}

/** hidden aria-live announcements (keyboard cursor + level changes) */
export function LiveRegion() {
  const kb = useEngine((s) => s.kbNode);
  const lang = useLZ((s) => s.lang);
  const levelId = useLZ((s) => s.currentLevel);
  useExplore((s) => s.material);
  useExplore((s) => s.molecule);
  useExplore((s) => s.element);
  useLZ((s) => s.sim.plantType);
  const level = getLevel(levelId);
  const nodes = getVisibleNodes(levelId);
  let msg = '';
  if (kb && level) {
    const i = nodes.findIndex((n) => n.id === kb);
    const n = nodes[i];
    if (n) msg = `${tx(n.label, lang)} — ${i + 1} / ${nodes.length}${n.zoomTo ? ` — ${tx(S.canZoom, lang)}` : ''}`;
  } else if (level) msg = `${tx(S.level, lang)} ${level.order}: ${tx(level.title, lang)}`;
  return <div aria-live="polite" aria-atomic className="sr-only" lang={lang}>{msg}</div>;
}
