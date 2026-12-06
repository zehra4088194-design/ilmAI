# Life Zoom 1.1.1 — file-by-file tuning coverage

Scope: maintenance of the existing explorer. Implementation review covers the registered modules and all 14 scenes. The tables distinguish complete source inspection from structural/data-contract checks and targeted content review. Browser evidence and overall results are in `../TUNING_REPORT.md`.

These are inspection records, not a claim that every possible device, input sequence or bilingual scientific sentence has been independently certified. The original content catalogue is retained.


## Engine and scenes

`R` = complete implementation/source read. `C+T` = data-contract verification plus targeted content, position and route review.

| File (under src/features/life-zoom) | Coverage |
| --- | --- |
| `engine/Viewport.tsx` | R |
| `engine/comparisons.ts` | R |
| `engine/fx.ts` | R |
| `engine/index.ts` | R |
| `engine/input.ts` | R |
| `engine/kit/Chem.tsx` | R |
| `engine/kit/FlowParticles.tsx` | R |
| `engine/kit/Interactive.tsx` | R |
| `engine/kit/Pin.tsx` | R |
| `engine/kit/PinManager.tsx` | R |
| `engine/kit/index.ts` | R |
| `engine/kit/pinRegistry.ts` | R |
| `engine/overlays.tsx` | R |
| `engine/picking.ts` | R |
| `engine/quality.ts` | R |
| `engine/rig.ts` | R |
| `engine/scene/Ambient.tsx` | R |
| `engine/scene/CameraRig.tsx` | R |
| `engine/scene/EnvRig.tsx` | R |
| `engine/scene/PostFX.tsx` | R |
| `engine/scene/Probes.tsx` | R |
| `engine/scene/Stage.tsx` | R |
| `engine/scene/ThemeRig.tsx` | R |
| `engine/state.ts` | R |
| `engine/strings.ts` | R |
| `engine/transition.ts` | R |
| `exploration/catalog.ts` | R |
| `exploration/navigation.ts` | R |
| `exploration/routes.ts` | R |
| `exploration/selectors.ts` | R |
| `exploration/state.ts` | R |
| `levels/L01-sun-earth/data.ts` | C+T |
| `levels/L01-sun-earth/index.tsx` | R |
| `levels/L01-sun-earth/scene.tsx` | R |
| `levels/L01-sun-earth/shared.tsx` | R |
| `levels/L02-ecosystem/data.ts` | C+T |
| `levels/L02-ecosystem/index.tsx` | R |
| `levels/L02-ecosystem/landscape.tsx` | R |
| `levels/L02-ecosystem/life.tsx` | R |
| `levels/L02-ecosystem/scene.tsx` | R |
| `levels/L02-ecosystem/sky.tsx` | R |
| `levels/L03-plant/data.ts` | C+T |
| `levels/L03-plant/index.tsx` | R |
| `levels/L03-plant/parts.tsx` | R |
| `levels/L03-plant/scene.tsx` | R |
| `levels/L04-leaf/data.ts` | C+T |
| `levels/L04-leaf/index.tsx` | R |
| `levels/L04-leaf/scene.tsx` | R |
| `levels/L04-leaf/swarm.tsx` | R |
| `levels/L04-leaf/ui.tsx` | R |
| `levels/L04-leaf/util.ts` | R |
| `levels/L05-stomata/data.ts` | C+T |
| `levels/L05-stomata/guard.ts` | R |
| `levels/L05-stomata/index.tsx` | R |
| `levels/L05-stomata/scene.tsx` | R |
| `levels/L05-stomata/swarm.tsx` | R |
| `levels/L05-stomata/ui.tsx` | R |
| `levels/L05-stomata/util.ts` | R |
| `levels/L06-plant-cell/data.ts` | C+T |
| `levels/L06-plant-cell/index.tsx` | R |
| `levels/L06-plant-cell/parts/Exchange.tsx` | R |
| `levels/L06-plant-cell/parts/Membrane.tsx` | R |
| `levels/L06-plant-cell/parts/Organelles.tsx` | R |
| `levels/L06-plant-cell/parts/Overlay.tsx` | R |
| `levels/L06-plant-cell/parts/Walls.tsx` | R |
| `levels/L06-plant-cell/parts/shared.tsx` | R |
| `levels/L06-plant-cell/scene.tsx` | R |
| `levels/L07-chloroplast/data.ts` | C+T |
| `levels/L07-chloroplast/index.tsx` | R |
| `levels/L07-chloroplast/parts/Envelope.tsx` | R |
| `levels/L07-chloroplast/parts/Overlay.tsx` | R |
| `levels/L07-chloroplast/parts/Stroma.tsx` | R |
| `levels/L07-chloroplast/parts/Thylakoids.tsx` | R |
| `levels/L07-chloroplast/parts/Traffic.tsx` | R |
| `levels/L07-chloroplast/parts/shared.tsx` | R |
| `levels/L07-chloroplast/scene.tsx` | R |
| `levels/L08-thylakoid/data.ts` | C+T |
| `levels/L08-thylakoid/fx.ts` | R |
| `levels/L08-thylakoid/index.tsx` | R |
| `levels/L08-thylakoid/layout.ts` | R |
| `levels/L08-thylakoid/parts/Complexes.tsx` | R |
| `levels/L08-thylakoid/parts/Flow.tsx` | R |
| `levels/L08-thylakoid/parts/Membrane.tsx` | R |
| `levels/L08-thylakoid/parts/Overlay.tsx` | R |
| `levels/L08-thylakoid/parts/geo.tsx` | R |
| `levels/L08-thylakoid/scene.tsx` | R |
| `levels/L08-thylakoid/sim.ts` | R |
| `levels/L09-molecular/chem.ts` | R |
| `levels/L09-molecular/data.ts` | C+T |
| `levels/L09-molecular/fx.ts` | R |
| `levels/L09-molecular/index.tsx` | R |
| `levels/L09-molecular/layout.ts` | R |
| `levels/L09-molecular/parts/Flow.tsx` | R |
| `levels/L09-molecular/parts/Mol.tsx` | R |
| `levels/L09-molecular/parts/Oec.tsx` | R |
| `levels/L09-molecular/parts/Overlay.tsx` | R |
| `levels/L09-molecular/parts/Stage.tsx` | R |
| `levels/L09-molecular/parts/util.tsx` | R |
| `levels/L09-molecular/scene.tsx` | R |
| `levels/L09-molecular/sim.ts` | R |
| `levels/L10-calvin-cycle/cycleStore.ts` | R |
| `levels/L10-calvin-cycle/data.ts` | C+T |
| `levels/L10-calvin-cycle/index.tsx` | R |
| `levels/L10-calvin-cycle/layout.ts` | R |
| `levels/L10-calvin-cycle/molGeometry.ts` | R |
| `levels/L10-calvin-cycle/molecules.ts` | R |
| `levels/L10-calvin-cycle/parts/C4Extra.tsx` | R |
| `levels/L10-calvin-cycle/parts/CamExtra.tsx` | R |
| `levels/L10-calvin-cycle/parts/Cycle.tsx` | R |
| `levels/L10-calvin-cycle/parts/Molecule.tsx` | R |
| `levels/L10-calvin-cycle/parts/MoleculePool.tsx` | R |
| `levels/L10-calvin-cycle/parts/Outputs.tsx` | R |
| `levels/L10-calvin-cycle/parts/Photoresp.tsx` | R |
| `levels/L10-calvin-cycle/parts/Rubisco.tsx` | R |
| `levels/L10-calvin-cycle/parts/Streams.tsx` | R |
| `levels/L10-calvin-cycle/parts/Supply.tsx` | R |
| `levels/L10-calvin-cycle/parts/Tag.tsx` | R |
| `levels/L10-calvin-cycle/rt.ts` | R |
| `levels/L10-calvin-cycle/scene.tsx` | R |
| `levels/L10-calvin-cycle/stoich.ts` | R |
| `levels/L10-calvin-cycle/ui/Overlay.tsx` | R |
| `levels/L11-material/data.ts` | R |
| `levels/L11-material/index.tsx` | R |
| `levels/L11-material/scene.tsx` | R |
| `levels/L12-molecules/data.ts` | R |
| `levels/L12-molecules/geometry.ts` | R |
| `levels/L12-molecules/index.tsx` | R |
| `levels/L12-molecules/overview.ts` | R; existing-model framing repair; projected atom/glow bounds tested for all 12 molecules at six viewport sizes |
| `levels/L12-molecules/scene.tsx` | R |
| `levels/L13-atom/data.ts` | R |
| `levels/L13-atom/index.tsx` | R |
| `levels/L13-atom/scene.tsx` | R |
| `levels/L14-nucleus/data.ts` | R |
| `levels/L14-nucleus/glyph.ts` | R; near-surface glyph projection and nuclear occlusion added for a reproduced screenshot defect; geometry regression passed |
| `levels/L14-nucleus/index.tsx` | R |
| `levels/L14-nucleus/scene.tsx` | R |
| `levels/deepData.ts` | R |
| `levels/deepShared.tsx` | R |
| `levels/index.ts` | R |
| `levels/lazyScene.tsx` | R |
| `levels/useFxPool.ts` | R |

