'use client';
/** FROZEN CONTRACT. Bilingual helpers. Urdu is ALWAYS rendered as DOM text (never canvas text). */
import type { ReactNode } from 'react';
import type { Bi, Lang } from './types';
import { useLZ } from './store';
import { directionalParts } from './bidi';

export const tx = (b: Bi, lang: Lang) => (lang === 'ur' ? b.ur || b.en : b.en);
export const useLang = () => useLZ((s) => s.lang);
export const useT = () => {
  const lang = useLZ((s) => s.lang);
  return (b: Bi) => tx(b, lang);
};

export function T({ v, className = '' }: { v: Bi; className?: string }): ReactNode {
  const lang = useLZ((s) => s.lang);
  return (
    <span lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`${lang === 'ur' ? 'lz-ur' : ''} ${className}`}>
      {lang === 'ur' ? directionalParts(tx(v, lang)).map((part, i) => part.ltr
        ? <bdi key={i} dir="ltr" className="lz-ltr-token">{part.text}</bdi>
        : part.text) : tx(v, lang)}
    </span>
  );
}
