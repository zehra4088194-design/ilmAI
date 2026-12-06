'use client';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { PANELS } from '../../modules';
import { T } from '../../core/i18n';
import type { PanelSlot } from '../../core/types';
import { S } from '../strings';

export const btn =
  'pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-slate-900/70 px-3 text-sm text-slate-100 backdrop-blur transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 active:scale-95';
export const glass = 'rounded-2xl border border-white/10 bg-slate-900/80 text-slate-100 shadow-xl backdrop-blur-md';

/** one failing panel must never take the HUD down */
export class PanelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[life-zoom] panel error', e, info.componentStack);
  }
  render() {
    return this.state.failed ? <div className={`${glass} px-3 py-2 text-xs text-amber-200`}><T v={S.panelError} /></div> : this.props.children;
  }
}

/** Renders every PANELS entry of a slot, error-isolated. Empty slot → empty div (CSS `empty:hidden`). */
export function Slot({ slot, className = '' }: { slot: Exclude<PanelSlot, 'canvas'>; className?: string }) {
  const items = PANELS.filter((p) => p.slot === slot);
  return (
    <div className={className} data-lz-slot={slot}>
      {items.map((p) => (
        <PanelBoundary key={p.id}><p.Component /></PanelBoundary>
      ))}
    </div>
  );
}