Owned-file coverage: 141 files. Focused regression source: `scripts/test-engine.ts` (read, written, and executed).


## Simulation, labs and missions

Paths below are relative to `src/features/life-zoom/`.

| File | Coverage / disposition |
|---|---|
| `simulation/index.ts` | Panel registration, lazy lab modal, ticker mount ownership reviewed; unchanged |
| `simulation/model.ts` | All model math, clamps, deterministic evaluate/output mapping, sweeps and limiting calculation reviewed; existing 3,555-assertion suite passed; formulas unchanged |
| `simulation/MODEL.md` | Read against model and UI assumptions; unchanged |
| `simulation/selftest.ts` | Read all checks and lab-test integration; executed successfully; unchanged |
| `simulation/text.ts` | All UI labels, six wavelength choices, scenarios, limiting explanations and axis labels reviewed; unchanged |
| `simulation/ui/Controls.tsx` | Sliders/presets/plant/wavelength/play/speed/reset; rollover, keyboard time pause and Urdu helper fixed |
| `simulation/ui/Dock.tsx` | Open/tab/speed state, menu lifecycle, tab keys and ticker mount; graph activity follows Scene-menu visibility |
| `simulation/ui/Graphs.tsx` | All five graph axes and four comparison axes, zones, marker inputs, CAM note; CAM key and hidden-input subscription fixed |
| `simulation/ui/LineChart.tsx` | Empty series handling, scale bounds, ticks, interpolation, zones/marker/legends and lab callers reviewed; unchanged |
| `simulation/ui/Readouts.tsx` | Tiles, units, bounded bars, limiting/CAM explanations and advanced outputs reviewed; unchanged |
| `simulation/ui/ticker.ts` | Ownership, cleanup, duplicate mounts, speed, reduced motion and visibility; owner handover and hidden-loop cancellation fixed |
| `simulation/labs/Ingenhousz.tsx` | Full seven-step practical, measurements/timers, SVG pointer/keyboard, observations, result and reset; see [TUNING_REPORT.md](../TUNING_REPORT.md) for repairs |
| `simulation/labs/Sachs.tsx` | Full ten-step practical, invalid order, flame guard, three leaves, observations/result, focus and reset; stable action component fixed |
| `simulation/labs/Engelmann.tsx` | Full six-step practical, seeded bacteria, all colour targets, spectrum graph, lamp off, result/reset; cover/hit/drag fixes |
| `simulation/labs/Chromatography.tsx` | Full eight-step practical, bad solvent recovery, RAF, front/bands, four Rf inputs, observations/result/reset; see [TUNING_REPORT.md](../TUNING_REPORT.md) for repairs |
| `simulation/labs/LimitingLab.tsx` | All four variable variants, recording, mark validation, second run, conclusion/result/reset; marker bounds fixed |
| `simulation/labs/LabsButton.tsx` | Launcher/modal state, saved completion count, menu fit reviewed; unchanged |
| `simulation/labs/LabsOverlay.tsx` | Lazy dialog, all five selectors, focus trap/restore, Escape/back behavior, language switch and local reset reviewed; unchanged by this audit |
| `simulation/labs/shared.tsx` | SVG coordinates/actions, notes/tables, five-answer viva, completion guard, tab body and reduced-motion CSS; disabled/hit/motion fixes |
| `simulation/labs/labscience.ts` | All five pure helper groups and their controlled domains reviewed; unchanged |
| `simulation/labs/labscience.selftest.ts` | All checks read and executed through the simulation suite; unchanged |
| `simulation/labs/viva.ts` | All 25 bilingual questions/options/correct-index/explanation definitions read; all completion flows exercised; content unchanged |
| `missions/index.ts` | Four panel slots and module exports reviewed; unchanged |
| `missions/data.ts` | All seven definitions/62 narrations, from/to/highlight references and nine sim patches read; only controlled script settings fixed |
| `missions/runner.ts` | Start/switch/step/advance/finish/exit/stray/restore/readiness/speech clock reviewed and regression tested; see [TUNING_REPORT.md](../TUNING_REPORT.md) for repairs |
| `missions/Director.tsx` | All React effect dependencies, RAF lifecycle, manual navigation, modal pause and narration sync reviewed; hidden-tab narration lifecycle fixed |
| `missions/Picker.tsx` | Depth filtering, completion marks, launch/menu handoff and recap More-missions route reviewed; unchanged |
| `missions/Player.tsx` | Previous/next/finish/play/pause/speed/narration/exit/stray controls, inset, subtitles and progress reviewed; unchanged |
| `missions/Recap.tsx` | Question selection/shuffle, score/progress guards, replay/more/close, focus behavior reviewed; focus containment/restoration fixed |
| `missions/Tracer.tsx` | Entire geometry/material/frame/path/ring/quality/reduced-motion lifecycle reviewed; resource/buffer/settling/motion fixes |
| `missions/hooks.ts` | Voice subscription and capturing Escape cleanup reviewed; unchanged |
| `missions/speech.ts` | API/voice fallback, notation conversion, deferred start, cancellation and timeout/error ownership reviewed and regression tested; cancellation fixed |
| `missions/ui.ts` | Phase/progress/speed/restart/recap transient state reviewed; unchanged |
| `missions/util.ts` | Duration estimates, registered mission lookup, touched levels and randomized distinct recap selection reviewed; unchanged |
| `missions/strings.ts` | Every bilingual player/recap label and option letter read; unchanged |
| `missions/icons.tsx` | All SVG control variants and accessibility markup read; unchanged |
| `missions/selftest.ts` | Added targeted route/state/readiness/script/speech regressions for the defects repaired in this audit |


