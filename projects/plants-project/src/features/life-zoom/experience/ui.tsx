'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useLZ } from '../core/store';
import { T, tx } from '../core/i18n';
import type { Bi } from '../core/types';

export const CSS = `
.lzx-root{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.lzx-btn{pointer-events:auto;min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:.4rem;border-radius:9999px;border:1px solid rgba(255,255,255,.15);background:rgba(15,23,42,.72);color:#f1f5f9;padding:0 .8rem;font-size:.875rem;backdrop-filter:blur(8px);cursor:pointer;touch-action:manipulation}
.lzx-btn:hover{background:rgba(30,41,59,.9)}
.lzx-btn:focus-visible,.lzx-seg button:focus-visible,.lzx-tile:focus-visible{outline:2px solid #2dd4bf;outline-offset:2px}
.lzx-btn[aria-pressed=true]{border-color:#2dd4bf;color:#99f6e4}
.lzx-primary{background:linear-gradient(135deg,#2dd4bf,#fbbf24);color:#06121f;border:0;font-weight:700;padding:0 1.4rem;min-height:48px}
.lzx-primary:hover{filter:brightness(1.08);background:linear-gradient(135deg,#2dd4bf,#fbbf24)}
.lzx-seg{display:flex;gap:2px;border-radius:12px;background:rgba(255,255,255,.05);padding:3px;min-width:0}
.lzx-seg button{flex:1;min-width:0;min-height:44px;border-radius:9px;border:0;background:transparent;color:#b9cbd0;font-size:.76rem;line-height:1.4;padding:5px .45rem;cursor:pointer;touch-action:manipulation;overflow-wrap:anywhere}
.lzx-seg button[aria-checked=true]{background:#2dd4bf;color:#04141a;font-weight:700}
.lzx-setting-note{font-size:11px;line-height:1.65;color:#85a1ac;margin:-7px 0 19px}
.lzx-menu-actions{display:grid;gap:7px;width:100%;pointer-events:auto}
.lzx-menu-row{display:flex;align-items:center;gap:12px;width:100%;min-height:66px;padding:12px;border:1px solid #b6e1e515;border-radius:12px;background:#b0e4e704;text-align:start;color:#d9e9ec;cursor:pointer;touch-action:manipulation}
.lzx-menu-row:hover{border-color:#a3e5d135;background:#8ae2c609}
.lzx-menu-row:focus-visible{outline:2px solid #7be6c9;outline-offset:3px}
.lzx-menu-row>svg{color:#8db9b4;flex:none}
.lzx-menu-row>span:nth-child(2){display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}
.lzx-menu-row strong{font-size:13px;font-weight:550;line-height:1.4}
.lzx-menu-row small{font-size:10px;line-height:1.6;color:#7f9aa6}
.lzx-menu-row:disabled{opacity:.45;cursor:default}
.lzx-row-arrow{color:#739c9c;font-size:16px;flex:none}
.lzx-sound-switch{display:flex;align-items:center;padding:3px;width:32px;height:19px;border-radius:99px;background:#3f5360;flex:none}
.lzx-sound-switch i{width:13px;height:13px;border-radius:50%;background:#b7c8ce;transition:transform .16s}
.lzx-sound-switch.is-on{background:#52c9aa}.lzx-sound-switch.is-on i{background:#082824;transform:translateX(13px)}
[dir=rtl] .lzx-sound-switch.is-on i{transform:translateX(-13px)}
.lzx-settings .lzx-btn{font-size:12px;padding:0 12px;border-radius:10px;background:#0a1a26;gap:8px}
.lzx-settings .lzx-btn>svg{width:17px;height:17px}
.lzx-tile{pointer-events:auto;display:flex;align-items:center;gap:.8rem;width:100%;min-height:56px;text-align:start;border-radius:1rem;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);padding:.6rem .9rem;color:#f1f5f9;cursor:pointer;touch-action:manipulation}
.lzx-tile:hover{background:rgba(255,255,255,.1)}
.lzx-sheet-bg{animation:lzx-fade .18s ease-out}
.lzx-sheet{animation:lzx-rise .22s cubic-bezier(.2,.8,.2,1)}
.lzx-reduce *,.lzx-reduce *::before,.lzx-reduce *::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}
@keyframes lzx-fade{from{opacity:0}to{opacity:1}}
@keyframes lzx-rise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes lzx-pop{0%{opacity:0;transform:scale(.3)}25%{opacity:1;transform:scale(1)}80%{opacity:1;transform:scale(1.15)}100%{opacity:0;transform:scale(2.6)}}
@keyframes lzx-star{0%{opacity:0;transform:translate(0,0) scale(.2)}15%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.6)}}
@keyframes lzx-ring{0%{opacity:.8;transform:scale(.1)}100%{opacity:0;transform:scale(3)}}
@keyframes lzx-title{0%{opacity:0;transform:scale(.92);filter:blur(8px)}30%,80%{opacity:1;transform:none;filter:none}100%{opacity:0;transform:scale(1.15)}}
@keyframes lzx-tap{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(.8);opacity:1}}
@keyframes lzx-ripple{0%{transform:scale(.3);opacity:.9}100%{transform:scale(2.2);opacity:0}}
@keyframes lzx-pinch-a{0%,100%{transform:translate(-14px,14px)}50%{transform:translate(-30px,30px)}}
@keyframes lzx-pinch-b{0%,100%{transform:translate(14px,-14px)}50%{transform:translate(30px,-30px)}}
@keyframes lzx-drag{0%{transform:translateX(-28px)}100%{transform:translateX(28px)}}
@keyframes lzx-glow{0%,100%{box-shadow:0 0 0 0 rgba(45,212,191,.7)}50%{box-shadow:0 0 0 10px rgba(45,212,191,0)}}
@keyframes lzx-check{from{transform:scale(0)}to{transform:scale(1)}}
`;

