# Apsis tuning pass — 6 December 2026

## Scope

This pass tunes the existing app. The same 20 modules, scenes, destinations,
vehicles, catalogue content and advanced/manual flows are retained. No new
product module, feature section, account, integration or dependency was added.
Changes focus on concrete state, input, persistence, accessibility, layout,
audio and rendering defects found by inspecting each existing module.

`VALIDATION.md` is the authoritative final test record. Browser scripts exercise
real controls and inspect their resulting state; the older all-scenes smoke
suite remains a separate broad navigation check. These checks cover the listed
flows and numerical regressions, not every possible continuous input value or
physical device.

## Module-by-module work

| Existing module | Individual review and tuning |
| --- | --- |
| Orbit | Explore camera presets, constellation layers, density, orbit types and Kessler controls; Fly steering/thrust, planners, missions and docking; launch/reset; re-entry. Held keys release on blur/hide, simultaneous thrust keys remain consistent, active tabs preserve flight, stale reset state clears, and re-entry reset preserves the incoming flight state. Re-entry prediction is recomputed only when its inputs change. |
| Solar | Bodies, five mission setups, View flags, follow/fit, speed/pause, gestures and clear/reset. Reset synchronizes flags/tool/selection; mission start resumes its clock; vanished bodies and probes are cleaned up; UI state reflects interrupted Follow. Initial engine allocation is reused. Mission and expanded body-detail cards form a bounded, scrollable mobile stack, so their actual heights cannot overlap; desktop positioning is retained. |
| Local space | Traveller/star markers, details, cursor zoom, touch drag/pinch/cancel and visibility. Touch panning uses real pointer coordinates and captured gestures; a pinch cannot become a tap. Static rings, labels and glows are cached, with only Voyager's small beacon patch animated at rest. |
| Galaxy | All layers, orientation, rotation curve, four tools, rates/year demo, missions, object navigation and S2. Dense star/glow/dust rendering is reused when unchanged; camera/time/layer/reset changes invalidate it. Saved missions are validated; reset clears stale clocks/endpoints; a final demo frame cannot overshoot the physical endpoint. Cluster visibility, pinch deltas, manual camera control and S2 pause/play are consistent. Distance rings and waves draw only visible ellipse arcs during deep zoom; footer hints remain above the actual control height. |
| Cosmos | Universe map, all scale controls, collision timeline, ten exotic views/variants, chirp, ladder/missions and Cosmic Timeline. Touch panning and wheel units are consistent; malformed mission data is ignored; reduced-motion playback honors explicit actions; chirp resources close on replacement, hide and exit. Existing time and explanatory controls retain their content. |
| Deep | Exoplanet Atlas, migration/rings, Roche/locking, Stellar Zoo/nebulae, phenomena, resonance/habitable missions, Drake/Fermi/SETI and sandbox catalogue. Input edits clear stale previews/results, active inputs are truthful, finished migration stops drifting, reset clears time carry, reduced-motion Play works, and successful spawning reveals the existing sandbox. |
| Launch | Simple mode, all 18 vehicles, missions, advanced setup/flight, sites, safety/history, workshop and reference calculators. Ratings validate/migrate/merge; payloads and azimuths fit their true bounds; custom workshop rockets retain their name/payload; stale triggers/timers and old orbit handoffs cannot affect a fresh flight or Return action; sound stops correctly. Tab scroll and accessible labels are reviewed in the interaction pass. |
| Craft | Mission Map date/play/scrub/jumps, filters, selected craft and body view; Craft Atlas facets/details. The timeline has one clock, Play restarts correctly at its endpoint, a selected far-side lander is brought into view, cancelled input cannot select, hidden loops stop, and empty/changing result lists refresh correctly. |
| Journeys | All seven destinations, launch windows, waiting, details, flying, arrival/miss, retry/next, saved stars and exit. The existing Hohmann model and 16 active-visible-second flight are preserved; this module did not need new product code. |
| Relativity | Fabric, Lensing, Black Hole, Special Relativity, missions and learning controls. Body capacity matches allocated integrator buffers, dead sources stop contributing, cancelled gestures do not drop bodies, proper time accumulates across speed changes, twin reset clears completion, lens ranges stay stable and mission saves are validated. |
| Orbital mechanics | Conics, transfer calculators, Lagrange/Roche, tides/Kozai, resonance, chaos/integrators, missions and formulas. Completed swept areas are compared correctly; presets reset launch angle; fixed-step carry removes refresh-rate drift; Lyapunov history is chronological; stale solutions clear; editable domains and focused-input keyboard behavior are consistent. |
| Stars & Sun | HR, fusion, element filters, limits/accretion/neutrinos, Sun interior/cycle/flare/CME, star birth and missions. Toast ownership is fixed, saved data is validated, explicit playback works with reduced motion, mass/preset edits synchronize live state, photon steps use elapsed time and changing CME setup clears a prior run. |
| Extreme physics | Hawking, wormholes, warp, Kardashev, reference/compare/quiz panels. Zero warp speed is stationary, preset values and lifetime math match displayed labels, saved completions are validated and existing controls/layouts are checked at both viewports. |
| Observation | Telescope/image controls, photometry/transits, spectroscopy, distances, gravitational waves and missions. Numeric domains and invalid readouts are handled, saved data is validated, and chirp/audio contexts are stopped and closed when their view exits. |
| Planet science | Existing interior, climate, tides, Moon/impact and orbital-cycle views. Pause/play resumes the same phase; debris is isolated per simulation and uses fixed-step carry; parameter resets, saved progress, canvas sizes and mobile controls are consistent. |
| Campaign | Campaign, daily, pause/retry, achievements, save/reset and Welcome. Snapshot identity now updates unlock/next-mission consumers; reset cannot reimport old base completions; Welcome handles Escape in both scene and overlay form, preserving the panel beneath an overlay; the earlier queued sandbox navigation and wall-time notification expiry are preserved. |
| Codex | Search, filters, entry/detail selection, discovery/favourites/quiz and progress reset. Stored state and input/overlay behavior are reviewed; reset keeps the existing documented scope. |
| Classroom | Teacher/student/join, lesson/quiz presentation, custom content, progress import/export and worksheets in existing languages. Malformed input is validated; best scores survive merges; custom-only worksheets render; language changes refresh bank questions without losing answer order; scenario belts are applied; mixed class-code snapshots survive joining. |
| Settings | Existing settings tabs and their shared Classroom/Polish stores. Reset scope remains unchanged; labels correctly describe app-wide accessibility, and preferences and controls are verified through their existing UI. |
| Polish | Audio, quality, palettes, accessibility, tutorial, shortcuts, overlays and lifecycle. Reset updates the live audio graph; quality readouts match manual settings; reduced-motion overrides are coherent; observers/timers/bindings clean up; dialogs appear above side panels and Escape dismisses the proper layer. |