## Learning and experience

Paths below are relative to `src/features/life-zoom/`.

| File | Inspection / outcome |
|---|---|
| `learning/index.ts` | Read panel registrations and persistent mounting; unchanged. |
| `learning/selfcheck.ts` | Read complete content gate; ran passing baseline and final check. |
| `learning/lib/pool.ts` | Read deduplication, depth resolution, shuffle and review ranking; targeted regression passes; unchanged. |
| `learning/lib/store.ts` | Exam deadline, valid answer, specimen ownership, stale/invalid game selection fixes. |
| `learning/lib/stats.ts` | Recognized badge counts, authored Board/label counts, readiness behavior checked and corrected. |
| `learning/data/types.ts` | Read complete bilingual content interfaces; unchanged. |
| `learning/data/qa-kit.ts` | Read constructors, ID generation and tag parsing; unchanged. |
| `learning/data/board-qa.ts` | Read composition/80-item contract; unchanged. |
| `learning/data/qa-a.ts` | All 40 English Q&A reviewed; bilingual structural gate and Urdu spot checks; unchanged. |
| `learning/data/qa-b.ts` | All 40 English Q&A reviewed; photosynthesis edge cases cross-checked to project ground truth; unchanged. |
| `learning/data/extra-mcq.ts` | All 30 correct answers/explanations reviewed; option/ID gate passes; unchanged. |
| `learning/data/glossary.ts` | All 77 English definitions reviewed; ID, references and bilingual gate passes; unchanged. |
| `learning/data/badges.ts` | All 19 criteria/progress bars read and tested; Night Owl description aligned with its existing criterion. |
| `learning/ui/common.tsx` | Escape/Backspace propagation and resumed UI clock corrected; other controls read. |
| `learning/ui/Sheet.tsx` | All tabs/focus lifecycle read; always-mounted exam deadline enforcement added. |
| `learning/ui/QuizTab.tsx` | All modes, question flow, result/retry and exam controls read; context navigation and timer ownership corrected. |
| `learning/ui/LabelTab.tsx` | Launcher availability, context-dependent targets and progress read; unchanged. |
| `learning/ui/GameHud.tsx` | Surface/readiness isolation, stale context ending, answer-label suppression corrected. |
| `learning/ui/GamePins.tsx` | Pin visibility, focus clearing, localized labels and reduced motion corrected. |
| `learning/ui/BoardTab.tsx` | Filters, paging, checklist and practiced state read; available chapters, clear-filter paging and contextual reveal corrected. |
| `learning/ui/GlossaryTab.tsx` | Merge/dedup/search/categories read; contextual reveal corrected. |
| `learning/ui/ProgressTab.tsx` | All metrics, weighting, level map and weak spots read; badge count and unavailable Board actions corrected. |
| `learning/ui/BadgesTab.tsx` | Earned/locked/progress presentation read; recognized badge criterion count corrected. |
| `learning/ui/BadgeArt.tsx` | Unique SVG gradients and bilingual accessible names corrected. |
| `learning/ui/BadgeWatcher.tsx` | Hydration, duplicate award guard, toast lifetime read; localized dismiss and manual reduced motion corrected. |
| `learning/tuning.selftest.ts` | New internal regression test for the defects found; no user-facing feature. |
| `experience/index.ts` | Read toolbar/overlay/canvas registration and lazy entry points; unchanged. |
| `experience/store.ts` | Read all preference/lifecycle state and non-persistence policy; unchanged. |
| `experience/strings.ts` | Read bilingual copy used by guide, tour, photo, help/settings; unchanged. |
| `experience/ui.tsx` | Read shared CSS, SVG actions, segmented radio keyboard handling, modal focus trap and Escape cleanup; unchanged. |
| `experience/Root.tsx` | Read old-modal bridge, optional guide/intro, lazy tour/photo, input mode and OS-motion listeners; fullscreen observation corrected. |
| `experience/Intro.tsx` | Read optional launch/dismiss/focus/navigation behavior and event cleanup; unchanged. |
| `experience/Coach.tsx` | Read four steps, gesture completion, delayed advancement, Menu highlight and cleanup; unchanged. |
| `experience/Sheets.tsx` | Read all help controls/legend and every settings field/replay action; prefixed fullscreen listener corrected. |
| `experience/device.ts` | Fullscreen feature detection and pending/concurrent wake-lock lifecycle corrected and regression tested. |
| `experience/tourScript.ts` | Every beat/focus ID/caption/simulation override read; settle time now explicitly follows actual readiness. No new beats. |
| `experience/Tour.tsx` | All timers, guards, restoration, controls and progress read; readiness/pause/keys/StrictMode snapshot fixes. |
| `experience/capture.tsx` | Read direct canvas render, request IDs, response/error path and event cleanup; unchanged. |
| `experience/Photo.tsx` | Capture, composition, fonts/Urdu shaping, card/layout, preview, download and share paths read; race/metadata/export readiness fixes. |
| `experience/audio/controller.tsx` | Read parameter/store synchronization, focus/zoom UI sounds and disposal; truthful sound state on initialization failure corrected. |
| `experience/audio/engine.ts` | Read all procedural scenes, one-shot scheduling, compressor, crossfades, mute/resume/visibility/close paths; suspended scheduling/cleanup fixes. |


