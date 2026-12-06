# Support module tuning — audit and verification record

User scope: tune the existing app only. No modules, integrations, content collections, or product features added.

## Validation status

- App source frozen after real-browser tuning and verification.
- `npm run typecheck`: passed.
- Focused unit/logic tests: **164 passed, 0 failed** (20 added regressions): Campaign 62; Codex 17; Classroom 35; Polish 50. Settings uses the Classroom/Polish stores.
- `node --check scripts/tune-support-checks.mjs`: passed.
- Browser verification completed in staged passes: full mobile **196/196**; clean desktop Campaign/Classroom delta **85/85** plus earlier successful desktop Codex/Settings groups; final-build minimum-text/visual checks **18/18** across both viewports. Exact successful assertion provenance is recorded in the per-viewport coverage JSON files.
- Final production build passed. Desktop and mobile 140% Settings screenshots were inspected. Minimum 85% text retains ≥44 px Access/Sky hit areas on both viewports.
- Browser script accepts URL as argv2, `--vp desktop|mobile`, `--shots`, and optional `--only campaign,codex,settings,classroom` or `--only visuals`. Parent runner supports `--suite support`. All browser work used the allocated sole slot.

## Campaign

Audited existing controls/groups: Welcome start/continue, Daily, Campaign map, Free sandbox; chapter disclosure, mission locks, recommendation, Play/Replay; active mission progress/time/spawn count, Pause, Retry, Map, Quit, result/next mission; all trophy category filters and secret/visible progression; daily generation/date/streak/history; statistics; file and pasted import/export, clipboard, Reset/cancel, Welcome reopen; save migration/corrupt/blocked storage; external event counting and wall-clock toast expiry.

Concrete fixes:

- Save snapshots clone mission records/maps, daily records, achievements and counters. React's memoised chapter locks and recommendations now receive new identities, and previous snapshots remain immutable after live progress changes.
- Reset/import cancels the old in-flight mission, clears queued notifications and achievement hold baselines. An old mission cannot complete into the newly reset/imported save.
- Runtime remembers already observed base-sandbox completions; its two-second sync no longer restores old progress after Reset, while newly completed base missions continue to sync.
- Unreadable imported files return a readable error and reset the input for retry.
- Welcome portal now layers above the module side panel on mobile.
- Preserved queued sandbox navigation after successful launch and wall-time toast expiry from the prior delivery.

Unit checks include actual engine mission completion, star rating, paused clocks, Retry/Daily, imported snapshots, blocked storage, new/old base mission synchronisation and reset cancellation.

## Codex

Audited existing controls/groups: search (prefix/typo/multiword), category/status/favourites filters, sort order, locked/unlocked detail, discovery and related-entry rules, NEW badges, favourite/copy/share, timeline scrubber/date shortcuts/earlier history, quiz pool/spoilers/questions/feedback/replay/results, reveal-all and reset/cancel.

Concrete fixes:

- Stored unlock timestamps, favourite IDs, fresh IDs and quiz scores now validate field types and ranges; duplicates and prototype keys are rejected, orphan fresh markers removed, impossible/NaN quiz scores prevented.
- Malformed external discovery event details cannot crash the store or introduce nonstring IDs.
- Sandbox discovery scans only run while that sandbox is actually visible. Hidden starting bodies no longer silently rediscover themselves behind another scene/reset screen.
- Clipboard fallback always removes its temporary field and restores focus, even when the browser blocks copying.

Preserved existing discovery definitions/content and their approximate engine detection behavior. No new discoveries or integrations were added.

## Classroom

Audited existing controls/groups: Teacher/Student and EN/Urdu switching; class-level filters and all 10 lesson plans; guided slide/step navigation and 30 bank questions; student quiz/feedback/retry/progress; presenter scenario selector and all 14 scenarios, sliders, pause/speed/reset, readouts, language/text size, whiteboard/pen/eraser/undo/clear, laser, blank/focus/fullscreen and sandbox transfer; worksheets in both languages and three answer-key modes, activities/short questions, download/print; quiz builder selected/random/custom questions and seeded option order; class-code/link generation/copy, malformed/valid join, lesson/scenario/snapshot/custom quiz payloads; own progress import/export/clipboard, roster/CSV/clear; saved name/language/access/lite settings and reset.

Concrete fixes:

