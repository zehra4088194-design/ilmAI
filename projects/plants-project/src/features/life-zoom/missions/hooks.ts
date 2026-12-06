'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { onVoicesChanged, hasVoiceFor, speechSupported } from './speech';
import type { Lang } from '../core/types';

/**
 * Escape closes the picker / recap. Registered in the CAPTURE phase and stopped there, because LifeZoomApp's own window
 * handler maps Escape to "zoom back one level" — closing a dialog must not also leave the level.
 */
export function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [active, onClose]);
}

/** Whether a Web Speech voice exists for `lang` (voices arrive asynchronously, so this re-renders when they load). */
export function useVoiceFor(lang: Lang): { supported: boolean; available: boolean } {
  const key = useSyncExternalStore(
    (cb) => onVoicesChanged(cb),
    () => (speechSupported() ? (hasVoiceFor(lang) ? 'y' : 'n') : 'x'),
    () => 'x',
  );
  return { supported: key !== 'x', available: key === 'y' };
}
