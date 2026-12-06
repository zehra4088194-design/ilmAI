'use client';
/** Tiny inline SVG icons (no emoji for controls: ⏸︎/▶︎ render as coloured emoji on many Android fonts). */
const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true as const, focusable: false as const };

export const IconPlay = () => (<svg {...base}><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>);
export const IconPause = () => (<svg {...base}><rect x="6" y="5" width="4.2" height="14" rx="1.2" /><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" /></svg>);
export const IconPrev = ({ flip = false }: { flip?: boolean }) => (
  <svg {...base} style={flip ? { transform: 'scaleX(-1)' } : undefined}><path d="M6 5h2v14H6zM19 5.7v12.6a1 1 0 0 1-1.55.83L9.2 12.83a1 1 0 0 1 0-1.66l8.25-5.3A1 1 0 0 1 19 5.7Z" /></svg>
);
export const IconClose = () => (<svg {...base}><path d="M6.7 5.3 12 10.6l5.3-5.3 1.4 1.4-5.3 5.3 5.3 5.3-1.4 1.4-5.3-5.3-5.3 5.3-1.4-1.4 5.3-5.3-5.3-5.3z" /></svg>);
export const IconSound = ({ on }: { on: boolean }) => (
  <svg {...base}>
    <path d="M4 9.5v5h3.5l4.5 3.8V5.7L7.5 9.5z" />
    {on ? <path d="M15 8.5a4.5 4.5 0 0 1 0 7M17.2 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /> : <path d="m15.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
  </svg>
);
export const IconFlag = () => (<svg {...base}><path d="M6 3h2v18H6zM9 4h10l-2.5 4L19 12H9z" /></svg>);
export const IconCheck = () => (<svg {...base} width={16} height={16}><path d="m9.5 16.6-4-4 1.4-1.4 2.6 2.6 7.6-7.6 1.4 1.4z" /></svg>);
