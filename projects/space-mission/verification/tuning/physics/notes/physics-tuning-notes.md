# Physics/science tuning coverage

Scope: existing Relativity, Orbital Mechanics, Stars & Sun, Extreme Physics, Observation and Planet Lab modules. No new product modules, features or content sections. Behavioral sources passed typecheck/tests; control-target sizing is included in the coordinated production build. Desktop and mobile functional verification and selected visual review are complete. All owned product sources are frozen.

## Verification completed

- Six-module existing-model baseline: **212 tests passed**.
- Final six-module run including regression tests: **223 tests passed, 0 failed**.
- Eleven new regressions cover retained-body buffer capacity, dead gravitational sources, proper-time accumulation, malformed saves in three mission systems, completed swept-area indexing, refresh-independent fixed-step integration, invalid editable distance domains, and isolated / pause-safe / refresh-independent Moon debris.
- `npm run typecheck`: passed after final source edits.
- `node --check scripts/tune-physics-checks.mjs`: passed.
- Scoped ESLint: final result separately recorded in `physics-final-lint.log`; the one existing expression error in the impact calculator was corrected. Fast-refresh helper-export warnings remain in existing helper files.
- Browser script: `scripts/tune-physics-checks.mjs URL --vp desktop|mobile [--only comma-separated-module-ids] [--shots directory]`. Uses real Menu → More navigation, all scene tabs/subtabs, real buttons, range keyboard min/max, numeric field edits, checkboxes, selectors, disclosure expansion, visible readout checks, screenshots, audio cleanup and viewport/buffer checks. Browser always closes in `finally`.
- Final sizing pass: 29 owned component files reviewed; TypeScript parsing is clean. Existing buttons/chips, navigation, disclosure rows, inputs and checkbox labels meet the 44 px target contract. The periodic table uses 44 px cells within its existing scrolling container. Range controls use `min-height` because the shared stylesheet separately assigns their height. Browser QA now measures effective target rectangles in each inspected view.
- Harness peer review corrected ambiguous Drop/Mars selections, case-transformed stat labels, stale clock publication and assertions that could pass from native range sanitization or static explanation text. Captures have a 35-second outer deadline; capture failures close and fail that viewport. `--no-shots` allows a functional pass followed by bounded selected visual captures.
- Full desktop functional run: **957 passing assertions**, with **3 harness failures** isolated to Observe. They came from inspecting the app's retained AudioContext instead of only the newly created chirp context, and inspecting a lazy toolkit loading placeholder before its real controls appeared. Both harness issues are corrected. The bounded desktop Observe rerun passed **252/252**. The other five modules completed with no failures.
- Full mobile functional run at **390 × 844, DPR 2: 982/982 assertions passed**, zero page/console errors. This run includes every scene tab/subtab and calculator panel, control-group editing, mission routes, reset/play/pause checks, effective 44 px targets and canvas backing dimensions.
- Reduced motion is enabled in functional QA to verify that explicit Play/Auto/Launch controls still respond. This is deterministic Chromium interaction coverage; it is not a claim of real-device performance coverage.
- Evidence: `physics-browser-desktop-full.log`, `physics-browser-observe-desktop-final.log`, `physics-browser-mobile-full.log`; corresponding `results.json` files are in `/workspace/screenshots/apsis-physics-desktop-full`, `/workspace/screenshots/apsis-physics-observe-desktop-final`, and `/workspace/screenshots/apsis-physics-mobile-full`.
- Initial selected visual pass: **60/60 checks passed**, 16 PNGs captured at desktop and phone sizes and manually inspected. This review exposed two readability details beyond root-level overflow: a long Planet rotation label crossed into the neighboring chart heading on phones, and Extreme's flex-shrunk tabs crowded the unbreakable Wormhole label. Both received narrow existing-layout fixes and are in `physics-final-visual-build.log`'s successful production build.
- Final bounded desktop/phone visual pass: **46/46 checks passed**, with 10 clean captures in `/workspace/screenshots/apsis-physics-visual-bounded-final`. Final phone images confirm the two-line rotation annotation and nonshrinking tab labels. Use this directory for Orbital, Stars, Extreme and Planet visuals, and `/workspace/screenshots/apsis-physics-visual-final` for unchanged Relativity/Observe visuals. No screenshots failed or timed out in these visual runs.
- Final production build includes all announced agent changes and root's pending Galaxy footer/scale-bar observer. Build evidence: `/workspace/scratch/bd02910250c4/physics-final-visual-build.log`. The two final readability components also pass their focused ESLint check; final whole-project typecheck passes in `physics-final-typecheck.log`.

