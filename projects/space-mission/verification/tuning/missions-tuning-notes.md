# Missions module tuning audit

Scope: existing Deep, Launch, Craft and Journeys modules only. No new scenes, destinations, vehicles, physics models or accounts. App source is frozen. This agent's browser and server are closed; the browser/build slot was explicitly released to root/support.

## Concrete repairs

### Deep

- Shared canvas loop uses layout dimensions (`clientWidth/clientHeight`), cancels its animation frame while the document is hidden, and resets elapsed time on visibility restoration.
- Existing chip, button and slider targets now meet 44 px height. Drake's three tabs wrap inside the narrow panel.
- Final hit-area audit found the shared unlayered range CSS overrode `h-11`, producing 28 px ranges. Shared Deep ranges now enforce `min-h-11`; Atlas's short “Hide” disclosure also enforces 44 px width. These final sizing changes passed the coordinated followup check described below.
- Exoplanet Atlas starts paused under reduced motion, while an explicit Play command works. Pause also freezes its pulsar/selection decorations, so the full diagram obeys the control.
- Formation configuration edits reset the displayed experiment and stale outcome. Mass/start/disc controls are visibly disabled while running, instead of looking active while ignoring input. Migration pauses while its other tab is shown. Final telemetry uses the final planet location/gap instead of silently reverting to the starting values.
- Migration terminal states keep their actual completion time; subsequent steps no longer extend it or drift a finished result. Invalid elapsed times cannot corrupt a state.
- Roche Reset clears accumulated fractional timesteps. Manual density edits clear the old named preset highlight. Tidal-locking caption describes the same face rather than claiming the arbitrarily placed flag always faces the primary.
- Stellar Zoo releases a cancelled/lost pointer drag.
- Successful existing sandbox Spawn actions close their panel and reveal the sandbox through the established `apsis:open-scene {id:'sandbox'}` navigation event. Additive spawning still preserves existing bodies.
- Actual menu navigation exposed an existing inaccessible panel: the shared menu excluded its entire Sandbox group. Parent/root restored the existing group's menu listing so this panel can be reached; this agent verifies the resulting Spawn flow.

### Launch

- Mission ratings validate known IDs and integer ratings in [1,3]. Existing plain-map saves migrate without data loss to `{version:1,stars:{...}}` at the same key, `launch:mission-stars`. Invalid/blocked storage is safe. Best scores merge with stored values and other mounted simple/advanced views, so worse or stale results cannot overwrite better progress.
- New launch / mission / vehicle handoffs clear queued safety triggers rather than applying an old failure to a new flight.
- New launch, new setup, Advanced/tab navigation and successful capsule/Shuttle Return actions invalidate the previous pending Earth-orbit handoff. They work with the dock's payload-identity check so a five-second success redirect cannot interrupt the user's newer action.
- Workshop site changes clamp the actual azimuth to the site's slider range.
- Custom workshop handoff shows its actual rocket name in Vehicle and retains the workshop payload rather than an empty option and a slider value below its minimum.
- Payload slider resolution matches each of all 18 vehicles; tiny Vanguard payloads use kilogram-scale precision, and all default payloads lie exactly on valid input steps. Payload labels below a tonne use kg.
- The rocket-equation calculator clamps final mass when initial mass is lowered, retaining a physically ordered pair of inputs.
- Pending preview/autotune/test timers are cancelled when their view unmounts. Start/Fly is disabled during an outstanding calculation.
- Sound mute persists when flight views remount. Hidden/unmounted flights stop rumble and pending cues; unmuting mid-ascent restarts the rumble correctly. Rejected audio-resume promises cannot escape as unhandled errors.
- Mobile flight canvas/toolbar scroll normally instead of occupying most of the screen as a sticky block, keeping lower result/telemetry controls reachable. Existing controls have 44 px targets.
- Section and new-flight changes reset the advanced Launch scroller. Screenshot review caught Workshop opening halfway down because the previous panel's scroll position was retained.
- Launch selects expose a concise accessible name rather than including every option in their wrapping label.
- Final hit-area audit enforces 44 px minimum height on shared Launch ranges and Hint/Missions disclosures, and minimum width on short rate buttons; Safety card buttons also have an explicit 44 px minimum. Existing checkbox labels remain 44 px with small native checkbox visuals.
- Removed the simple-mode Read-details button that had a no-op callback; advanced Read-details remains. Removed implementation/event-name chatter from the orbit-success card.
- Launch and graph canvas buffers use layout dimensions; hidden graph/UI updates skip drawing/state work. Rounded window times carry 60 minutes into the next hour.

