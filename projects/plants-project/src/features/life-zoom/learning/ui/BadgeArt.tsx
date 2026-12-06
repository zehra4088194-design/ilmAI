'use client';
import { useId } from 'react';
import { tx, useLang } from '../../core/i18n';
import type { BadgeDef } from '../data/badges';

/** Inline-SVG medal: hexagon + gradient + emoji. Locked = greyed with a padlock (not colour alone). */
export function BadgeArt({ badge, locked = false, size = 64 }: { badge: BadgeDef; locked?: boolean; size?: number }) {
  const gid = `lzl-g-${useId().replace(/:/g, '')}`;
  const lang = useLang();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${tx(badge.title, lang)}${locked ? lang === 'ur' ? ' (مقفل)' : ' (locked)' : ''}`} style={{ filter: locked ? 'grayscale(1)' : undefined, opacity: locked ? 0.55 : 1 }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={badge.colors[0]} />
          <stop offset="1" stopColor={badge.colors[1]} />
        </linearGradient>
      </defs>
      <polygon points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5" fill={`url(#${gid})`} stroke="rgba(255,255,255,.55)" strokeWidth="2" />
      <polygon points="32,9 52,20.5 52,43.5 32,55 12,43.5 12,20.5" fill="rgba(2,6,23,.28)" />
      <text x="32" y="40" textAnchor="middle" fontSize="24">{badge.icon}</text>
      {locked && <text x="50" y="14" textAnchor="middle" fontSize="13">🔒</text>}
    </svg>
  );
}