## Relativity

Individually inspected:

- Fabric: all six body kinds; circular/rest drop; flick/tap selection; orbit/zoom/pinch; cancel gesture; pause, camera reset/top/side; clear/reset presets; GR strength, dent, ripple height, speed, spin; trails/rings; Mercury/disc/debris/merger effects; selected-body readouts; mission setup and Learn sheet.
- Lensing: all three presets; source drag/drift/alignment/ghost; mass/source/lens distances; real-angle readouts; Sun limb deflection and Shapiro calculation.
- Black hole: mass presets, inclination and progressive trace, beaming, shadow guide, numbers, local/orbiting clocks and redshift, Kerr spin readouts.
- Special relativity: cruise speed/presets, accumulating clocks, contraction, velocity composition, twin launch/reset/parameter changes, acceleration, eight light-time targets.
- Missions/persistence: progress, restarts, save loading, toast lifetime and unmount cleanup.

Corrections:

1. Enforced the actual 360-entry typed-buffer capacity even when all bodies are retained; reclaim dead/gas bodies then refuse unsafe overflow.
2. Dead sources no longer exert gravity or deform the fabric before compaction.
3. Pointer cancellation clears gestures without spawning a body; pointer coordinates track layout-scaled canvas dimensions.
4. Mission setup resumes the existing simulation; pause button now has an actionable accessible name; debris finds a live hole.
5. Lens distance sliders retain a stable preset-dependent maximum instead of irreversibly shrinking as their value decreases.
6. Ship proper time accumulates using each interval's speed instead of retroactively dividing its entire age by the current gamma.
7. Twin playback uses elapsed time, avoids updater side effects, disables duplicate launch and clears all completion fields on reset/edit.
8. Malformed saved completion values are ignored; completion ref is committed immediately; toast timeout has an unmount-safe owner.

Browser verification: desktop and phone passes cover all four views/sheets, lens presets and stable range bounds, input extremes, twin reset/duplicate-launch protection, monotonic clock readouts, all light-time buttons, Learn and all six mission starts. Selected visual QA waits for the ray-traced black-hole image to finish before capturing it. Arbitrary transformed touch gestures remain covered by source-coordinate review rather than a device stress test.

## Orbital Mechanics

Individually inspected:

- Kepler/conics: launch speed/angle, all four conic presets, speed, restart, equal-time wedges and two-area readout, energy/angular momentum plots, Kepler III table.
- Transfers: Hohmann, bi-elliptic, plane change, Oberth, staged rocket equation, slingshot; each preset, slider and checkbox.
- Lagrange/Roche: five system presets, mass ratio, zoom/rate, five insertion points and canvas insertion; forbidden-region map; Roche overflow; Trojan clouds; L1/L2 Lyapunov shooting and calculator.
- Tides/Kozai: heating, J2/sun-synchronous inclination, GR precession, Kozai inclination/evolution.
- Resonance: Laplace/detune, Kirkwood commensurabilities, eccentricity/detuning/apse controls, Pluto geometry, Saturn ring gaps.
- Chaos: generic/eight twin runs, perturbation size/rate, restart, Lyapunov readout; Euler/leapfrog/RK4 comparison, step size and restart.
- Missions: Mars launch/wait/result/reset; L2 manual and keyboard thrust, reference matching, fuel and restart; resonance kicks/reset; figure-eight trim/new case.
- Formula panel: body selection, altitude, speed/period outputs.

Corrections:

1. Equal-area readout now compares the last two **complete** wedges and never reads an unfinished or unused array region.
2. Canonical conic presets reset the launch angle and restart the trajectory, so Circle is actually circular.
3. Chaos and figure-eight animation use fractional-time carry instead of rounding each animation frame up to a full integration step; same elapsed time now means same state across refresh rates.
4. Lyapunov estimate reads the ring buffer chronologically and divides by sampled simulation timestamps.
5. Integrator comparison's stated orbital period corrected to its actual initial state (~3.42 time units).
6. Lagrange insertion is applied after initialization without a race-prone timeout; stale Lyapunov solutions clear while new parameters solve; equilibria are reused; mass-ratio bound stays at 0.5.
7. Kirkwood conjunction dots no longer destroy the orbit drawing path; the viewing extent includes Jupiter.
8. Separate plane-burn label matches the order actually calculated; rocket preset controls wrap on narrow viewports.
9. Formula-panel altitude clamps to the newly selected body's range; impossible sun-synchronous inclinations display an explanatory result.
10. Mars mission completes at encounter, with launch-time budget captured for the result. L2 arrows no longer hijack focused range/number/select inputs.

