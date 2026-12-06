# Life Zoom 1.1.1 — tuning report

**Date:** 6 December 2026  
**Scope:** maintenance of the existing Clean Menu Edition.  
**Status:** final production build, automated regression checks, eight browser/DOM suites and targeted visual rechecks passed.

This pass tunes the existing explorer, scene by scene and module by module. It repairs reproducible navigation, rendering, state, timing, accessibility and resource-lifecycle defects. It adds no new scene, learning bank, experiment, mission, menu option or dependency upgrade. Internal helpers and regression checks support those repairs.

The existing L03–L10 scene-specific panels now live in **Menu → This scene**, alongside the existing specimen, simulation and camera controls. Their controls and local state are preserved when the menu closes. Ordinary object labels stay attached to the scene; the two existing L07 reaction annotations remain available there.

Implementation files were individually reviewed across the engine, all 14 scenes, core/startup, navigation/menu, simulation, five labs, seven missions, learning and experience tools. [The coverage record](docs/TUNING_COVERAGE.md) distinguishes full source inspection from content-contract checks and targeted data review; it contains the detailed inventory without repeating it here.

## Run this version

Use **Node.js 20.19 or newer**. Extract the complete project, open a terminal in its folder, and run:

```bash
npm ci
npm run explore
```

The launcher starts the app and opens the browser once the server responds. Its default address is `http://127.0.0.1:3000`; it prints the chosen address when `PORT` is customized. Keep the terminal open while using the app. The first dependency installation needs internet access.

`START-WINDOWS.bat` and `bash start.sh` provide the existing platform launchers. To start without automatically opening a browser, use `npm run dev`. To build and serve production output, use `npm run build` followed by `npm start`. The root route and `/explore/photosynthesis` are both supported.

The launcher now rejects invalid ports, detects an occupied port before starting, and probes the same loopback address that the server uses. This avoids opening an unrelated service that happens to occupy the requested port.

## 1. Core, saved progress and host integration

**Saved data is validated before it enters the app.** Old, partial or malformed snapshots are normalized; invalid preferences and unexpected action/runtime keys are ignored. Blocked or full local storage no longer interrupts interactions. Nonfinite simulation inputs are rejected and existing slider ranges are enforced at the shared state boundary.

**Transient activity no longer repeatedly saves the same progress.** Durable snapshots are compared before serialization. Hover, simulation ticks and duplicate completion calls do not rewrite unchanged progress. Reset correctly retains the currently visible level as visited, while opening a deep link no longer claims that every intermediate history level has been visited.

**Host loads and saves are coordinated per account.** Progress earned during a delayed load is reconciled with that load. An explicit Reset takes precedence over older remote data. Writes remain ordered across callback changes, remounts and React effect replay; method-shaped callbacks retain their receiver. Retired accounts cannot apply stale results to the visible account, and failed reads cannot overwrite remote data with an incomplete replacement. Pending changes flush on page hide or unmount.

Optional analytics and note-link failures are isolated from normal interaction. Tutor answers are tied to their request context, so an older response cannot replace the answer for a newer question, object, language, detail level or host.

## 2. Navigation, camera and scene runtime

- **Return to the correct visit.** Camera snapshots now belong to history visits rather than just level IDs. Repeated visits to the same level retain their own view and specimen. Returning through a same-level breadcrumb also remounts scene readiness correctly, avoiding a locked transition.
- **Focus the visible object.** Camera targeting measures live transformed geometry, including fitted groups, instances and changing geometry. Decorative effects and nested unrelated nodes are excluded. Camera distance follows the object's live scale.
- **Pick only the visible cutaway.** Leaf clipping planes now affect raycast acceptance as well as rendering, so removed surfaces do not intercept selection or entry.
- **Keep one camera controller.** L08 Follow and L09 presets now set the shared camera goals. They no longer compete with the persistent camera rig. Stop Follow restores the prior target and distance; Reset uses each scene's existing overview, including the wider portrait framing.
- **Resolve context before revealing a target.** Search, deep links and learning's Show in 3D choose an existing material, molecule or plant mode that contains the requested object. Elements absent from the molecular catalogue open their neutral atomic reference without leaving a false selection. Around-you and keyboard selection remain restricted to objects present in the current specimen/mode; global search covers all authored objects.
- **Recover from failed scene loading.** Retry creates a fresh lazy scene loader rather than retrying a permanently cached rejected import.
- **Release replaced GPU resources.** Postprocessing passes, procedural geometry, inactive carrier materials and quality-dependent buffers now have the correct lifetime. Quality changes preserve live particle-pool identity and pending completion events instead of stranding callbacks on discarded pools.
- **Reduce avoidable work.** Stale pin-distance entries are cleared; repeated river-curve construction and several per-frame temporary object allocations are removed. Initial background visibility is applied immediately.