## Shared app work

- Departing scenes retain their last frame and stop covered canvas loops.
  Classroom presentation pauses the covered world/sandbox and restores it on exit.
- Escape respects an active presentation or modal; reopening the same destination
  closes its old menu/panel. Delayed orbit handoff is owned, cancelled and guarded
  against a replacement launch.
- The sandbox menu is bounded by the space below its existing anchor, so lower
  More entries remain reachable instead of extending beneath the viewport.
- Sandbox cancellation never spawns/flings/deletes a body. Blur releases held
  bodies and pointer state. Keyboard shortcuts respect editable controls and
  repeated Space does not repeatedly toggle Pause.
- Existing interactive targets and scroll containers are tuned for phone use.
  The 44 px target floor survives reduced text size, and enlarged Galaxy
  control rows can wrap instead of extending beyond the screen.
  Galaxy's scale bar follows the footer's actual height, including Fling controls.
  Canvas buffers use layout dimensions so CSS zoom does not change resolution.
- Debug bridges, scroll handlers, HUD observers and audio resources have explicit
  ownership/cleanup. Diagnostic hooks and new regression scripts are internal QA,
  not new product controls.

## Performance measurement

The final reproducible browser sample and its limits are recorded in
`VALIDATION.md`. The dense Galaxy and Local caches preserve their existing
appearance while avoiding repeated work. Screenshot captures are appearance
checks; they do not establish frame rate. Software-rendered desktop/mobile
viewports do not substitute for physical Android, iPhone/Safari or native
Windows testing.
