'use client';
import { useEffect, useState, type KeyboardEvent, type ReactNode } from 'react';
import { T } from '../../core/i18n';
import type { Bi } from '../../core/types';

export const L = (en: string, ur: string): Bi => ({ en, ur });
/** Value of `openModal` while the Learn sheet is open. */
export const LEARN_MODAL = 'learn';

export const btn = 'rounded-full border border-white/15 bg-slate-900/70 px-3 py-1.5 text-sm text-slate-100 backdrop-blur hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-40';
export const btnPrimary = 'rounded-full bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40';
export const card = 'rounded-2xl border border-white/10 bg-white/[0.04] p-3';
export const MIN_TOUCH = 'min-h-11';

/** Stops Backspace/Escape typed inside inputs from reaching LifeZoomApp's global "go back a level" shortcut. */
export const stopKeys = (e: KeyboardEvent) => { if (e.key === 'Backspace' || e.key === 'Escape') e.stopPropagation(); };

const editable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

/**
 * While `active`, Escape runs onEscape and Backspace outside text fields is swallowed, so neither
 * navigates the 3D scene back a level (LifeZoomApp maps both to back()). Never traps Tab.
 */
export function useKeyGuard(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return;
    const h = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onEscape(); }
      else if (e.key === 'Backspace' && !editable(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [active, onEscape]);
}

export function Chip({ active, onClick, children, label, className = '' }: { active?: boolean; onClick: () => void; children: ReactNode; label?: string; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={label}
      className={`${MIN_TOUCH} shrink-0 rounded-full border px-3 py-1 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${active ? 'border-teal-300 bg-teal-400/20 text-teal-100' : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'} ${className}`}>
      {active ? <span aria-hidden className="me-1">✓</span> : null}{children}
    </button>
  );
}

export function Bar({ value, max = 100, tone = 'bg-teal-400', label }: { value: number; max?: number; tone?: string; label: string }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} className="h-2 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Empty({ icon = '📚', title, hint, children }: { icon?: string; title: Bi; hint?: Bi; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/15 p-6 text-center">
      <div className="text-4xl" aria-hidden>{icon}</div>
      <p className="font-semibold text-slate-100"><T v={title} /></p>
      {hint && <p className="text-sm text-slate-400"><T v={hint} /></p>}
      {children}
    </div>
  );
}

export const fmtTime = (sec: number) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;

/** Re-renders every second while `active`; returns Date.now(). */
export function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const i = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(i);
  }, [active]);
  return now;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 mt-1 text-sm font-semibold uppercase tracking-wide text-teal-200/90">{children}</h3>;
}