- Stored settings accept only valid strings/booleans. Malformed optional names no longer crash Progress/Export; string "false" cannot turn accessibility options on.
- Storage probing no longer writes/deletes a generic `__t` key or discards readable saved data just because writes are blocked. Existing in-memory fallback remains.
- Custom questions safely reject null/malformed records, noninteger answers and invalid explanation fields while retaining valid records from a mixed saved list.
- Explicit empty quiz selections remain empty, duplicate IDs count once, and malformed/unknown class-code questions are filtered or rejected rather than becoming a whole-bank quiz or crashing the runner.
- Class-code snapshots validate body kinds/masses/forms, optional view bounds and epoch. The panel join path preserves lesson snapshots and accompanying quiz content.
- Progress merging preserves completion, best score ratio, attempts and steps across older/newer imported files while keeping the latest attempt result. Imported impossible score ranges are clamped.
- The existing solar scenario's declared asteroid belt is now actually spawned. Scenario parameters are constrained to the existing slider limits.
- Custom-only quizzes now produce printable/downloadable worksheets, without an empty Activity section.
- Changing a selected-bank worksheet to Urdu/English now translates its questions/options while retaining the seeded option ordering and correct answer. Custom authored text remains in its authored language.
- Fullscreen presentation portal layers above the setup panel. Presenter icon buttons now have meaningful accessible names on mobile.
- Actual fullscreen Stage exposes `[data-classroom-stage]`; sets `html.dataset.apsisClassroom = "true"`, dispatches `apsis:classroom-visibility`, and removes/dispatches on cleanup. Parent root integrates this with covered-scene activity suspension.
- Stage RAF stops while document is hidden and resets its clock on visibility return. Reduced-motion changes are observed live; stale timers/listeners are cleaned up. Reset-to-default scene clears stale snapshot/paused/readout state; unchanged readouts no longer cause unnecessary React updates.
- Teacher-only keyboard tools cannot be toggled in Student mode; held toggle keys no longer flicker; form/contenteditable input is ignored; fullscreen rejection is handled.
- Clipboard fallback cleanup and unreadable progress-file handling are safe.

## Settings

Audited all three existing tabs: Look/sound/access host, Language/lite/access controls, About/keyboard/scale guidance. Preferences share the same stores as the standalone Look and Classroom panels.

Concrete fixes:

- Large text and high contrast labels now accurately describe their existing app-wide scope (parent explicitly approved preserving that behavior).
- About lists the existing Local/Voyager scale between Solar System and Milky Way.
- Range controls can shrink at large font sizes instead of forcing horizontal overflow.

## Polish / Look

Audited existing Sky toggles, all five palettes and five trail styles; master volume/mute, six ambient-scale previews and four sound previews; theme/high contrast/colour-safe/text size/reduced motion; Auto/Low/Med/High quality and stats, FPS, gamepad/haptics; gesture hints, five-step tutorial/manual replay/skip, Controls dialog, Reset; hidden-sandbox activity, engine hydration guard, canvas reattachment, ResizeObserver/listener/timer lifecycle, audio gesture unlock/visibility and mute.

Concrete fixes:

- Reset/store-driven volume and mute changes now update the live WebAudio graph and cancel pending mute suspension; audible state matches saved/UI state.
- Audio state updates follow context changes; constructor/resume/suspend/close rejection is handled. Suspended contexts do not queue one-shot bursts for later playback. Initial mood override is respected and one-shot throttles reset after closing.
- Auto quality responds to sustained very low frame rates instead of ignoring every frame over 250 ms. Invalid timings are ignored. Reapplying the same quality setting no longer erases the scaler's history, and manual tier/stat selection updates while the sandbox is hidden.
- Canvas resize observers, old canvas listeners, attach/rebind poll timers and settings subscriptions clean up; a disconnected hidden canvas can rebind later and regenerate its nebula.
- Keyboard shortcuts ignore SELECT/contenteditable targets, modifiers, handled events and repeats; reinstall does not duplicate shortcut listeners.
- Manual reduced-motion preference no longer receives contradictory native OS media events.
- FPS/tutorial/gesture overlays stay out of hidden sandbox scenes and fullscreen Classroom. Controls dialog now layers above settings, keeps its focus, and handles Escape locally. Root fixed modal Escape capture routing and same-destination panel/menu dismissal.
- Replay tutorial closes Settings and opens the sandbox where its steps are usable; automatic tutorial offer does not replace a manual replay.
- Switch labels activate their existing control. Slider sizing remains usable at 140% text.