The internal scene-controls bridge was also checked for delayed mounting, unmount cleanup, React effect replay, hidden-menu behavior and keyboard containment. The menu target stays mounted; its focus trap includes the controls and excludes hidden sections. Hold-to-zoom timers stop on blur, backgrounding or disable. Details tabs support roving focus, Home/End and RTL-aware arrow keys.

### All 14 scenes

| Scene | Individual review and concrete tuning |
| --- | --- |
| **L01 — Sun and Earth** | Hotspot trees now rotate with their surface patch. Reviewed geometry, selection, routes and scene lifetime. |
| **L02 — Ecosystem** | Cached river samples used by grass placement; replaced root buffers are released. Reviewed landscape, living objects, sky and branching entry routes. |
| **L03 — Plant** | Root quality changes release old buffers; bud animation preserves its elongated shape. Existing X-ray control moved to This scene. |
| **L04 — Leaf** | Existing Labels control works explicitly; all seven light rays respond to settings; clipped-away surfaces stop intercepting picks; beacon honors reduced motion. Existing controls moved to This scene. |
| **L05 — Stomata** | Gas/ion paths use the guard cells' tilted frame; shape/quality resources are released; Labels works; time-lapse restores the prior day/night setting; decorative motion respects the preference. Existing controls moved to This scene. |
| **L06 — Plant cell** | All turgor arrows respond together. Reviewed organelles, membrane, walls and transport; existing salt/rinse controls moved to This scene. |
| **L07 — Chloroplast** | Replacing the envelope shell no longer disposes still-used rings/texture. Toolbar moved to This scene; reaction annotations remain in the view. |
| **L08 — Thylakoid** | Follow, Stop, overview and portrait camera behavior use the shared rig; carrier cleanup and particle continuity repaired; decorative reduced motion corrected. Existing play/mode/Follow/Z-scheme panel moved to This scene. |
| **L09 — Molecular machinery** | Presets and overview use the shared rig; particle continuity and OEC allocations improved; targeted molecular skeleton errors corrected; electron-cloud animation follows pause. Existing play/preset/spectrum panel moved to This scene. |
| **L10 — Calvin cycle** | C3/C4/CAM targets match visible mode; explicit reveals select that mode; eight active-site markers are unique; manual step changes reset timing; the step panel collapses; replaced molecule buffers are released. Existing controls moved to This scene. The existing ATP label was moved outward to clear the central legend. |
| **L11 — Material interiors** | Reviewed every material branch and contextual target. Nitrogen gas now reliably enters nitrogen in air instead of inheriting an unrelated molecule. |
| **L12 — Molecular specimens** | Representative atom coordinates update before scene readiness; changing specimens refocuses the actual atom. The existing footer stays above the dock and hides during focus. Default/Reset views now fit the current model's full atom/glow bounds inside the space above the footer, including portrait and short landscape; already-fitting desktop views retain distance 9/target 0. Manual focus/zoom/pan and saved history views are guarded. |
| **L13 — Neutral atoms** | All 13 element electron/shell contracts and neutron visibility checked. Requests for elements absent from molecular models resolve to the appropriate existing neutral reference. |
| **L14 — Atomic nuclei** | Proton/neutron coordinates update before readiness, and focus follows the selected nucleus. Existing glyphs now follow each sphere's camera-facing surface; nearer nuclear geometry hides rear glyphs, preventing a proton/neutron label from appearing on the wrong foreground sphere while orbiting. Reviewed isotope counts, selectable targets and endpoint behavior. |

Existing ordinary labels and atom/nucleon glyphs also have a common internal hook so label games can suppress answers without altering the user's saved label preference.

The L10 label placement, L12 footer placement and L14 glyph-depth repairs came from inspecting production screenshots and passed a targeted production visual check. L14 also passed geometry regressions for hydrogen, oxygen and iron, all three mesh quality tiers, five camera directions, transformed/hover-scaled parents, an inside-sphere camera, and occlusion changes at an unchanged screen coordinate.

Reviewing those screenshots then exposed a separate L12 overview defect: DNA's border atoms were cropped on a narrow screen and overlapped the footer in short landscape. Its current model now supplies a fitted overview using actual atom radii, glow/hover allowance, float motion, camera FOV and the usable viewport rectangle. All 12 molecules passed projected-border checks at six desktop, portrait and short-landscape sizes. Already-fitting desktop water/DNA keep the original view exactly. The combined typecheck, engine tests and final production recheck passed after this repair; the completed results are recorded below.

