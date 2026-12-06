# Session 11 — Integrator report

## Result
`npm run check` ✔ · `npm run verify -- --strict` ✔ (137 nodes, 7 missions, all levels) · `next build` ✔ · selftests ✔ (simulation 3555 assertions, labs science, learning selfcheck) · headless-Chromium QA ✔ with **0 console errors/warnings** in production and dev (StrictMode) builds. Not verified: real devices/GPUs, audio, screen readers (see QA_CHECKLIST.md).

## Intake
* All 10 zips contain only owned paths (+REPORT.md); nothing discarded. `s5 (2).zip` is byte-identical to `s5.zip` (ignored).
* Frozen files were checksummed against the base before and after merging: no accidental edits.
* `core/**`, `package.json`, `modules.ts` and `levels/index.ts` needed no changes: **no contract-level edit was required.**

## What changed (all small, surgical; no session's creative work rewritten)
| # | Change | Why / evidence |
|---|---|---|
| 1 | **Hydrate the store synchronously** in `LifeZoomApp` before children mount | Real bug: the engine's quality auto-detect (child effect) wrote default state to `localStorage` *before* the parent rehydrated ⇒ saved progress was wiped on every reload. Confirmed in browser (badges `[]` after load), fixed, re-verified (visitedLevels persist). |
| 2 | **Leak fix:** `SceneHost` disposes in a *layout* effect (`engine/scene/Stage.tsx`) | `disposeTree()` ran in a passive cleanup after the children were detached, so every manually built geometry (L02: ~11 per visit) leaked. Instrumented renderer: live geometries grew +11/visit; after the fix flat across 3 rounds of all 10 levels (±3 on L10's live particles). Temporary probe removed. |
| 3 | **Code-split level scenes** (`levels/lazyScene.tsx`, 10 `levels/*/index.tsx`), idle prefetch of neighbours + zoom targets | App chunk 385 kB → 229 kB gz; per-level chunks ≈ 8–40 kB gz. The engine's existing `Suspense` + `SceneReady` + title-card wash is the bilingual skeleton. |
| 4 | Lazy-load **Labs overlay**, **Tour / Photo / Help / Menu / Settings** sheets | −~50 kB from the shell; load on first open. |
| 5 | **One Esc/Backspace owner:** engine handler moved to window *bubble* phase, host listener removed | All overlays handle keys in the capture phase with stopPropagation, so they win; engine only sees unconsumed events. Verified: Esc in Learn/Labs/Missions/Tour closes only that layer; Esc on a bare scene goes back; Backspace in a search field does nothing else. (Resolves S1#1, S8#1, S9#1, S10#5.) |
| 6 | **Single day/night clock:** L05 time-lapse now just toggles `autoDayNight` | It ran its own 1.5 h/s interval *and* turned on S8's ticker ⇒ two writers. |
| 7 | **`createRoot` error under StrictMode** in L04/L05 `DomOverlay` (host element created per effect run) | Only dev-mode console error found; now 0. |
| 8 | **Sim dock collapsed by default** (was auto-open ≥1024 px) and `max-h` 48vh → 34vh | At 1440×900 it covered ~60 % of the scene on every level. |
| 9 | **Phone toolbar = one horizontally scrolling row** (wraps again ≥768 px); L04/L05 control panels moved below the breadcrumb on phones | Toolbar wrapped to 3–4 rows on 360 px and overlapped the breadcrumb/level controls. |
| 10 | **Mission recap quiz options shuffled** | Authored correct answers sit 60/83/23/1 over A–D (Learn already shuffled). |
| 11 | **Host integration completed:** `level_enter`/`node_focus`/`node_zoom` events; debounced `saveProgress`; `loadProgress`; `notesUrlFor` link and `askTutor` box in the node card; deep links (`initialLevel`/`initialNode`, `?level=`/`?node=`) | These host members existed in the contract but nothing called them. |
| 12 | `.lz-ur` default now ships **inside the module** (`:where()`, `--lz-urdu-font` hook); demo layout loads Noto Nastaliq Urdu via runtime `<link>` | The base never loaded the font; module depended on the app's globals.css. |
| 13 | `?debug=1` exposes `window.__lz` (the store) | S2#3 request; needed for the QA harness. Inert without the flag. |
| 15 | **One continuous zoom** (`engine/rig.ts`, `engine/transition.ts`): plain scroll/pinch auto-targets the next level on the scale spine (a node with a `zoomTo` edge to it, else the node nearest the view centre); shorter push thresholds and cooldowns; ~1 s cross-dive; title card suppressed unless a chunk is slow | User feedback: "it should be one flow, zoom from start to end, not separate stages". Before: scrolling did nothing unless the cursor happened to hover a zoomable node, and the zoom graph is a tree (L05, L09, L10 are dead ends), so there was no continuous path. Verified in browser: pure wheel scroll runs L01→L02→L03→L04→L05→L06→L07→L08→L10→L09 and scrolling out retraces it. |
| 16 | **Labs presentation:** only the current step shown up-front (full list in a collapsible), apparatus first; Ingenhousz parking spots/labels, ruler "cm" label, Engelmann label layout, SVG height cap | User screenshot: apparatus below the fold, overlapping labels. Re-checked all five labs at 1440×900 and 360×640. |
| 17 | **Emoji safety:** Emoji 13+ glyphs replaced (🫧🪴🫁🫙🤿); ▶ ⏸ ⏮ ⏭ ⏯ ⏱ ☀ ⚙ ⚖ ✔ ✖ ♨ ✏ ☝ ⚛ ⛈ forced to text presentation | User screenshot: ▯ boxes and blue emoji-style play button on Windows Chrome. |
| 18 | **Grand Tour header** compacted (gradient, no min-height, smaller caption block) | User screenshot: header covered ~25 % of the screen. |
| 19 | **Cross-dissolve instead of dip-to-colour** (`transition.ts`, `scene/Stage.tsx`, `Viewport.tsx`) | User: "level change feels like a cut/dip". Last frame of the old scene is captured after render and kept as a magnifying, fading ghost over the new scene. Verified by polling the ghost: opacity 1→0, scale 1→2.8 over ≈ 1.1 s, pixels non-black. |
| 20 | **Immersive HUD + Tools button** (`hud/Hud.tsx`, `hud/Toolbar.tsx`, `hud/styles.tsx`) | User: "too many buttons and panels". Chrome fades when idle; secondary buttons collapsed behind ⋯. All flows re-tested (tests must move the mouse to wake the HUD). |
| 21 | **Lighting upgrade** (`scene/EnvRig.tsx`, `scene/PostFX.tsx`, vignette) | User: "graphics look simple/cartoon". Procedural environment light on Medium/High and bloom on High. Honest limit: the models stay low-poly/procedural. |
| 14 | Removed `levels/_stub.tsx`; verified no unreferenced files remain; removed `prompts/` from the package | Dead code. |

## Contract requests — decisions
| Request | Decision |
|---|---|
| S1#1, S8#1, S9#1, S10#5 Esc/Backspace host listener | **Done** (#5 above). |
| S1#2 persisted `qualityAuto`; S10#1 persisted `prefs` | **Deferred.** Needs a `LZState`/`partialize` change in frozen `core/store.ts`; behaviour today: quality always auto-detects on load, volume/caption/reduced-motion are per-session. Documented limitation. |
| S1#3 `focusedNode` cleared early | Engine already works around it. No change. |
| S2#1 lighting request API; S3#1 `SimOutputs.lightEffective` | **Declined** — scenes work today (derive locally); would change frozen types for no visible gain. |
| S2#2, S3#3, S4#1, S5#3, S10#2 `Pin`/drei `Html` unmount warning, pin z-index | **Not needed / declined.** No warnings in production or StrictMode dev after #7. `Pin` labels live inside the Viewport's own stacking context (z-0) and cannot render above HUD sheets, so the z-index request has no effect. |
| S2#3 dev hook | **Done** (`?debug=1`). |
| S2#4, S4#2, S5#1 camera fit / framing hint per level | **Deferred** (feature; levels set their own framing). |
| S3#2 `gl.localClippingEnabled` globally | **Declined** (L04 sets/restores locally; works). |
| S5#2 L09 writes `sim.wavelengthNm` | **Accepted**; only the colour-photon readouts consume it. |
| S6#2 glossary additions (Peroxisome, Reduction, Regeneration, Kranz, Bundle-sheath, Malate, Oxaloacetate) | **Deferred** — `docs/URDU_GLOSSARY.md` is frozen; terms are used consistently in level text. Add when the docs are next edited. |
| S7#1/S8#2 bottom-slot reserved space | **Not needed** — the HUD grid reserves space (verified at 1440×900 and 360×640 with all panels). |
| S7#2, S10#4 InfoPanel wider than 360 px | **Moot** — it is a bottom sheet on phones (verified). |
| S7#4 clock fights mission script | Verified: missions set `autoDayNight`+`hourOfDay` per step; the ticker is the only advancer; no jitter observed. |
| S7#5 `MissionStep.sim` | Deferred (works via `missionSimScripts`). |
| S8#3 day/night speed in store | Declined (dock-local). |
| S9#2 `labelGameActive` | **Deferred** — S9's per-frame clearing workaround is functional; a one-frame flash of a node name is possible. |
| S9#3 dedicated progress fields | **Deferred**; host must persist the whole `quiz` record incl. `bqa:`/`lbl:` keys (documented in INTEGRATION.md). |
| S9#4 ZoomEntry / label pins during zoom | Deferred (cosmetic). |
| S10#3 cinema mode hides InfoPanel | Deferred. |

## Rejected / not done
* Did **not** rewrite any level, engine feature or the content; no new npm packages; no asset files.
* Did **not** touch the ilmai.study codebase (not available).
* Did **not** hit the "initial route < 250 kB gz" budget: three + R3F + drei are ≈ 220 kB gz and Next shared ≈ 105 kB, so the floor before app code is ≈ 325 kB. Initial ≈ 590 kB gz (see INTEGRATION.md §h). Per-level chunk budget (< 150 kB) is met by a wide margin (≤ 40 kB). Next lever: move level text (≈ 150 kB gz) behind a lazy registry.
* 30 fps on a mid-range phone @ medium is **unmeasured** (sandbox has software WebGL only; 1–13 fps there). Draw calls are 18–135 and ≤ 120 k triangles per frame on Low in the probe, which is within typical mobile budgets, but this must be confirmed on hardware.

## Consistency / content audit
* Structural: 137 nodes unique; all `REQUIRED_NODES`, label targets, mission steps (node ∈ step level), quiz/board-Q&A/glossary node references resolve; 167 quiz ids unique, 4 distinct options each (EN and UR), Urdu in Arabic script; 0 issues.
* Science: read **30 random node cards** and **24 random quiz items** against `docs/SCIENCE_RULES.md` (Z-scheme potentials, ATP:NADPH ratios incl. c₁₄ ≈ 4.67 H⁺/ATP, G3P stoichiometry 3 CO₂ → 6 G3P → 1 net, RuBisCO facts, photorespiration salvage, CAM, C4, Kranz): **no factual errors found.** Phrase scan for classic errors ("dark reaction", "stomata breathe", O₂ from CO₂, …): 7 hits, all deliberate myth-busting statements. All stoichiometry in the simulation model is covered by its 3555-assertion selftest.
* Urdu: automatic check of 17 glossary terms against the Urdu twin of every English mention: photosynthesis, Calvin cycle, chloroplast, thylakoid, stroma, guard cell, xylem, phloem, photorespiration, CO₂ and limiting factor match **100 %**. The only mismatches are starch (20/66), epidermis (14/27), cell wall (7/28), nucleus (6/20) and mitochondria (6/39); every example I inspected is a grammatical inflection or compound (نشاستے, بشرے, مرکزے, مائٹوکانڈریل), not a wrong term, but I did not read all of them. A native proofread is still required.

## Known gaps after the user-feedback round
* Not tested on a real phone or with a trackpad's inertia scroll; scroll sensitivity (`applyZoom` factor, `PUSH_FULL`) may need tuning on hardware.
* Sachs lab is still visually busy; Chromatography/Limiting-factors were only checked on the phone sheet, not redesigned.
* Missions and the Grand Tour remain guided (camera-driven) by design.

## Remaining risks (ranked)
1. Real-device performance and memory on 2 GB Android (unmeasured).
2. Bundle size above target (≈ 590 kB gz initial) on slow networks.
3. Phone layout density on L08/L09; collapsed sim bar covering bottom-aligned level controls (L06).
4. Preferences/quality not persisted; label-game flash; board/label progress stored under prefixed keys.
5. Urdu proofread; Google-Fonts/next-font setup in the host (without it Urdu falls back to Naskh).
6. No 2D fallback if WebGL is unavailable.