### Craft

- Playback, timeline scrubbing and historical date-jump controls now share the actual simulation clock. Manual scrubs/jumps while playing are no longer overwritten by a stale internal clock.
- Play at today's endpoint restarts from the timeline beginning instead of immediately stopping.
- Selecting a far-side lander rotates its body view to the site's latitude/longitude; selection also focuses correctly when opening/resizing the map. Users can still choose a different body explicitly.
- Hidden map/sprite loops stop, resume without adding background time, and clear stale pointer gestures.
- Pointer cancellation no longer triggers a spurious craft selection.
- Unlocated-craft lists refresh when their IDs change, even if their count is the same. Body gradients are invalidated after resize.
- Existing filters, timeline buttons, craft rows, zoom controls and close actions have 44 px targets and pressed states. Long body-selector rows are bounded/scrollable on desktop. The map's empty filter result now has a readable message.
- Final hit-area audit enforces minimum height on the timeline range and minimum width on short filter chips/Now, avoiding the shared range-height override and narrow “all” label.

### Journeys

- Audited all seven destinations, Hohmann/window calculations, trial/arrival/Next/Exit paths, progress/stars merge and blocked storage, result layout, and the 16 visible-second analytic timer. No source change warranted; preserved behavior exactly.

## Coverage inventory

| Module surface | Existing controls/content audited | Browser interaction script coverage |
|---|---|---|
| Deep Exoplanet Atlas | Every system, selected planet stats, HZ/log toggles, speed/pause, habitability explanation | Every system; both scale toggles; explicit Play under reduced motion; pause canvas invariance; explanation; viewport |
| Deep Formation | Migration run/reset and all mass/orbit/disc/speed controls; ring-gap tab/masses; result state | Configuration/preview reset, disabled active inputs, reduced-motion result, all four ring masses, run/reset |
| Deep Roche | Three density presets, four strengths, manual ratio/decay/speed, nudge/play/pause/reset; five locking cases | All presets/cases and existing action controls; custom ratio indicator; finite telemetry |
| Deep Stellar Zoo | All star selections, zoom/pan/cancel, all nebula types/objects | Every star and nebula; zoom buttons; viewport capture |
| Deep Phenomena | Eleven phenomena, scrub/play/pause/speed, deterministic TDE drawing | All eleven at start/middle/end; playback/pause; finite canvas behavior |
| Deep Missions | Six TRAPPIST ratios/reset/hints/HZ, five habitable targets/distance/HZ | Solve all six resonance ratios, reset, solve all five habitable stars, hints |
| Deep Drake/Fermi/SETI | Three presets, seven inputs, uncertainty, all three tabs | All presets, all seven slider bounds, all tabs, panel width |
| Deep Sandbox | All catalogue systems and two evolved-star spawners, clear/additive behavior | Real TRAPPIST clear-spawn and additive red giant reveal; pure spawn tests exercise all systems |
| Launch simple | All 18 spacecraft, five playable missions/free fly, Launch, Pause/Resume, Sound, Abort, New launch, Advanced | Every spacecraft, compatible mission locking, real capsule escape, clock pause/resume, sound persistence |
| Launch advanced setup | Vehicle/payload, site/azimuth, target/window, guidance, recovery/bucket, Preview/Auto-tune/Reset, countdown | Site handoff, custom payload/name, Preview/Auto-tune/Reset, countdown |
| Launch flight | Six cameras, six speeds, countdown next/auto/scrub, explain/all steps/log/graphs, safety/return/results | Six cameras and six rates, Explain/All steps, weather scrub, reset; pure tests exercise full ascent, booster, escape, capsule and glide returns |
| Launch vehicles/sites/missions/safety | All cards, facts, selections, fly/site actions, mission records, safety triggers | All 18 vehicle disclosures, all 10 sites, six mission cards, every safety/history disclosure |
| Launch workshop | Eight engines, three stages add/remove, payload/site/azimuth, fairing/bucket, hints/test/reset/fly | Every engine, third stage add/remove, site clamp, toggles, complete test, custom handoff |
| Launch reference | Rocket equation and azimuth calculators, search/disclosures | Bounds of all five inputs, dependent mass correction, search/disclosure |
| Craft Map | Date jumps/slider/Now, play/pause/speeds, search/facets/clear, selection/details, body view, scale/zoom/drag/pinch/cancel | Playback-end restart, live date jumps/scrub, pause/speeds/Now, search/clear/empty state, actual painted far-side lander, alternate-body selection, scale/zoom |
| Craft Atlas | Search, agency/destination/decade/status/crew filters, date, selection/detail/close | Every facet button, Voyager details/distances, no-match recovery, viewport |
| Journeys | Seven destinations, wait/launch, details, flying progress, hit/miss/retry, saved best stars, Next/Destinations/Exit | All seven windows (including repeated Wait), every model disclosure, one unaccelerated 16-visible-second flight per viewport with hidden-time check, Next/cancel, stars |