## 3. Simulation and five virtual labs

The existing simulation formulas are retained. Clock display now carries rounded minutes correctly; keyboard time changes pause autoplay, matching pointer changes. CAM comparison curves refresh when time changes even if the selected plant is C3/C4. Hidden graphs stop recalculating while preserving their selected axis. The day/night ticker maintains one owner, transfers ownership when needed and pauses cleanly in a hidden tab.

Shared apparatus controls now reject disabled keyboard activation, accept pointers across their intended bounding area and respect the application's reduced-motion preference. A lab is still marked complete only after its practical and all five viva answers; reopening starts a fresh practical while retaining saved completion.

| Existing lab | Repairs and exercised behavior |
| --- | --- |
| **Ingenhousz** | Measurement timers clean up reliably; lamp/solution conditions stay fixed during a count; darkness produces no stray bubble; result comparisons use actual recorded distances. Sprig tap/drag/drop and keyboard controls repaired. |
| **Sachs** | Action buttons keep their DOM identity and keyboard focus across stages. All ten stages, ordering, active-flame ethanol guard, observations, result and viva reviewed/exercised. |
| **Engelmann** | The decorative cover slip no longer blocks spectrum clicks. Counting is restricted to illuminated, gathered bacteria. Filament tap/drag/drop and keyboard behavior repaired. |
| **Chromatography** | Solvent-front completion uses the animation's own numeric state; invalid Rf suffixes are rejected; editing an answer clears its old validation; results use the actual baseline. Error recovery, normal-motion completion and all four pigments exercised. |
| **Limiting factors** | Marker line stays within the plot. Light, CO₂, temperature and water variants each exercised through both runs, marker, conclusion, result and reset. |

The standalone DOM/SVG browser suite completed all five labs, all 25 viva answers and **18 reported check groups**, including reload persistence, Urdu mobile fit, graph/ticker behavior and recap focus, with zero browser runtime errors. This is separate from the final production 3D-browser sweep.

## 4. Seven guided missions

Mission timing and narration now wait for the target scene to commit and the camera transition to finish. Scene errors or lost WebGL pause the mission; hidden tabs do not consume narration time. Exit and completion restore the original simulation immediately. Speech timers and callbacks are owned by their utterance, preventing delayed speech after pause/exit or stale completion callbacks affecting a later narration.

The day-in-the-life script holds each authored clock setting throughout narration and uses its controlled existing background settings. It then restores the user's exact prior settings. The tracer waits through settling, preserves stable resources across quality changes and immediately follows reduced-motion changes. Recap traps keyboard focus and restores a valid visible focus target on exit.

| Existing mission | Authored steps checked |
| --- | ---: |
| Follow a Photon | 10 |
| A Water Molecule's Journey | 10 |
| CO₂: From Air to Sugar | 8 |
| The Electron Relay Race | 9 |
| Where Does the Sugar Go? | 8 |
| The Oxygen You Breathe | 8 |
| A Day in the Life of a Leaf | 9 |
| **Total** | **62** |

Regression coverage includes all seven routes, scene readiness/recovery, pause/resume, previous/next, exit/completion, exact simulation restoration and **21 recap question selections**. Real device speech voices and audible delivery are outside the automated state checks.

## 5. Learning, progress and experience tools

**Quizzes and exams:** exam deadlines remain enforced after changing tabs or closing Learn. Late answers are rejected and completion is recorded once. Shuffled answer mapping, first-answer scoring, skipped exam answers and review priority retain their intended behavior.

**Label games:** rounds belong to their starting material/molecule/element. Replacing that specimen ends stale targets, and the store rejects stale answers immediately. Games and their pins yield to menus, modals, tours and unready/error scenes. Ordinary answer labels are suppressed only during an unfinished game; localized pin names and motion settings are respected. The compact camera dock no longer overlaps the game.

**Board, glossary, badges and readiness:** Show in 3D uses contextual navigation. Board filters/actions no longer offer chapters with no authored Board questions. Badge counts include the 19 learning badges rather than internal onboarding/tour/photo flags. Readiness counts authored items, and its existing weighting explanation covers levels without Board Q&A. Badge gradients and accessible labels are corrected; Night Owl copy matches its stored criterion.

**Grand Tour:** beat timing begins after scene readiness, pauses for hidden tabs/other surfaces and does not pass keys into underlying scene controls. Its progress strip represents the ten scripted levels. Exit restores prior focus as well as scene/simulation; pending wake locks cannot leak after exit or effect replay.

