# Apsis

A space sandbox built with TanStack Start, React 19, TypeScript and canvas. Start
near Earth, scroll or pinch out through the Solar System, Voyager and nearby
stars, the Milky Way, and the observable universe. Zoom back toward the cursor
or the midpoint between your fingers.

## Explore

The small **⋯** menu holds the other tools:

- **Starships:** pick a rocket and mission, press Launch, and watch after a
  10-second countdown. Advanced opens the full simulator.
- **Journeys:** visit the Moon, Venus, Mars, Jupiter, Saturn, Uranus or Neptune.
  Pick a destination, use **Wait for the best window** if needed, then **Launch**.
  Each trip takes 16 active, visible seconds, with a day counter, arrival stars,
  a fun fact and a next destination. A miss offers a clear retry. Best stars are
  saved on this device.
- **Drop things:** build stars, planets, black holes and other sandbox systems.
- **Spacetime fabric:** an optional rubber-sheet teaching picture that bends
  around mass and ripples after energetic events; it is not a field solution.
- **Missions:** nine simple goals, including **Reach the Moon** and **Reach Mars**.
- **Jump to a scale**, **Scene controls**, and **More:** the full simulations,
  physics labs, Codex, Campaign, Classroom and Settings.

The original manual **Reach the Moon** mission remains in the Earth-orbit
scene's Fly tab, available through **More**. Journeys provides the simple way in.
Voyager 1 is visible in **Voyager & stars / Beyond the planets**; spacecraft
positions are approximate date-based estimates, not live tracking telemetry.

Keyboard: **PageDown/PageUp** change scale, **Home/End** go to the ends of the
ladder, and **Esc** closes a panel or menu, then returns to the zoom. Journeys
also has an **Exit** button.

## What the journey numbers mean

Journeys uses a **simplified Hohmann transfer with circular, coplanar orbits**.
Planet trips start on Earth's 1 AU solar orbit; the Moon trip starts in a 300 km
Earth orbit. Transfer times and orbital directions come from the model, while
drawn distances are compressed and body sizes enlarged.

The starting phases and launch windows are illustrative, not today's sky or a
real mission forecast. The 8° arrival allowance makes the activity forgiving;
it is not a realistic capture radius. Ground launch, planetary gravity during
arrival, landing and gravity assists are outside this model. The small **How it
works · approximate** section explains these limits and the ideal speed changes.
See [Journeys sources and model notes](src/modules/journeys/SOURCES.md).

## Run and check

Use **Node 22.12 or later**. This update was exercised on **Node 24.22.3**;
the exact validation results and environment are in [VALIDATION.md](VALIDATION.md).

```bash
npm install
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check TypeScript without emitting files. |
| `npm test` | Run script, helper, simulation, module and registry tests. |
| `npm run test:modules` | Run only simulation, module and registry tests. |
| `npm run build` | Build the production app through the environment wrapper. |
| `npm run check:browser` | Start the dev app, run the main browser suites, then stop it. |
| `npm run check:browser -- --built` | Check the existing production build instead. Build first. |

The browser runner owns its server; stop a separately running dev or preview
instance before using it. Browser checks require a compatible Chromium. Install
Playwright's browser with `npx playwright install chromium`, or set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an existing compatible executable. That
override is optional and is not needed when Playwright's browser is installed.

Choose a focused browser suite with `--suite`:

| Suite | Coverage |
| --- | --- |
| `scenes` | Open every scene and panel on desktop and mobile. |
| `ladder` | Cursor zoom, pinch, scale handoffs, Andromeda, and return to Earth. |
| `earth` | Earth zoom, standalone controls, and sandbox activity. |
| `handoffs` | Open a world scene in full mode, then Exit back; overlapping instances must retain the new scroll and inspection hooks. |
| `journeys` | Real-time flights, windows, misses, stars, quests, retry and reload. |
| `worlds` | Individual sandbox, Orbit, Solar, Local, Galaxy and Cosmos controls, reset and input regressions. |
| `physics` | Relativity, orbital mechanics, Stars & Sun, extreme physics, observation and planetary science controls. |
| `missions` | Deep, Launch, Craft and Journeys controls, parameters, playback and state. |
| `support` | Campaign, Codex, Classroom, Settings and Polish UI, persistence and overlay flows. |
| `render` | Platform render, screenshot and branding checks; retains the platform's `/workspace` output guard. |
| `profile` | Mobile-sized Chromium frame samples; this is not a physical-phone benchmark. |

```bash
npm run check:browser -- --built --suite journeys --vp mobile
npm run check:browser -- --built --suite ladder --vp desktop
npm run check:browser -- --built --suite handoffs
npm run check:browser -- --built --suite worlds --vp mobile
npm run check:browser -- --built --suite profile --cpu 4 --seconds 3
```

The default browser run covers `scenes`, `ladder`, `earth`, `handoffs` and
`journeys`. Use `handoffs` after changing scene mounting or global hook cleanup;
it checks the overlap when opening a scene in full mode and exiting to its
world view.
Screenshot options are separate from behavioral results; see the validation
record for any environment-specific capture limitations. The direct smoke
scripts also remain available for an already-running app: `npm run smoke`,
`npm run smoke:ladder`, and `npm run smoke:journeys`, followed by `-- <url>`.

**Windows:** the environment wrapper now resolves Vite's JavaScript CLI and runs
it through Node. Test runners enumerate their files in Node, so they do not
depend on Unix `ls`, `grep` or shell glob expansion. No `shell: true` workaround
is needed. Actual platform coverage is recorded in [VALIDATION.md](VALIDATION.md).

## Development notes

There are **20 modules**. See [MODULES.md](MODULES.md) for registration and
integration contracts, and the current section at the top of
[HANDOFF.md](HANDOFF.md) before reading its historical notes.
The current pass adds no product features; [TUNING.md](TUNING.md) details its
module-by-module fixes and [VALIDATION.md](VALIDATION.md) records their evidence.

World canvases must size from `clientWidth` / `clientHeight`, not transformed
bounding rectangles. The departing scene keeps its last frame during a
crossfade; the hidden sandbox and its Polish artwork loops are suspended.
Solar and Galaxy map clocks start paused in the zoom world so targets stay
still while aiming. Their full controls remain available through More.

Window integration events include `apsis:open-scene {id, full?}`,
`apsis:open-panel {id}`, `apsis:close-all`, `apsis:orbit-reached`, and
`apsis:journey {id}` for successful arrivals only. Journeys also reports
`report("journey", {id})` to Campaign.
