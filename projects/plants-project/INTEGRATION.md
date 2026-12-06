# Life Zoom — integration guide (ilmai.study, Next.js 15 / React 19 / Tailwind v4)

Life Zoom is a self-contained feature folder (`src/features/life-zoom`) plus one route. It has **no binary assets** (everything is procedural), no network calls, and no dependency on the rest of your app. It talks to your app only through the optional `IlmAiHost` prop.

Verified here: `npm run check`, `npm run verify -- --strict` (137 nodes, 7 missions, all level/mission contracts), `next build`, plus headless-Chromium runs of all 10 levels (production and dev mode) with **zero console errors/warnings** (the only message is the Google-Fonts request when the sandbox has no DNS).

## How the student moves (one continuous zoom)
There are no "stages" to pick: the student just **scrolls / pinches in** and the camera dives through all ten scales in one flow (L01 → L02 → L03 → L04 → L05 → L06 → L07 → L08 → L10 → L09, i.e. the ruler's scale order), and scrolls out to come back. Nothing needs to be hovered or clicked: a plain scroll auto-targets the node that leads to the next level (or the node nearest the view centre when the level has no direct edge). Double-tap / the "Zoom in" button / the ruler still work as shortcuts, and a hovered or focused node that leads elsewhere (e.g. L04 palisade → L06) takes priority. Transitions are ≈ 1 s cross-dives with no title card (a title card only appears if a level chunk is slow to arrive, > 0.9 s). Tuning constants: `PUSH_FULL`, `PUSH_MIN_MS`, `COOLDOWN_MS` in `engine/rig.ts`; wash/blur in `engine/transition.ts`.
**Look & feel.** (1) *Cross-dissolve*: when a level changes, the last rendered frame of the outgoing level is kept in a DOM canvas (`tr.ghostEl`, captured with `addAfterEffect`), keeps magnifying (×2.8 going in, ×0.5 going out) and fades out over the incoming scene, which grows from the pivot — no black dip, no title card. Falls back to the old tinted wash if the capture fails or with reduced motion. (2) *Immersive HUD*: ruler, breadcrumb, toolbar and dock fade out after 3.5 s without pointer movement and return on any pointer move / tap / key; they never hide while a mission, modal, focused node or the drawer is open. Secondary buttons (class level, quality, fullscreen, Labs, Learn, Tour, Photo, Sound, More) sit behind one **Tools (⋯)** button. (3) *Lighting*: procedural studio environment light (`engine/scene/EnvRig.tsx`, Medium/High) and a soft bloom (`engine/scene/PostFX.tsx`, **High only**, MSAA targets) plus a light vignette. Tune: `scene.environmentIntensity` in EnvRig, bloom `(strength 0.2, radius 0.45, threshold 0.9)` in PostFX, idle delay `3500` in `hud/Hud.tsx`.
Missions and the Grand Tour are *guided* modes (they drive the camera by design); they never run unless the student starts them.

## (a) Copy the module
```
cp -r life-zoom-final/src/features/life-zoom   <your-app>/src/features/life-zoom
```
Optional but recommended: `docs/` (science rules, Urdu glossary) and `scripts/verify-contract.ts` (+ the `verify` npm scripts) so you can re-run `npm run verify -- --strict` after editing content. Do not copy `app/` — it is only the demo shell (see c).

Public API (`src/features/life-zoom/index.ts`): `LifeZoomApp`, the types, `LEVEL_IDS`, `LEVEL_SLUGS`, `REQUIRED_NODES`.

## (b) Dependencies (exact versions this was built and verified with)
Resolved from `package-lock.json` (`npm ls` to confirm); install only what you lack:
```
npm i three@0.170.0 @react-three/fiber@9 @react-three/drei@10 zustand@5 framer-motion@11
npm i -D @types/three@0.170.0
```
Your app must already be on `next@15`, `react@19`, `react-dom@19`, TypeScript 5.x. `tsconfig` needs the `@/*` → `src/*` alias only for the **route file** below; inside the module every import is relative.
Do not upgrade `three` past what drei 10 supports without re-testing (L08/L09/L10 use custom geometry + instancing).

## (c) The route
`app/explore/photosynthesis/page.tsx`
```tsx
import Loader from './loader';
export const metadata = { title: 'Life Zoom — Photosynthesis' };
export default function Page() { return <Loader />; }
```
`app/explore/photosynthesis/loader.tsx` (a **client** component — Next 15 forbids `ssr:false` in server components):
```tsx
'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
const LifeZoomApp = dynamic(() => import('@/features/life-zoom').then((m) => m.LifeZoomApp), { ssr: false, loading: () => <div role="status">Loading…</div> });
export default function Loader() {
  const [dl] = useState(() => { const q = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search); return { level: q?.get('level') ?? null, node: q?.get('node') ?? null }; });
  return <LifeZoomApp initialLevel={dl.level} initialNode={dl.node} /* host={...} */ />;
}
```
(The version in `app/explore/photosynthesis/loader.tsx` also has a bilingual loading skeleton.) The component fills its parent: it renders `h-dvh w-full`; put it in a layout that doesn't add its own header, or pass `className`.

## (d) Tailwind v4
The module uses Tailwind utility classes. Tailwind v4 auto-detects sources, **but** it skips git-ignored paths and anything outside the project root. If styles are missing, add to your global CSS:
```css
@import "tailwindcss";
@source "../src/features/life-zoom";   /* path relative to the CSS file */
```
The HUD also injects its own small `<style>` block (layout grid, toolbar scroller, the `.lz-ur` default) — nothing else to import.

## (e) Urdu font
All Urdu is DOM text with class `lz-ur` (never drawn in WebGL). The module ships a zero-specificity default (`Noto Nastaliq Urdu` → `Jameel Noori Nastaleeq` → `Noto Naskh Arabic` → serif, line-height 2.1). You must **load** the font. Either:
```tsx
// app/layout.tsx — next/font (self-hosted at build)
import { Noto_Nastaliq_Urdu } from 'next/font/google';
const urdu = Noto_Nastaliq_Urdu({ subsets: ['arabic'], weight: ['400','500','700'], display: 'swap', variable: '--lz-urdu-font' });
// <html className={urdu.variable}> …
```
(`--lz-urdu-font` is the override hook; set it to `var(--font-your-urdu)` or a full family list.) The demo `app/layout.tsx` uses a runtime `<link>` instead so builds never need network access. Without a loaded Nastaliq face Urdu falls back to Naskh and still reads correctly but looks less like a textbook.

## (f) Host props (all optional)
```tsx
import type { IlmAiHost } from '@/features/life-zoom';

const host: IlmAiHost = {
  user: { id: session.user.id, tier: 'pro' },
  // "📘 Notes" button on every node card (hidden when this returns null/undefined)
  notesUrlFor: (nodeId, lang) => `/notes/photosynthesis/${nodeId.toLowerCase()}?lang=${lang}`,
  // shows an "Ask the tutor" box on node cards; return plain text (Urdu if lang === 'ur')
  askTutor: async ({ nodeId, levelId, question, lang, depth }) =>
    (await fetch('/api/tutor', { method: 'POST', body: JSON.stringify({ nodeId, levelId, question, lang, depth }) }).then((r) => r.json())).answer,
  // progress: host copy wins over the browser's localStorage copy; saves are debounced (1.5 s) and errors are swallowed
  loadProgress: async () => (await fetch('/api/lz/progress')).json(),         // ProgressSnapshot | null
  saveProgress: async (p) => { await fetch('/api/lz/progress', { method: 'PUT', body: JSON.stringify(p) }); },
  onEvent: (e) => analytics.track(`lz_${e.t}`, e),
};
<LifeZoomApp host={host} />
```
Events: `level_enter`, `node_focus`, `node_zoom` (emitted by the shell), `mission_start|mission_done`, `quiz_answer`, `lab_done`, `badge` (emitted by their modules, once each).
`ProgressSnapshot` = `{ visitedLevels, visitedNodes, quiz: Record<string, boolean>, badges, missionsDone, labsDone }`. **Note:** `quiz` also carries board-practice results under keys prefixed `bqa:` and label-game results under `lbl:` — persist them (they are the learner's data) but filter them out of "questions answered" analytics.
Local persistence key: `localStorage['lifezoom:v1']` (language, depth, quality, progress). Clear it to reset (the UI has no reset button).
`tier` is passed through but no feature is gated by it today.

## (g) Deep links
`/explore/photosynthesis?level=L05` — open at a level (breadcrumb is pre-filled with the levels above).
`/explore/photosynthesis?node=L05.stomatal-pore` — open at the node's level and focus it after the intro glide.
Level ids: `L01 sun-earth · L02 ecosystem · L03 plant · L04 leaf · L05 stomata · L06 plant-cell · L07 chloroplast · L08 thylakoid · L09 molecular · L10 calvin-cycle` (slugs in `LEVEL_SLUGS` if you prefer path routes: map slug → `?level=`). Node ids are `Lxx.<slug>`; the full list is in each `levels/*/data.ts` (`REQUIRED_NODES` in `core/ids.ts` lists the guaranteed ones). Invalid values are ignored (starts at L01). Missions: `follow-photon, water-journey, co2-to-sugar, electron-relay, sugar-journey, oxygen-breath, day-in-leaf`.
`?debug=1` additionally shows the FPS/draw-call/geometry probe and exposes the store as `window.__lz` (QA only).

## (h) Known limitations
* **Bundle size.** The route's *initial* JS is ≈ 105 kB gz (Next shared) + the dynamically loaded app: shell ≈ 229 kB, three ≈ 170 kB, R3F/drei ≈ 90 kB ⇒ roughly **590 kB gz before any level**, i.e. above the 250 kB target: three.js + R3F alone are ≈ 220 kB. Each level scene is its own chunk (≈ 8–40 kB gz) fetched on first visit and pre-fetched for neighbouring levels while idle; Labs, Tour, Photo and Settings/Help/Menu sheets are lazy too. The remaining big lever is moving level text (nodes+quiz ≈ 150 kB gz) out of the shell.
* **Performance numbers are unmeasured on real phones.** Automated runs used software WebGL (1–13 fps). Quality auto-detect starts on `low`/`medium`; test on a real mid-range Android (see QA_CHECKLIST).
* **Quality choice doesn't persist** across reloads (auto-detect re-runs on load; the persisted `quality` is overridden within ~1.5 s). Sound volume/caption/reduced-motion toggles are session-only. These need small additions to the frozen store (`qualityAuto`, `prefs`) — see INTEGRATOR_REPORT → Contract requests.
* **Phone layout (360×640)** is usable but dense on L08/L09 (level controls stack over the scene) and the collapsed Simulation bar overlaps bottom-aligned level controls (L06 salt button). Landscape phones are untested. The five labs were re-checked at 360×640 and 1440×900 (current-step card first, apparatus visible without scrolling).
* **Realism is limited by the procedural, low-poly models.** The lighting/bloom upgrade helps but does not turn the scenes photoreal; that needs new modelling (textures, subsurface, volumetrics) per level. Bloom costs fps: it only runs on the High tier.
* **Emoji:** newer emoji (Emoji 13+) are avoided because older Windows shows them as ▯; symbols like ▶ ⏸ ☀ are forced to text presentation (U+FE0E) so Windows doesn't paint them as blue boxes. Keep to that when adding UI text.
* **Scroll-zoom is untested with a trackpad's inertia and on real touch devices** (pinch uses the same code path).
* **Urdu** was machine-checked against the glossary (key terms ✓) but needs a native-speaker proofread, especially lab procedures and board-answer text.
* Back navigation uses Esc **and Backspace** (when no field/overlay has focus). If your page has its own Backspace handlers, give them `preventDefault()`.
* Needs WebGL2/WebGL1. With no WebGL the canvas fails; there is no 2D fallback.
* Requires a `h-dvh`-capable browser (iOS 15.4+/Chrome 108+).