**Photo:** capture waits for a ready scene and retains metadata from the captured view. Retakes, layout/language changes and delayed compositions cannot export an obsolete image. Export becomes available only when the newest composition is drawn; captions and filenames use the captured scene.

**Sound and device lifecycle:** suspended audio contexts no longer accumulate scheduled one-shot sources. Disposal stops scheduling, and audio initialization failure leaves the sound state muted. Wake-lock requests are shared and generation-checked; standard and prefixed fullscreen state changes are observed.

All 80 English Board questions/model answers, 30 extra MCQ answers/explanations and 77 glossary definitions were reviewed. Bilingual structural checks cover the complete bank; Urdu prose received targeted reading, not a separate translation certification. The original content bank remains intact.

## 6. Verification and reproduction

The following checks were completed for this tuning pass. Commands run from the project folder after `npm ci`.

| Check | Result and scope |
| --- | --- |
| `npm run typecheck` | **PASS.** Combined TypeScript source. |
| `npm run verify -- --strict` | **PASS.** Registered content/relationship gate: **178 nodes and 7 missions**. |
| `npm run verify:learning` | **PASS.** **80 Board Q&A, 30 extra MCQs, 77 glossary extras, 19 badges**; IDs, bilingual fields, answer/reference contracts and attainability. |
| `npm run test:tuning` | **PASS.** Runs the six state, engine, exploration, simulation, missions and learning suites listed below. |
| `npm run test:state` | **PASS.** Corrupt/blocked storage, 200 transient updates without writes, progress deduplication, finite input ranges, all 14 initial routes, contextual links and actual host coordinator races with controlled hosts. |
| `npm run test:engine` | **PASS.** Contextual reveals, repeated-visit camera history, overview/presets, all 12 molecular overviews at six viewport sizes, transformed/morphing/instanced focus, nucleon glyph depth/orbits, cutaway picks, particle quality continuity, molecular skeleton counts and a real rejected lazy render followed by successful retry. Re-run after the final L12 framing repair. |
| `npm run test:exploration` | **PASS.** **14 connected levels**, physical branch/return history, **12 molecular models** and **13 neutral atoms**. |
| `npm run test:simulation` | **PASS — 3,555 assertions.** Existing numerical model and all five lab science helpers. |
| `npm run test:missions` | **PASS.** **7 missions, 62 steps and 21 recap selections**, plus lifecycle/state regressions. |
| `npm run test:learning` | **PASS.** Quiz deadlines/scoring, **135 playable specimen label rounds**, stale targets, badge/readiness accounting, wake-lock and audio lifecycles. |
| Production build | **PASS** including the L10/L12 label/footer and L14 glyph repairs, using the isolated output directory `.next-tuned`; the rebuild after the additional L12 overview repair also passed. A normal `npm run build` uses the project's default output directory. |
| InfoPanel DOM regression | **PASS.** Stale/superseded tutor answers, throwing optional host callback and English/Urdu keyboard tabs; zero page errors. |
| Lab/simulation DOM/SVG regression | **PASS — 18 groups.** All five practicals and viva flows, all four limiting variants, persistence/reset, clock/graphs, ticker ownership and recap focus; zero runtime errors. |
| Launcher validation | **PASS.** Invalid/out-of-range ports, occupied port and JavaScript syntax. Platform launchers also source-reviewed. |

`npm run check` combines typechecking and the standard contract gate. `npm run test:labs` runs only the five pure lab-science helper groups already included in `test:simulation`; it does not launch a browser or complete interactive practicals. The DOM/SVG harnesses are separate audit tools and are not part of `test:tuning`.

An additional deterministic L08 comparison simulated 120 seconds in linear and cyclic modes with 64-slot and 170-slot particle pools. Outputs matched exactly and neither pool recycled a slot. The allocator was therefore left unchanged; the repairs address actual quality-resize continuity and resource lifetime.

### Production browser integration — passed

<!-- FINAL_PRODUCTION_BROWSER_RESULTS_START -->
All listed browser checks passed, with no uncaught browser runtime errors in the completed runs. The final production build and engine regression suite were rerun after the last molecular-framing repair. The affected scenes were then checked again in the final build.

