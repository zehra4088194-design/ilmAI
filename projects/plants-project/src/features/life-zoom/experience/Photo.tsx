'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getLevel, getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { T, tx } from '../core/i18n';
import type { Bi, Lang, LevelId } from '../core/types';
import { useEngine } from '../engine/state';
import { scaleForLevel } from '../exploration/selectors';
import { useExplore } from '../exploration/state';
import { S } from './strings';
import { MODAL } from './store';
import { Seg, Sheet } from './ui';
import type { CaptureResult } from './capture';

type Layout = 'square' | 'story' | 'wide';
const SIZES: Record<Layout, [number, number]> = { square: [1080, 1080], story: [1080, 1920], wide: [1600, 900] };
const URDU_FONT = '"Noto Nastaliq Urdu","Jameel Noori Nastaleeq","Noto Naskh Arabic","Segoe UI",Tahoma,serif';
const LATIN_FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
interface Shot {
  id: number;
  dataUrl: string;
  levelId: LevelId;
  nodeId: string | null;
  levelTitle: Bi;
  nodeLabel: Bi | null;
  order: number;
  scaleLabel: string;
  accent: string;
}

/** A capture must belong to the committed scene, even if a level chunk is still loading. */
function waitForScene(signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    let timer = 0;
    let unsubscribeEngine = () => {};
    let unsubscribeLevel = () => {};
    const done = (ready: boolean) => {
      if (settled) return;
      settled = true; clearTimeout(timer); unsubscribeEngine(); unsubscribeLevel(); signal.removeEventListener('abort', abort); resolve(ready);
    };
    const abort = () => done(false);
    const check = () => {
      const engine = useEngine.getState();
      const level = useLZ.getState().currentLevel;
      if (signal.aborted || engine.webgl === 'lost' || engine.levelError?.levelId === level) done(false);
      else if (engine.renderedLevel === level && !engine.transitioning) done(true);
    };
    unsubscribeEngine = useEngine.subscribe(check);
    unsubscribeLevel = useLZ.subscribe(check);
    timer = window.setTimeout(() => done(false), 10000);
    signal.addEventListener('abort', abort, { once: true });
    check();
  });
}

/** Ask the in-canvas CaptureBridge (slot 'canvas') for a PNG of the current 3D frame. */
function requestCapture(signal: AbortSignal): Promise<CaptureResult> {
  return new Promise((resolve) => {
    const requestId = Math.random().toString(36).slice(2);
    const done = (r: CaptureResult) => { window.removeEventListener('lifezoom:captured', on); signal.removeEventListener('abort', abort); clearTimeout(to); resolve(r); };
    const on = (e: Event) => { const r = (e as CustomEvent<CaptureResult>).detail; if (r.requestId === requestId) done(r); };
    const abort = () => done({ requestId, dataUrl: null, width: 0, height: 0, error: 'aborted' });
    const to = window.setTimeout(() => done({ requestId, dataUrl: null, width: 0, height: 0, error: 'timeout' }), 2500);
    window.addEventListener('lifezoom:captured', on);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) { abort(); return; }
    window.dispatchEvent(new CustomEvent('lifezoom:capture', { detail: { requestId } }));
  });
}

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = src; });

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/); const lines: string[] = []; let cur = '';
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}