/** Small, consistent line icons for actions inside the side Menu. */
export function ExperienceIcon({ name }: { name: 'tour' | 'photo' | 'sound' | 'mute' | 'expand' | 'guide' | 'replay' }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'tour' && <><circle cx="12" cy="12" r="9" /><path d="m10 8 6 4-6 4Z" /></>}
    {name === 'photo' && <><path d="M4 7h4l2-3h4l2 3h4v13H4Z" /><circle cx="12" cy="13" r="4" /></>}
    {(name === 'sound' || name === 'mute') && <><path d="M11 4 6 8H3v8h3l5 4Z" />{name === 'sound' ? <><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" /></> : <path d="m16 9 6 6m0-6-6 6" />}</>}
    {name === 'expand' && <path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5" />}
    {name === 'guide' && <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 17h.01" /></>}
    {name === 'replay' && <><path d="M3 10a9 9 0 1 1 1 7M3 3v7h7" /><path d="M12 7v5l3 2" /></>}
  </svg>;
}

export function useEscape(active: boolean, onEsc: () => void) {
  const cb = useRef(onEsc);
  cb.current = onEsc;
  useEffect(() => {
    if (!active) return;
    // capture phase on window: runs before LifeZoomApp's Escape→back() handler and stops it
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cb.current();
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [active]);
}

/** On-demand modal sheet with contained keyboard focus and a visible return target. */
export function Sheet({ title, onClose, children }: { title: Bi; onClose: () => void; children: ReactNode }) {
  const lang = useLZ((s) => s.lang);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEscape(true, onClose);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.defaultPrevented) return;
      const dialog = ref.current;
      const items = Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]') ?? [])
        .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[hidden],[inert]'));
      if (!items.length) { e.preventDefault(); dialog?.focus(); return; }
      const first = items[0], last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !items.includes(active!))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !dialog?.contains(active))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', trap, true);
    return () => {
      window.removeEventListener('keydown', trap, true);
      // Switching to another modal leaves its own focus effect in charge.
      if (useLZ.getState().openModal) return;
      const visible = prev && prev !== document.body && prev !== document.documentElement
        && (prev.tabIndex >= 0 || prev.isContentEditable) && !prev.matches(':disabled')
        && prev.isConnected && prev.getClientRects().length > 0 && !prev.closest('[hidden],[inert]');
      const target = visible ? prev : document.getElementById('lz-menu-trigger');
      target?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="lzx-sheet-bg pointer-events-auto absolute inset-0 z-30 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} dir={lang === 'ur' ? 'rtl' : 'ltr'}
        className="lzx-sheet max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl border border-white/10 bg-slate-900/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-slate-100 shadow-2xl outline-none sm:max-w-lg sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={id} className="text-lg font-bold text-teal-200"><T v={title} /></h2>
          <button type="button" className="lzx-btn" aria-label={tx({ en: 'Close', ur: 'بند کریں' }, lang)} onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Seg<V extends string>({ label, value, options, onChange }: { label: Bi; value: V; options: { v: V; label: Bi }[]; onChange: (v: V) => void }) {
  const lang = useLZ((s) => s.lang);
  return (
    <div className="mb-4">
      <div className="mb-1.5 text-sm text-slate-300"><T v={label} /></div>
      <div className="lzx-seg" role="radiogroup" aria-label={tx(label, lang)} onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const current = options.findIndex((o) => o.v === value);
        const direction = e.key === 'ArrowUp' || e.key === (lang === 'ur' ? 'ArrowRight' : 'ArrowLeft') ? -1 : 1;
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (current + direction + options.length) % options.length;
        onChange(options[next].v);
        e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next]?.focus();
      }}>
        {options.map((o) => (
          <button key={o.v} type="button" role="radio" aria-checked={value === o.v} tabIndex={value === o.v ? 0 : -1} onClick={() => onChange(o.v)}><T v={o.label} /></button>
        ))}
      </div>
    </div>
  );
}