| Completed suite | Observed result |
| --- | --- |
| Scenes and navigation | **PASS.** All 14 levels, 12 material selections, 12 molecular selections, 13 atom selections and 13 nucleus selections. L08 Follow, four L09 camera presets, 13 leaf cutaway pick targets, repeated camera history, global search, phosphorus deep link and CAM branch deep link passed. |
| Scene menu fit | **PASS.** Every existing L03–L10 scene panel checked at both 390px and 320px widths. |
| Menus and responsive layout | **PASS.** 1440px, 390px and 320px checks of Home, Settings, element selection, simulation and mission controls; Urdu at 320px; Learn/Labs/Photo focus handoffs. |
| Real pointer/touch input | **PASS.** Cursor-directed wheel entry from a water molecule into its oxygen atom; right-drag pan remains after release; Home resets; native two-finger pinch uses its midpoint and proportional zoom; viewport resize retains WebGL. |
| Learning, Tour and Photo | **PASS.** Label-game isolation/context invalidation; actual Story 1080×1920 and Wide 1600×900 PNG downloads after rapid layout/retake changes; exam deadline after leaving its tab and closing Learn; glossary contextual reveal; all 21 existing Tour beats, completion, replay and exact scene/focus/simulation restoration. |
| Live scene/mission controls | **PASS — 6 groups.** L05 shape/Labels/time-lapse and prior-clock restoration; L08/L09 active flow across four High/Low graphics switches; L10 manual ledger steps, collapse/reopen and restart; mission pause/resume, previous/next and exact original simulation restoration. |
| Final visual and framing recheck | **PASS.** L10 ATP label no longer intersects its phase legend. L12 water/DNA captions fit in English and Urdu across 1200×800, 390×844, 320×740 and 740×390: 16 cases. Actual DNA/water menu selections reframe correctly on a phone; resize preserves a manually moved camera. O/Fe nucleon glyphs identify the visible frontmost particle in four default/side views. The corrected DNA views were visually reviewed in both portrait and short landscape. |
| InfoPanel and practicals | **PASS.** Separate DOM regressions cover stale tutor answers and bilingual keyboard tabs, plus all five labs/25 viva answers and the 18 lab/simulation check groups described above. |

The molecular-framing regression independently projects the displayed atom/glow borders of **all 12 molecules across six viewport sizes**. It checks the usable area above the existing footer and preserves the original desktop camera whenever it already fits. Manual zoom/pan, focus and saved-visit guards were also reviewed; the browser resize check confirms that a deliberately moved camera is retained.

The full aggregate regression suite passed during tuning; the engine suite, production build and affected-scene browser checks were repeated after the last visual/framing corrections. The final portable TypeScript configuration also passed typechecking. [Machine-readable verification results](docs/VERIFICATION.json) summarize the eight completed browser/DOM suites and the automated checks. [The coverage inventory](docs/TUNING_COVERAGE.md) records source-review depth. Device and service limits are listed below.
<!-- FINAL_PRODUCTION_BROWSER_RESULTS_END -->

## 7. Scientific corrections and practical limits

Three small L09 builder defects were corrected within the existing illustrative models:

- **Beta-carotene:** the old builder produced 41 carbon vertices and 13 double bonds despite its own description. It now has 40 carbon vertices, 11 C=C bonds and the valence pattern for 56 implicit hydrogens. The connectivity uses the chain and ring substituents in the [NIST Chemistry WebBook beta-carotene record](https://webbook.nist.gov/cgi/inchi?ID=C7235407).
- **Flavin core:** an unreachable conditional omitted its intended N3 atom. The four-nitrogen isoalloxazine core is restored and regression-checked against the formula in [EMBL-EBI ChEBI:37327](https://www.ebi.ac.uk/chebi/CHEBI%3A37327).
- **Phytol tail:** the double-bond index now matches the existing C2=C3 description instead of attaching it to C1=C2.

These corrections do not turn the procedural scenes into experimentally determined atom-by-atom reconstructions. Existing fragments, omitted hydrogens, schematic electron clouds, representative materials and separately enlarged nuclei remain deliberate educational approximations. See [the deep-exploration science notes](docs/DEEP_EXPLORATION_SCIENCE.md) and [the simulation model notes](src/features/life-zoom/simulation/MODEL.md).

Testing uses **Chromium**, including a software GPU for production 3D work and emulated viewport/touch settings. The separate DOM/SVG lab harness disables WebGL. Results do not establish physical-phone performance, hardware GPU compatibility or Safari behavior. There was no connected live host account/service; host persistence and tutor races use controlled mocks. Windows/macOS launchers were reviewed rather than run on those operating systems, and no native OS browser-opening result is claimed. Native sharing, real-device wake locks/fullscreen, installed speech voices and audible sound quality require device coverage.

The coverage is substantial but bounded: it does not exhaust every possible camera path, slider combination, low-memory condition, network failure or bilingual scientific sentence. [TUNING_COVERAGE.md](docs/TUNING_COVERAGE.md) records the inspection depth so source review, automated behavior checks and browser interaction evidence remain distinguishable.
