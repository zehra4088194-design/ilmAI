# Life Zoom — manual QA checklist

Automated coverage already done (headless Chromium, software GL): all 10 levels in EN and UR at 1440×900 and 360×640; 36+ level transitions (no console output, geometry count stable ±3 per level over 3 rounds); Learn / Labs / Missions / Mission playback / Grand Tour / Photo / Menu open+Esc; deep links; Esc/Backspace policy; hidden-tab pause; progress persistence. **Not covered: real GPUs, touch gestures, audio, real fps, screen readers.**

## Devices & browsers (record fps from `?debug=1` at the default quality, then force Low/High)
| Device | Browser | L01 | L05 | L08 | L10 | Notes |
|---|---|---|---|---|---|---|
| Mid-range Android (≤ 4 GB RAM) | Chrome | | | | | target ≥ 30 fps @ Medium |
| Low-end Android (2 GB) | Chrome | | | | | must stay usable @ Low |
| iPhone (Safari) | Safari iOS | | | | | check 100dvh, notch insets, audio unlock |
| iPad | Safari | | | | | |
| Laptop (integrated GPU) | Chrome / Firefox / Edge / Safari | | | | | |
| 360×640, 390×844, 768×1024, 1440×900, 2560×1440 | | | | | | resize live too |

## The one-flow zoom (most important)
* On L01, with the mouse over the scene (and **nothing hovered/focused**), keep scrolling in: the camera must glide to Earth, enter L02, and continue through every level to the last (order L01…L08, L10, L09) without clicking, without a title card, and without a black/blank frame. Time it: each level change ≈ 1 s once you're at its closest zoom.
* Same with two-finger pinch on a phone, and with `+`/`-` keys.
* Scroll out all the way: you retrace the same levels backwards.
* Orbit/drag mid-way, then scroll again — the dive continues from where you are. Hover a node that leads elsewhere (L04 palisade cell) — scrolling goes there instead.
* On a slow network (3G throttle) the dive waits for the next level chunk and the title card appears only if it takes > 0.9 s.

## Look & feel
* Level change should read as one dive: the old picture keeps magnifying and dissolves into the new one — no black/blank frame, no flash, no title card (compare on Low, Medium and High).
* After ~3.5 s without moving the mouse the ruler/breadcrumb/toolbar/dock fade out; moving the mouse or tapping brings them back; they stay while a mission/modal/info card is open. Check on a phone: first tap on a faded screen must not accidentally select a node you didn't mean.
* "Tools (⋯)" reveals class level, quality, fullscreen, Labs, Learn, Tour, Photo, Sound, More.
* High quality: soft glow on light/particles (not a fog over whole objects); fps still ≥ 30 on the laptop target, else switch to Medium. Check text/labels stay crisp with bloom on.

## Flows (EN, then UR — check RTL mirroring and that no Urdu line is clipped)
1. **First visit:** intro → "Start exploring" → coach marks → first zoom (double-tap Earth Surface) → "First Zoom" badge.
2. **Zoom chain** L01→L10 via double-tap and the ruler; **back** via ↩ button, Esc, Backspace; ruler jump to any level.
3. **Node cards:** tap/click a node → card, Overview/Facts/Formula tabs, Basic vs Class 11–12 depth, Zoom-in button; Esc clears focus. If the host provides `notesUrlFor`/`askTutor`: Notes link opens, tutor answers/handles failure.
4. **Simulation dock** (collapsed by default): open, play day/night, change light/CO₂/temperature/water; limiting-factor text matches the sliders; C3/C4/CAM compare tab; graphs tab; only one clock advances; L05 24-h time-lapse switches the clock on/off.
5. **Missions (7):** start each from the picker; narration + camera follow; pause/skip/back; quit with ✕/Esc; recap quiz (options shuffled) → badge.
6. **Labs (5):** Ingenhousz, Sachs, Engelmann, Chromatography, Limiting factors — complete the table, conclusion and viva questions; Esc goes lab → lab list → closed.
7. **Learn:** Quiz (practice level, mixed, smart review, mistakes, board-exam mode with timer), Label game, Board Q&A, Glossary search (type with Backspace — must not navigate back), Progress, Badges.
8. **Experience:** Grand Tour (play/pause/skip/Esc, narration captions), Photo mode (HUD hidden, optional caption card, Download), ⋯ menu (Help incl. keyboard list, Settings: quality/sound volume/caption size/language), Sound on/off, language toggle mid-flow, fullscreen.
9. **Persistence:** answer a quiz, finish a mission, reload → progress, language, depth kept. Open in a second tab.
10. **Deep links:** `?level=L08`, `?node=L05.stomatal-pore`, a garbage value.

## Robustness
* Rapidly alternate levels 50+ times (ruler clicks) — no freeze, no growing memory (Chrome Task Manager), no console errors.
* Background the tab 1 min, return — animation/clock resume correctly, audio doesn't stack.
* Slow 3G throttle: title card shows while the level chunk loads; on offline mid-session the next level fails gracefully (retry by revisiting).
* OS "reduce motion" on: no shake/pulse, cinematic transitions shortened, Grand Tour still works.
* Rotate phone portrait↔landscape; pinch/drag/two-finger gestures don't scroll the page behind.
* Quality Low/Medium/High show the same content (fewer particles only); High never drops below 30 fps on the laptop target.

## Accessibility basics
* Tab through HUD: visible focus ring, logical order, dialogs trap focus and return it on close; Esc closes the top layer only.
* Keyboard-only: select nodes (Tab/Enter in the viewport), zoom (Enter/+), back (Esc).
* Screen reader: node cards and sheets announce their title; quiz feedback is announced (`aria-live`); toolbar buttons have names in both languages.
* Contrast on cyan/amber text over bright scenes (L02 daylight, L03) and tap targets ≥ 44 px on phone.

## Content sign-off
* Urdu proofread by a teacher (Class 9–12): glossary terms, lab procedures, board answers.
* Biology teacher skim of one level per class band against the board syllabus; confirm colour code (O₂ red, CO₂ grey-purple, H₂O blue, sugar gold) is consistent.
