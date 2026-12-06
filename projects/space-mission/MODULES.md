# Apsis module system

The current app has **20 modules**:

`solar`, `codex`, `galaxy`, `cosmos`, `craft`, `orbit`, `relativity`, `campaign`,
`polish`, `deep`, `orbmech`, `astro`, `observe`, `extreme`, `planetsci`, `launch`,
`classroom`, `settings`, `local`, and `journeys`.

## Registration

Each feature lives in `src/modules/<id>/` and default-exports a `ModuleDef` from
`index.ts`; see `src/modules/types.ts`. UI components normally live in
`src/components/modules/<id>/`.

`src/modules/registry.ts` discovers `src/modules/*/index.ts` with
`import.meta.glob`. No manual import list is required. A new scene or panel
still needs a group in `GROUP_OF` in `src/modules/explore.ts`, an appropriate
soundtrack mapping when needed, and updated expectations in `registry.test.ts`.

- **Scenes** fill the screen and receive `onExit`; **panels** receive `onClose`.
  Both appear through the **⋯** menu and its More groups in `modules-dock.tsx`.
- Modules can also export Codex entries, presets and levels.
- Prefix every new registered ID with the module ID and a colon, for example
  `journeys:scene` or `journeys:transfers`. Existing legacy launch/polish ID forms
  are retained. `validateModules` and the registry test reject duplicate IDs.
- Keep pure logic tests alongside their module as `*.test.ts`. The Node test
  runner discovers them automatically; registry integration uses `ts-loader.mjs`.

## Journeys

`journeys:scene` is the top-level **Journeys** menu item beside Starships and
belongs to the `spacecraft` group. It covers Moon, Venus, Mars, Jupiter, Saturn,
Uranus and Neptune. The advanced orbit module's manual Moon mission remains.

Pure physics and persistence live in `src/modules/journeys/`; the responsive
cards and canvas live in `src/components/modules/journeys/`. Destination keys
inside the model are plain strings such as `moon` and `mars`; registered scene
and Codex IDs use the `journeys:` prefix. Scientific scope and primary sources
are documented in [the model notes](src/modules/journeys/SOURCES.md).

On successful arrival, Journeys emits both:

```ts
report("journey", { id: "mars" });
window.dispatchEvent(new CustomEvent("apsis:journey", { detail: { id: "mars" } }));
```

The dock translates the latter into `QuestEvent {type: "journey", id}`. A launch
or miss does not complete a quest. `quests.ts` contains nine simple goals;
`quest:moon` and `quest:mars` are the arrival goals.

## Zoom-world contract

The ladder in `explore.ts` contains Earth, Solar System, Voyager & stars,
Milky Way and Universe. A scene consumes cursor- or midpoint-anchored zoom with
`window.__apsisScroll[sceneId](delta, x, y)`: positive delta means zoom out;
return `true` while the local camera handles it, or `false` to hand it to the
next scale. `window.__apsisEntry` records entry direction so a newly mounted
scene starts at the matching end of its camera range.

Full-scene and world instances can coexist during a transition. On unmount,
delete a global scroll or inspection hook only if its registered value still
belongs to that instance. Otherwise the outgoing instance can erase the
incoming camera handler. The `handoffs` browser suite covers opening a full
scene and exiting back to the same world view.

Every world canvas must measure its layout with `clientWidth` / `clientHeight`.
`scene-activity.ts` observes `data-apsis-paused` and document visibility so the
departing canvas keeps its last frame without continuing its animation loop.
World pinch input is handled once by `zoom-world.tsx`; do not also handle the
same two-finger gesture inside a world scene.

The dock broadcasts `apsis:sandbox-visibility {active}` and maintains
`window.__apsisSandboxActive`. The base simulation and its Polish artwork run
only while the sandbox is active and the document is visible. App-wide keys,
audio and notifications remain available.

## Inspection hooks

`window.__apsis` remains the sandbox engine hook (`engine`, `toScreen`, `select`,
`setEpoch`). Current browser checks also use `__apsisEarth`, `__apsisSandbox`,
`__apsisPolish`, `__apsisCosmos`, and the read-only
`window.__apsisJourneys.snapshot()`. Prefer driving actual buttons and gestures
in behavior tests; use hooks to inspect results.

See [HANDOFF.md](HANDOFF.md) for the current implementation map and
[VALIDATION.md](VALIDATION.md) for actual checks and remaining gaps.
