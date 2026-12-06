# Continue Apsis — current handoff, 6 December 2026

Attach the updated Apsis ZIP with this prompt. The project excludes
`node_modules`. You are continuing an existing space sandbox, not starting a
new app. The owner speaks Roman Urdu/English: keep replies short and plain and
keep the app experience simple.

Use Node 22.12 or later. Run `npm install`, then read `README.md`, the **current
section at the top of `HANDOFF.md`**, `AGENTS.md`, `MODULES.md`, `VALIDATION.md`,
and `src/modules/types.ts`. The rest of HANDOFF preserves older history; its
old failing checks and “not started” statements are not the current task list.

## Owner's intent

- One quiet screen, with smooth scroll/pinch travel from Earth through the
  Solar System, Voyager and nearby stars, the Milky Way, and the observable
  universe, then all the way back.
- Zoom toward the cursor or fingers, including an Andromeda dive.
- Put the other tools behind the **⋯** menu. Avoid jargon and control clutter.
- Pick a starship and mission, launch after a countdown in seconds, and watch.
- Offer optional spacetime fabric and simple, friendly Moon/planet journeys.
- Keep Voyager 1 visible and keep approximate/speculative science labels honest.
- Preserve existing advanced features.

## What has already been implemented

The registry now discovers **20 modules**: solar, codex, galaxy, cosmos, craft,
orbit, relativity, campaign, polish, deep, orbmech, astro, observe, extreme,
planetsci, launch, classroom, settings, local and **journeys**.

**Journeys is complete as a feature.** Do not recreate it or treat it as “not
started.” `journeys:scene` is beside Starships in the menu and grouped under
Spacecraft in More. It has Moon, Venus, Mars, Jupiter, Saturn, Uranus and Neptune
cards, a route and future-arrival marker, **Launch** / **Wait for the best
window**, a 16-active-second flight, stars, facts, next destination and retry.
The original `orbit:reach-moon` manual mission remains under More → Earth orbit
→ Fly. It was retained deliberately.

The pure Hohmann model lives in `src/modules/journeys/physics.ts`. It includes
inward Venus, a lunar departure from a 300 km Earth orbit, analytical next-window
search, Kepler-in-time motion, miss distance and 8° / 5° / 2° rating thresholds.
The path is sampled uniformly in true anomaly for a smooth curve; craft timing
still follows Kepler's equation. Distances are compressed; model angles are
preserved. Initial phases are illustrative, not real launch windows. See
`src/modules/journeys/SOURCES.md` for limitations and NASA/JPL references.

Successful arrivals save best stars under `apsis:journeys:v1`, report
`report("journey", {id})`, and dispatch `apsis:journey {id}`. Internal destination
keys are plain `moon`, `mars`, etc.; registered IDs are prefixed. The dock maps
arrival events to quests. There are now **nine quests**, including `quest:moon`
and `quest:mars`, with earlier quest saves preserved. Read-only browser hook:
`window.__apsisJourneys.snapshot()`; UI selectors include
`data-journey-destination` and `data-journey-phase`.

**Zoom and performance fixes are also implemented: age of old notes matters.**

- `zoom-world.tsx` uses five rungs, `z = 0..4`. All five world scenes, including
  Earth, register `__apsisScroll`. Local camera limits hand off to the next rung;
  entry direction selects the matching wide or close camera state.
- Continued inward gestures at the cosmos limit can recenter to the Milky Way
  and hand off, so an off-center galaxy dive does not trap the user in Universe.
  The ladder test aims first at the Milky Way's actual screen position, then at
  `__apsisCosmos.hit("m31")`, and checks Andromeda's anchor and growth.
- World pinch uses the midpoint, cancels the scene's existing one-finger drag,
  and consumes the two-finger gesture once. Fast gestures stop at a rung so its
  local camera receives subsequent input.
- Canvas buffers use `clientWidth` / `clientHeight`. Do not regress to sizing
  from transformed `getBoundingClientRect()` values.
- `scene-activity.ts` freezes the leaving canvas during a world crossfade and
  pauses on document hide. The dock's sandbox visibility signal suspends both
  the hidden base simulation and its Polish artwork loops.
- Solar and Galaxy simulation clocks start paused in the zoom world, keeping
  targets steady while aiming. Full scene controls remain available through More.
- Clean HUD elements use `display: none` so hidden controls do not reserve
  canvas space. Earth controls are tagged in their rendered markup to prevent
  a pre-hydration flash. Scene controls restores them.
- The saved zoom hint is applied after hydration so reload markup stays
  consistent. Scroll/debug cleanup checks ownership when full and world scene
  instances overlap; an outgoing instance cannot delete the incoming hooks.
  The `handoffs` browser suite covers full-scene opening and Exit transitions.
- Campaign notification expiry uses wall time independently of the paused
  sandbox. High-resolution Andromeda sprite alpha is normalized to keep its
  brightness consistent while zooming in.

Starships still uses `simple-launch.tsx` with a 10-second count and an Advanced
entry. Voyager estimates still come from the Craft model in the Local scene;
they are approximate date-based positions, not live telemetry.

## Validation and commands

**`VALIDATION.md` is the source for actual results, counts and limitations.**
This update used Node 24.22.3. Do not carry forward older claims that dependency
installation/build/typecheck were never possible, or assume a current browser
gate passed without checking the validation record.

```bash
npm run typecheck
npm test
npm run build
npm run check:browser -- --built
```

`npm run test:modules` is the focused module gate. `npm run check:browser` owns
its dev/preview server; add `--built` to check the existing build. Suites are
`scenes`, `ladder`, `earth`, `handoffs`, `journeys`, `render`, and `profile`; the
default runs scenes, ladder, Earth, handoffs and Journeys. Use `--vp desktop` /
`--vp mobile` where supported. For example:

```bash
npm run check:browser -- --built --suite journeys --vp mobile
npm run check:browser -- --built --suite profile --cpu 4 --seconds 3
```

Browser checks need Chromium. The optional
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` chooses a compatible installed executable.
Read README for setup and the render suite's platform output guard. Capture
timeouts must be reported separately from application behavior; inspect the
screenshots that were actually produced.

Windows command handling was fixed by resolving the Vite JavaScript CLI and
running it through Node. Test files are enumerated in Node instead of Unix
shell globs/`ls`/`grep`. Do not add `shell: true` as a workaround for the old
`spawn vite ENOENT` issue.

## Genuine follow-ups

Follow the owner's newest request. For further performance work, begin with
the remaining coverage gaps in VALIDATION rather than reopening completed tasks:

- Physical mid-range phone and Safari/iOS behavior and smoothness. A throttled
  headless Chromium profile is useful evidence, not a physical-device result.
- Cross-module `drawCraft` reuse in Orbit/Solar, scene-level audio integration,
  Codex discovery outside sandbox presets, and per-scene QualityScaler tuning.
- Human review of Classroom's Urdu strings.

Do not silently remove features, invent live ephemeris claims or remove
approximate/speculative labels. Keep new module IDs unique and prefixed; extend
registry expectations when adding registered scenes/panels. Run the relevant
unit, typecheck, production-build and desktop/mobile browser gates after
meaningful changes. Finish with an updated ZIP without `node_modules` and a
short, honest list of changes and remaining limits.