## Boundaries / verification limits

- Physical gamepads/vibration, real speakers, native OS print sheets, iOS Safari and native Windows behavior require physical-platform testing; unit logic/browser capability fallbacks are covered here.
- Urdu structure/RTL/digits/font fallbacks are checked; the existing teacher-review qualification is retained. No claim of new native Urdu editorial review.
- No app-source content expansions, database/auth work, or new module features were introduced.
- All original prior-turn queued Campaign navigation, toast wall-clock behavior, Polish engine hydration bind guard and hidden RAF ownership must remain in final regression suites.

## Final interaction sizing / help clarification

At root's final target sweep, existing owned controls still used 32–40 px minimums. Raised primary button/tab/input/select/slider targets to 44 px using the same classes and layout. Campaign and Classroom shared helper buttons now also have a 44 px minimum width for icon-only controls. Codex filters/timeline and Settings/Look tabs are included. Native checkbox/radio appearance remains small inside full-height clickable labels; Look switches preserve their original 28 px track inside a 44 px button. Presenter pen colours and quiz-builder correct-answer radio labels are touch-sized; the Settings language select wraps under its label and fields can shrink in constrained rows.

The final browser suite now measures mobile control bounds for opened panels and tabs, Campaign Welcome/HUD, and Classroom student/presenter/whiteboard views. At normal text scale those targets must measure at least 44 px (0.5 px layout tolerance), in addition to existing page/panel overflow assertions.

Clarified only the existing Settings and Controls help strings: M mutes the ambient soundtrack/chimes. Existing Look help already documented that scope, so Launch and base sandbox retain their independent local sound controls. No audio scope change was made.


## Final browser evidence and corrections

- `support-mobile-final.log`: complete phone functional pass, 196 successful assertions and0 failures, no page errors or missing local assets.
- `support-desktop-final.log`: clean desktop Campaign/Classroom pass,85 successful assertions and0 failures, including final runtime/asset checks.
- `support-browser.log`: earlier complete desktop Codex group; overall attempt was interrupted after capture cleanup stalled, so it is not claimed as a passing full run.
- `support-desktop-rerun.log`: earlier complete desktop Settings/Look group. Its overall failed status is preserved; Campaign label matching and a fixture injected into sandboxed worksheet iframes were test-harness issues corrected before the final passes.
- `support-visuals.log`: final-build85% target floor /100% restore /140% fit and screenshot pass, 18/18 across both viewports. This includes root's shared CSS floor and the explicit width floors on Look controls.
- `support-tuning-desktop-coverage.json`: 164 unique successful assertion names with exact source log and line provenance (165 retained successful occurrences).
- `support-tuning-mobile-coverage.json`: 192 unique successful names with provenance (207 retained occurrences across the full mobile and final visual checks).
- Final inspected screenshots: `support-browser-shots/desktop-support-large-text.png` and `support-browser-shots/mobile-support-large-text.png`.

Concrete UI findings during browser work: the sandbox menu's42% top anchor plus72vh height left lower entries unreachable; root fixed its available height and Settings navigation then passed on both viewports. Codex's short All chip measured36px wide despite44px height; its existing helper now enforces44px minimum width. Smaller user text settings also shrank rem-sized targets; root added a shared44px floor and support supplied matching minimum width classes while preserving normal/larger text geometry.

Harness corrections are recorded separately from product defects: stable chapter locator after collapse; arrow-aware student Next label; case-insensitive Daily history label (CSS uppercasing); main-frame-only initial storage fixtures; explicit85%→100% restoration; selected-tab readiness waits. Capture timeouts now close the affected viewport instead of reusing a stalled page, are reported separately, and make the run nonzero. Functional checks still fail on app/local-asset errors and unresolved controls.

Optional external font/Grok requests were unavailable in the browser environment. Native print sheets, audible speaker quality, physical vibration/gamepads and native iOS/Windows behavior were not asserted. Urdu RTL, generated Urdu worksheet text and existing font fallbacks were exercised; no new translation content was introduced.

The requested final-build missions target regression also passed **40/40** (20 desktop + 20 mobile), with no runtime or local-asset errors. Exact log: `missions-targets-after-support.log`. The browser/build slot was explicitly released after every browser/context/server tree exited. No further support product source changes are pending.