/** Compose the share image with Canvas2D (browser text shaping → Urdu-safe; fonts awaited first). */
async function compose(shot: Shot, layout: Layout, withCard: boolean, lang: Lang): Promise<HTMLCanvasElement> {
  const [W, H] = SIZES[layout];
  const ur = lang === 'ur';
  const font = ur ? URDU_FONT : LATIN_FONT;
  try { await Promise.all([document.fonts.load(`700 40px ${font}`), document.fonts.load(`400 30px ${font}`)]); } catch { /* fall back to system fonts */ }
  const img = await loadImg(shot.dataUrl);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); if (!ctx) throw new Error('2d');
  // cover-fit the screenshot
  const r = Math.max(W / img.width, H / img.height); const dw = img.width * r, dh = img.height * r;
  ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);

  const pad = Math.round(W * 0.05);
  const setText = () => { ctx.direction = ur ? 'rtl' : 'ltr'; ctx.textAlign = ur ? 'right' : 'left'; ctx.textBaseline = 'alphabetic'; (ctx as unknown as { lang?: string }).lang = lang; };
  const x = ur ? W - pad : pad;

  if (withCard) {
    const cardH = Math.round(H * (layout === 'story' ? 0.17 : 0.24));
    const g = ctx.createLinearGradient(0, H - cardH * 1.5, 0, H); g.addColorStop(0, 'rgba(2,6,23,0)'); g.addColorStop(0.5, 'rgba(2,6,23,.82)'); g.addColorStop(1, 'rgba(2,6,23,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, H - cardH * 1.5, W, cardH * 1.5);
    setText();
    const lh = ur ? 1.9 : 1.25;
    let y = 0;
    // bottom row: brand on the start side, watermark on the end side (always Latin, LTR)
    const row = Math.round(W * 0.028);
    ctx.direction = 'ltr'; ctx.font = `700 ${row}px ${LATIN_FONT}`;
    ctx.textAlign = ur ? 'right' : 'left'; ctx.fillStyle = '#2dd4bf';
    ctx.fillText('LIFE ZOOM', x, H - pad);
    ctx.textAlign = ur ? 'left' : 'right'; ctx.fillStyle = '#fbbf24';
    ctx.fillText('ilmai.study', ur ? pad : W - pad, H - pad);
    setText();
    // node name (big) + level title
    const titleSize = Math.round(W * (shot.nodeLabel ? 0.052 : 0.06));
    const subSize = Math.round(W * 0.032);
    y = H - pad - Math.round(W * 0.06);
    {
      ctx.font = `400 ${subSize}px ${font}`; ctx.fillStyle = '#cbd5e1';
      // bidi isolates keep Latin/number runs ("≈ 150 million km") in reading order inside Urdu lines
      const sub = `\u2066${String(shot.order).padStart(2, '0')}\u2069 · ${tx(shot.levelTitle, lang)} · \u2066${shot.scaleLabel}\u2069`;
      const subLines = wrap(ctx, sub, W - pad * 2);
      for (let i = subLines.length - 1; i >= 0; i--) { ctx.fillText(subLines[i]!, x, y); y -= subSize * lh; }
    }
    ctx.font = `700 ${titleSize}px ${font}`; ctx.fillStyle = '#f8fafc';
    const main = tx(shot.nodeLabel ?? shot.levelTitle, lang);
    const mainLines = wrap(ctx, main, W - pad * 2);
    y -= titleSize * 0.1;
    for (let i = mainLines.length - 1; i >= 0; i--) { ctx.fillText(mainLines[i]!, x, y); y -= titleSize * lh; }
    // accent bar
    ctx.fillStyle = shot.accent; ctx.fillRect(ur ? W - pad - 90 : pad, y - 6, 90, 8);
  } else {
    ctx.direction = 'ltr'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(251,191,36,.9)'; ctx.font = `700 ${Math.round(W * 0.026)}px ${LATIN_FONT}`;
    ctx.fillText('ilmai.study', W - pad * 0.6, H - pad * 0.6);
  }
  return c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((res) => c.toBlob((b) => res(b), 'image/png'));

export function PhotoSheet() {
  const lang = useLZ((s) => s.lang);
  const [layout, setLayout] = useState<Layout>('square');
  const [withCard, setWithCard] = useState(true);
  const [shot, setShot] = useState<Shot | null>(null);
  const [state, setState] = useState<'busy' | 'ready' | 'fail'>('busy');
  const [msg, setMsg] = useState('');
  const [readyKey, setReadyKey] = useState('');
  const out = useRef<HTMLCanvasElement | null>(null);
  const prev = useRef<HTMLCanvasElement>(null);
  const alive = useRef(true);
  const captureId = useRef(0);
  const compositionId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const close = () => useLZ.getState().setOpenModal(null);

  const take = useCallback(async () => {
    controller.current?.abort();
    const capture = new AbortController(); controller.current = capture;
    const id = ++captureId.current;
    compositionId.current++; out.current = null;
    setState('busy'); setMsg(''); setShot(null); setReadyKey('');
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    if (!alive.current || capture.signal.aborted || id !== captureId.current) return;
    const ready = await waitForScene(capture.signal);
    if (!alive.current || capture.signal.aborted || id !== captureId.current) return;
    if (!ready) { setState('fail'); return; }
    const st = useLZ.getState();
    const level = getLevel(st.currentLevel);
    const node = st.focusedNode ? getNode(st.focusedNode) : undefined;
    const metadata = {
      levelId: st.currentLevel, nodeId: node?.id ?? null, levelTitle: level?.title ?? S.appTitle,
      nodeLabel: node?.label ?? null, order: level?.order ?? 0,
      scaleLabel: level ? scaleForLevel(level, useExplore.getState()).label : '', accent: level?.theme.accent ?? '#2dd4bf',
    };
    const r = await requestCapture(capture.signal);
    if (!alive.current || capture.signal.aborted || id !== captureId.current) return;
    if (r.dataUrl) setShot({ id, dataUrl: r.dataUrl, ...metadata }); else setState('fail');
  }, []);

  useEffect(() => { alive.current = true; void take(); return () => { alive.current = false; captureId.current++; compositionId.current++; controller.current?.abort(); out.current = null; }; }, [take]);

  const outputKey = shot ? `${shot.id}:${layout}:${withCard}:${lang}` : '';
  const ready = state === 'ready' && readyKey === outputKey;

  useEffect(() => {
    if (!shot) return;
    const id = ++compositionId.current;
    out.current = null; setState('busy'); setReadyKey('');
    compose(shot, layout, withCard, lang).then((c) => {
      if (!alive.current || id !== compositionId.current || !prev.current) return;
      const p = prev.current; p.width = c.width; p.height = c.height;
      const context = p.getContext('2d'); if (!context) throw new Error('preview');
      context.drawImage(c, 0, 0);
      out.current = c; setReadyKey(outputKey); setState('ready');
    }).catch(() => { if (alive.current && id === compositionId.current) setState('fail'); });
    return () => { if (compositionId.current === id) compositionId.current++; };
  }, [shot, layout, withCard, lang, outputKey]);

  const name = () => `lifezoom-${shot?.levelId ?? 'scene'}${shot?.nodeId ? '-' + shot.nodeId.split('.')[1] : ''}-${lang}.png`;
  const download = async () => {
    if (!ready || !out.current) return; const b = await toBlob(out.current); if (!b || !alive.current) return;
    const url = URL.createObjectURL(b); const a = document.createElement('a'); a.href = url; a.download = name(); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    useLZ.getState().awardBadge('photo-shared');
  };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const share = async () => {
    if (!ready || !out.current) return; const b = await toBlob(out.current); if (!b || !alive.current) return;
    const file = new File([b], name(), { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Life Zoom — ilmai.study', text: 'ilmai.study' });
      else await navigator.share({ title: 'Life Zoom — ilmai.study', text: 'ilmai.study', url: location.href });
      useLZ.getState().awardBadge('photo-shared'); if (alive.current) setMsg(tx(S.shared, lang));
    } catch { /* cancelled */ }
  };

  return (
    <Sheet title={S.photoTitle} onClose={close}>
      <div className="mb-3 overflow-hidden rounded-xl border border-white/10 bg-black/40">
        {(state === 'busy' || (state === 'ready' && !ready)) && <div className="grid h-48 place-items-center text-sm text-slate-300"><T v={S.capturing} /></div>}
        {state === 'fail' && <div className="grid h-48 place-items-center px-4 text-center text-sm text-rose-300"><T v={S.captureFail} /></div>}
        <canvas ref={prev} aria-label={tx(S.photoTitle, lang)} className={`mx-auto max-h-[42dvh] w-auto max-w-full ${ready ? '' : 'hidden'}`} />
      </div>
      <Seg label={S.layout} value={layout} onChange={setLayout} options={[{ v: 'square', label: S.square }, { v: 'story', label: S.story }, { v: 'wide', label: S.wide }]} />
      <Seg label={S.withCard} value={withCard ? 'card' : 'plain'} onChange={(v) => setWithCard(v === 'card')} options={[{ v: 'card', label: S.withCard }, { v: 'plain', label: S.plain }]} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="lzx-btn" onClick={() => void take()}>↻ <T v={S.retake} /></button>
        <button type="button" className="lzx-btn lzx-primary" disabled={!ready} onClick={() => void download()}>⬇ <T v={S.download} /></button>
        {canShare && <button type="button" className="lzx-btn lzx-primary" disabled={!ready} onClick={() => void share()}>↗ <T v={S.share} /></button>}
      </div>
      {msg && <div role="status" className="mt-2 text-sm text-emerald-300">{msg}</div>}
    </Sheet>
  );
}

export const openPhoto = () => useLZ.getState().setOpenModal(MODAL.photo);