Browser verification: desktop and phone passes cover conics and complete swept-area output, all six transfer calculators, Lagrange modes/presets/insertion-point controls, tides, all resonance views, both chaos systems/integrator controls, all four mission control groups and body-dependent formula limits. Every inspected view passes finite-readout, effective target, layout and canvas-buffer checks. Long-duration chaotic trajectories are outside this UI pass.

## Stars & Sun

Individually inspected:

- HR: O/B/A/F/G/K/M and brown dwarf, log mass, tap selection, life progress, play/pause, phase/age/fate readouts.
- Fusion: gated six-stage burning sequence/reset, onion shell selection, all element-origin filters and per-element display, binding-energy view.
- Limits: mass ruler and threshold selection, Jeans/Eddington inputs, white dwarf manual/auto accretion/reset, neutrino collapse/replay/distance.
- Sun: seven interior layers/tap selection, photon walk; cycle controls; five-region flare game, choices/reveal/new day; CME launch/speed/presets; heliosphere object selection; Earth/aurora controls.
- Birth: stage scrub/play, cluster sampling/clear and IMF summary.
- Mission cards, progress saves and codex search/empty state/expanded facts.

Corrections:

1. Mission toast dismissal no longer cancels itself when completing the mission updates the mission state.
2. Invalid/null/foreign mission saves cannot break scene initialization.
3. Explicit existing Play/Auto/Collapse/Launch actions can run under reduced-motion preference while ambient animation remains frozen.
4. Brown-dwarf preset synchronizes the live progress ref and pauses previous playback; manual mass edits pause playback; diagram picking uses layout coordinates.
5. Interior photon walk consumes a time-based step budget, independent of animation refresh rate.
6. Changing CME speed/preset clears the previous launch rather than rewriting that flight's elapsed-hours display.

Browser verification: desktop and phone passes cover all spectral-class presets, brown-dwarf state, explicit Play under reduced motion, fusion gating/views, manual white-dwarf ignition/reset/auto controls, core-collapse Replay, every Sun view, all flare forecasts/new day, CME preset readouts, cloud/cluster actions, mission routes and codex search/expansion. The periodic table receives separate visual review after its target-size correction.

## Extreme Physics

Individually inspected:

- Hawking: all mass presets, scrub/run/pause/reset/replay, lifetime/power/entropy/CMB readouts, three mission windows and saved completion.
- Wormhole: ER and traversable modes, angle and throat radius, geometry/traveller, status labels.
- Warp: speed, radius, steepness and zero-speed displacement.
- Kardashev: growth/year/power controls, Dyson calculator, probe travel calculator.
- Atlas: established calculators/types/timeline/entries, dark candidate comparison cap and disclosures, speculative Big Rip inputs, both quizzes and resets.

Corrections:

1. A zero warp-speed setting no longer moves the bubble because of an unconditional base drift.
2. Mountain preset now sets exactly 10^11 kg, matching its label.
3. Existing Hawking lifetime explanation corrected algebraically: at 99% lifetime about 22% of initial mass remains.
4. Saved mission IDs are filtered to known stages and de-duplicated.
5. Scene tabs no longer shrink below their label width in the existing horizontal scroll row; the phone Wormhole label stays inside its button.

Browser verification: desktop and phone passes confirm preset values, Hawking completion/reset, both wormhole geometries, warp and Kardashev inputs, atlas calculators/entries, capped candidate comparison and both quiz/reset paths. The zero-speed drift correction is verified from its direct numerical update; the reduced-motion browser pass does not claim a normal-motion displacement measurement.

## Observation

Individually inspected:

- Spectrum bands, wavelength slider, active-band content, atmospheric strip and visible spectrum.
- Blackbody six presets, temperature/radius, normalization, spectral class/colour and luminosity.
- Spectra: star/nebula/lamp, temperature/redshift, element overlays, auto-identification.
- Redshift: Doppler, cosmology/presets/H0, Hubble fit/data controls.
- Distance ladder: all six methods, numeric fields, uncertainty, domain/validity outputs and Hubble-tension display.
- Exoplanets: all six method simulations, all parameter controls, planet/coronagraph toggles; detective choice/check/follow-up/next.
- Instruments: all filters/cards; resolution presets/aperture/wavelength/seeing/AO and target choices; chirp masses/play/stop.
- All four missions, randomization, hints, inputs/fit/check and persistence.
- Quick calculator panel.