## Core, startup and menu

- `LifeZoomApp.tsx`; `app/layout.tsx`, `app/page.tsx`, `app/explore/photosynthesis/page.tsx`, `loader.tsx`, `globals.css`.
- Every core file: `types`, `ids`, `registry`, `i18n`, `host`, `sim`, `store`; the internal `persistence.ts`, `stateValidation.ts`, `initialView.ts` and `hostSync.ts` helpers were reviewed and regression-tested for the repaired validation, startup and save behavior.
- Every engine HUD file: `Hud`, `Toolbar`, `InfoPanel`, `Breadcrumb`, `Ruler`, `NodeDrawer`, `ui`, `styles`. Ruler/NodeDrawer are retained legacy components; current drawer delegates their functions through Explore.
- Root-owned exploration UI: `ExplorerHUD`, `ExplorerMenu`, `menuState`, `viewState`, `menuStyles`, `explorerStyles`. Navigation/catalog/selector implementation is covered by engine audit.
- Panel aggregation, Next configuration, TypeScript configuration, package commands/lock, `scripts/start-local.mjs`, Windows and Unix launchers, existing contract/exploration verification scripts and run documentation.


The internal `SceneControls.tsx` bridge and its existing-menu mount/CSS were reviewed for lifecycle, StrictMode cleanup, hidden-menu behavior and narrow-screen fit. Host load/save coordination received an additional focused review and behavioral regressions, described in the main report.