## Completed pre-browser validation

- `node --experimental-strip-types --no-warnings --test src/modules/deep/deep.test.ts src/modules/deep/phenomena-draw.test.ts src/modules/deep/spawn.test.ts src/modules/launch/launch.test.ts src/modules/launch/stars.test.ts src/modules/craft/craft.test.ts src/modules/journeys/physics.test.ts src/modules/journeys/store.test.ts`: **121 passed, 0 failed**.
- `npm run typecheck`: exit 0.
- `node --check scripts/tune-missions-checks.mjs`: exit 0.
- Logs in scratch: `missions-tuning-unit.log`, `missions-tuning-typecheck.log`.
- Browser suite: `scripts/tune-missions-checks.mjs URL --vp desktop|mobile [--only deep,craft,launch,journeys] [--shots /workspace/screenshots/...]`. Browser lifecycle is protected by finally.
- Final followup typecheck and coordinated production build both exited 0 (`missions-tuning-typecheck-final.log`, `missions-tuning-build.log`).

## Completed functional browser verification

- **Desktop: 272 unique functional assertions passed**, across sequential original and bounded correction runs at 1280 × 800. The exact assertion titles and final successful source-log mapping are in `missions-tuning-desktop-coverage.json` (272 passed, 0 remaining failed assertions).
- **Final bounded desktop production rerun: 107 passed, 0 failed**, covering restored Sandbox navigation/spawning and Launch's refined UI. Log: `missions-tuning-desktop-final.log`.
- **Full mobile production suite: 272 passed, 0 failed**, at 390 × 844 with touch/mobile emulation and DPR 2. Log: `missions-tuning-mobile.log`.
- Both viewports completed a real Moon Journey in **16.6 wall seconds including a 0.5-second hidden interval**. Hidden time did not advance the visible-second timer, the arrival saved three stars, and cancelling the next trip awarded no stars.
- **Zero runtime or local-asset errors** in the exercised functional flows.
- Screenshots under `/workspace/screenshots/apsis-tuning-missions/` were visually reviewed for Atlas, Formation, Drake, Craft far-side focus/Atlas and Launch Workshop/reference on relevant viewports. Controls and explanatory content fit; scrollable details remained reachable.
- Initial diagnostics are preserved in `missions-tuning-desktop.log` and `missions-tuning-desktop-rerun.log`. These identified the actual missing Sandbox menu entry, plus harness assumptions (Map's optional heading; Select accessible names; software-renderer stability deadline; waiting for Launch's existing 8 Hz UI refresh). The corrected assertions wait for observable UI state.
- Harness navigation uses actual Menu/More buttons, native controls and real UI actions. It never speeds up the simulation clock. The additive Sandbox check pauses through the actual toolbar before adding a centrally overlapping star, so collision physics cannot invalidate a spawn-count assertion.

