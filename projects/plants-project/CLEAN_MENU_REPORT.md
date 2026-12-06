# Life Zoom — Clean Menu Edition

Version 1.1.0 · 6 December 2026.

## The main change

The scene now opens with a single side Menu entry and a small camera bar. The permanent scale atlas, expanding toolbar cluster, large specimen card, automatic welcome card, floating information panel and simulation dock have been removed from the default scene layout.

All fourteen exploration worlds and their physical routes remain available. This edition changes how the controls are presented and accessed.

## One place for the options

The Menu opens as a left-side drawer. It contains these sections:

| Section | Contents |
| --- | --- |
| Home | Current scene and reference scale, selected-object shortcut, continue action, collapsible journey history |
| Explore | Search across objects/materials/scales/molecules/elements; all existing exploration destinations |
| Learn & play | Guided missions, learning and practice, five virtual labs, guided tour, photo mode and sound |
| This scene | Appropriate material/molecule/element selector, particle counts and model explanation, camera reset, simulation and active mission controls |
| Settings | Language, explanation depth, scene labels, camera-bar visibility, graphics quality, motion, captions, audio, fullscreen and optional onboarding replay |
| How to explore | Mouse, touch and keyboard controls plus the colour/symbol legend |
| Object details | The selected object's overview, facts, formulas, optional host notes/tutor and deeper exploration route |

The Menu closes after choosing a new exploration destination. Closing it keeps the selected scene and camera position. An ordinary object click selects it and reveals a compact Details/Go inside row; it no longer opens a large information card automatically.

## A quieter view

The camera bar is approximately 54 pixels high when no object is selected. It contains Back, zoom out, zoom in, reset and a small reference-scale/local-magnification control. The Go inside action appears only for a selected object with a deeper route.

Object labels now appear on hover or selection by default. Settings can show the available labels, retaining the existing distance/count decluttering. Repeated main titles within the new microscopic scenes follow that label preference as well.

Settings can hide the camera controls and scene-heading chrome. The Menu stays available, and existing wheel, drag, pinch and keyboard camera actions remain usable. Label and camera-control preferences are stored locally and restored on reload. The Menu itself starts closed.

There is no automatic first-visit introduction. The introduction and gesture guide can still be replayed deliberately from Settings.

## Interaction and accessibility

- One drawer owns keyboard focus, with hidden sections excluded from its focus cycle.
- Escape and outside clicks close the drawer; M opens it from the scene.
- While the drawer is open, the underlying 3D viewport is inert.
- Focus returns to a visible control when a drawer or on-demand sheet is closed. Non-focusable page elements are not accepted as return targets.
- Explore categories, settings radio groups and simulation tabs retain keyboard navigation.
- The drawer has its own scrolling region and adapts to phone widths. Urdu uses the appropriate direction and labels.
- The simulation remains mounted when its section is hidden, preserving its day/night clock and settings.
- Mission selection expands inside the Learn section. An active mission has a small shortcut back to its controls; the large player stays in the Scene section.
- Learning, lab and photo workspaces open only when requested. Their focus stays contained, and closing them returns to the Menu entry.

## Visual treatment

The UI uses a restrained dark surface, muted teal accents, line icons, clear labels and consistent spacing. The scene remains visible beside the drawer on a larger screen. The layout does not require new image assets, paid services or external fonts.

## Validation

The production build and TypeScript checks passed. The strict content contract still reports 178 nodes and 7 missions. The exploration regression checks still cover 14 connected levels, branch/return history, 12 molecular models and 13 neutral element references.

Focused production-browser checks passed for the clean initial scene, drawer opening/closing, keyboard focus containment, Escape, the M shortcut, search/empty results, material changes, actual surface selection, Details and entry into the correct oxygen atom. Display preferences survived a reload, and the Menu remained accessible with camera controls hidden.

The simulation Controls/Graphs/C3–C4–CAM views, inline mission chooser, active mission controls and learning/lab/photo workspaces were exercised. A return-focus issue found while closing Labs was fixed and retested. The final panel/responsive run reported no page errors.

Layouts were checked at **1440, 390 and 320 pixels**. The drawer and its content had no horizontal overflow in the tested sections, including simulation views, missions, elements and settings. Urdu direction/layout and the compact camera bar at 320 pixels were checked. Desktop, phone Menu/settings and Urdu/mission screenshots were visually reviewed during verification.

These checks used Chromium with software WebGL in the available environment. Phone-sized layout checks were browser emulation, not tests on a physical phone; no device frame-rate guarantee is implied.

## Running the project

Extract the whole ZIP and use `START-WINDOWS.bat` on Windows, `bash start.sh` on macOS/Linux, or:

```bash
npm ci
npm run explore
```

Node.js 20.19 or newer is required. The first dependency installation needs an internet connection. The browser opens at `http://localhost:3000`; keep the terminal window open while using the app.

For the preceding atom/nucleus exploration work, model limitations and original checks, see [UPGRADE_REPORT.md](UPGRADE_REPORT.md) and [docs/DEEP_EXPLORATION_SCIENCE.md](docs/DEEP_EXPLORATION_SCIENCE.md).