Corrections:

1. Canvas resize uses the same elapsed-time origin as animation; resizing no longer briefly jumps to wall-clock uptime. Hidden time is excluded.
2. Distance/redshift/parallax/Cepheid helpers reject invalid domains; a zero/negative Cepheid period renders a clean invalid state instead of a NaN magnitude.
3. Wavelength editing updates the active band and correctly includes the longest radio boundary.
4. Blackbody preset highlighting tolerates log/power roundoff; the intended glow uses valid CSS colour syntax.
5. Cosmological slider includes both z=0 and its existing z=10 preset.
6. Chirp sound is idempotently stopped/disconnected/closed on parameter change and unmount; suspended audio contexts resume on user play.
7. Invalid mission saves are filtered before use.

Browser verification: desktop followup and full phone pass cover every tab/method/rung, preset active state and valid glow, numeric-domain rejection and recovery, instrument filters/disclosures/calculators, newly created chirp-context closure after leaving Instruments, four mission input groups and the quick toolkit. A separate 390 px Cepheid check also verifies inner scroll width and each control's card boundary; its captured form fits correctly, so no speculative layout rewrite was applied.

## Planet Lab

Individually inspected:

- Worlds: all world cutaways/layers/atmosphere/field, gravity/escape comparison, rotation/tilt/latitude, ocean body/flex/plume.
- Earth: spreading/subduction/collision/hotspot and rate/pause; atmosphere height; tides; Milankovitch time/scrub/play.
- Climate: Earth/Venus/Mars grey atmosphere, albedo/opacity; snowball/runaway time evolution/reset; HZ presets; atmospheric loss species/exosphere/field/time; Mars warming inputs and mission.
- Impacts: five presets, size/speed/angle/material, Earth/Moon target, crater/airburst stages, reset and calculators.
- Defence: locked mission/free target, warning time, impactors/mass/speed, tractor mass/time, launch/random-beta result/reset.
- Moon: phase scrub/animate/pause, eclipse mission and upcoming catalogue/saros selection, recession/time, giant-impact replay.
- Sky/life: comet tails, shower/date/peak selection, meteorites, Drake inputs and existing life/biosignature cards.
- Mission list/reset, tools panel's impact/Torino/Drake/gravity/eclipse sections.

Corrections:

1. Moon phases and tides pause at their current age and resume from the chosen age; Milankovitch playback starts/stops at the selected date.
2. Venus's 177-degree axial tilt fits the existing what-if slider and retrograde effective obliquity is handled consistently.
3. Plume and meteor particles are per-instance, initialize before integration and reset when their layout/source changes.
4. Snowball live absorbed-flux readout refreshes as temperature evolves; freeze/reset updates its visible state immediately.
5. Impact preset highlighting/description stays synchronized with manual edits and reset.
6. Giant-impact debris is isolated per replay and advances a fixed physical timestep budget; rendering with dt=0 never integrates particles. Same elapsed time gives identical states at 30 and 144 Hz.
7. Eclipse diagram nodes now sit at actual crossings of the depicted orbital and ecliptic planes.
8. Unknown/non-array mission-save content is ignored.
9. On narrow canvases, the rotation direction and day length use two existing annotation lines, keeping them out of the adjacent sunlight-chart heading.

Browser verification: desktop and phone passes cover every view, Venus tilt, chosen-date/phase continuation in cycles and tides, Moon animation and pause, climate freeze/reset, impact presets/reset, locked defence target and launch/reset, giant-impact Replay, all sky/life views, mission routing/progress reset and every tools-panel section. Backing-buffer and effective-target checks pass at both viewport sizes.

## Cross-module canvas correction

Relativity, Orbital Mechanics, Astro, Observe and Planet Lab backing buffers now use `clientWidth/clientHeight`, so temporary navigation transforms do not resize physics/drawing coordinates. Pointer helpers that mix drawing offsets with DOM positions convert the screen point to those layout coordinates. Extreme already used layout dimensions.

## Remaining accuracy/performance boundaries

This pass tunes existing models and UI behavior. It does not replace their documented approximations, expand the content, or claim a fresh literature verification of every stored scientific fact. Long real-phone performance and sound-device behavior require actual-device confirmation; software-rendered Chromium is used for deterministic interaction and rendering regressions.