## Final hit-area followup: completed, 40/40 passed

The focused production sweep (`--only targets`) measured the existing controls rather than judging native checkbox visuals from screenshots:

- Deep Clear, Launch setup bucket, Workshop fairing and Workshop bucket labels were all **44 px high**. Clicking the empty top-right padding of each label correctly toggled its native checkbox. No checkbox-source change was warranted.
- Nine genuine misses were measured: three shared ranges at **28 px high**; Atlas Hide at **26.1 px wide**; Craft “all” at **34.9 px wide**; Launch 1x at **35.2 px wide**; three Hint/Missions disclosures at **16 px high**.
- Bounded source fixes were saved in the already-owned Deep/Launch/Craft UI files: explicit minimum heights/widths and disclosure padding, with no model/state/content changes. Journeys remained unchanged and its disclosure already measured 44 px high.
- Baseline measurement log: `missions-tuning-targets-before.log` (**11 passed, 9 measured sizing failures**). This is intentionally the pre-fix production build; the source corrections had not yet been rebuilt.
- Support completed the followup against its fresh coordinated production build: **40 passed, 0 failed (20 desktop + 20 mobile)**, with **zero runtime or local-asset errors**. Every corrected hit area met the threshold, and all native checkbox label-padding actions passed. Final log: `missions-targets-after-support.log`.
- The completed command was `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run check:browser -- --built --suite missions --only targets`. It runs the bounded target check on desktop and mobile sequentially and closes each browser in finally. Support confirmed that its browser/server closed and the slot was released to root.
- The full functional flows needed no repetition for these sizing-only edits. No missions-module verification remains pending.

Separate root-world layout followup: after the read-only source review, root reproduced Solar's simultaneous mission/selected-body card overlap in an actual mobile PNG and replaced the fixed offset with a bounded mobile stack. Root completed production verification on both desktop and mobile: mission/body-card separation, expanded controls and footer-width checks passed. The final world gate, `tune-gate-worlds-solar-galaxy-timeline.log`, completed with **96 passed, 0 failed**. The staged world manifest, `worlds-tuning-coverage.json`, records **128 unique successful names per viewport (256 viewport/assertion pairs)** with identical desktop/mobile name sets and no missing names; earlier failed overall attempts remain preserved in its source summaries.

## Evidence files

All text logs and notes below are under `/workspace/scratch/bd02910250c4/`:

- `missions-tuning-unit.log`: 121 targeted Node tests passed.
- `missions-tuning-typecheck.log`, `missions-tuning-typecheck-final.log`: typecheck passed before/after functional refinements.
- `missions-tuning-build.log`: coordinated production build passed.
- `missions-tuning-desktop.log`, `missions-tuning-desktop-rerun.log`: original diagnostics and broad desktop functional coverage.
- `missions-tuning-desktop-final.log`: final bounded desktop 107/107.
- `missions-tuning-desktop-coverage.json`: exact 272-title desktop coverage/result/log map.
- `missions-tuning-mobile.log`: full mobile 272/272.
- `missions-tuning-targets-before.log`: pre-fix diagnostic measurements, **11 passed and 9 sizing failures**; retained as the baseline evidence.
- `missions-targets-after-support.log`: completed fresh-build followup, **40/40 passed** across desktop/mobile, with zero runtime/local-asset errors.
- `missions-tuning-notes.md`: this per-module coverage and change record.

The executable suite is `/workspace/scratch/bd02910250c4/apsis/scripts/tune-missions-checks.mjs`.

## Limits

Scientific datasets, dates and illustrative-model assumptions were preserved. This is software Chromium desktop/mobile viewport testing, not physical phone, iOS/Safari or native Windows testing. The old manual Earth–Moon mission is outside this agent's ownership and remains preserved.
