# Life Zoom — Polished Explorer Edition · 1.2.0

An interactive English/Urdu 3D world with free camera exploration, branching paths through matter, and molecular, atomic and nuclear views. The app opens directly into a clear ecosystem view. One side Menu holds the map, learning tools, scene controls and settings.

This edition improves the existing 3D models, touch handling, automatic quality, background scene loading and bilingual explanations. **Search in the side Menu** opens existing worlds, objects, learning tools, individual labs and missions directly. Existing scene-specific controls remain in **Menu → This scene**. See [POLISH_REPORT.md](POLISH_REPORT.md) for this release's changes and verification. [TUNING_REPORT.md](TUNING_REPORT.md) and [the coverage record](docs/TUNING_COVERAGE.md) document the preceding 1.1.1 maintenance pass.

## Jaldi chalaane ka tareeqa

**Windows:** ZIP ko poora extract karo. Node.js **20.19 ya us se naya** installed ho, phir `START-WINDOWS.bat` par double-click karo. Pehli dafa packages install honge; app tayyar hote hi browser khul jayega. Terminal ki window khuli rehne do.

**macOS / Linux:** project folder mein `bash start.sh` chalao. Ya neeche diye gaye npm commands use karo.

```bash
npm ci
npm run explore
```

The default local address is **http://127.0.0.1:3000**; the launcher prints the address if `PORT` is customized. The first install needs an internet connection. Node.js is available from [nodejs.org](https://nodejs.org/). If you prefer to open the browser yourself, use `npm run dev` instead. The original `/explore/photosynthesis` route also works.

## Explore your own way

Point at a visible surface and scroll to move closer to that place. Keep moving inward to enter that object's next layer, or double-click/tap the object to enter directly. A single click selects the object; use its compact **Details** button to read about it in the side Menu. Closing the Menu leaves the camera where you put it.

## Ek saaf screen, ek Menu

Scene par ab sirf side ka **Menu** aur chhoti zoom/back bar rehti hai. Badi scale list, info cards aur simulation panels apne aap saamne nahin aate.

| Menu section | What is inside |
| --- | --- |
| Home | Current world, selected object and your journey back through previous views |
| Search, above every menu section | Search existing modules, 3D worlds and objects in English, Urdu and common Roman Urdu; filter results and open the actual destination |
| Explore | Nearby objects, all 14 scales, materials, molecules and elements |
| Learn & play | Guided missions, quizzes, games, board practice, virtual labs, Grand Tour and photo mode |
| This scene | Material/molecule/element selectors, existing scene-specific controls, model explanations, simulation and active mission controls |
| Settings | Language, detail level, labels, camera controls, automatic/manual graphics quality, motion, captions, audio and fullscreen |
| How to explore | Mouse, touch and keyboard controls plus a visual legend |

Press **M** to open the Menu, or **/** to open it with Search focused. Type a name, use **↓ / ↑** to move through results, and **Enter** to open one. **Escape** clears an active search first; press it again to close the Menu. Clicking outside also closes it. The drawer keeps keyboard focus inside while open. On a phone it slides in from the side, with its own scroll area; opening the Menu normally does not force the keyboard open.

Labels appear only on hovered or selected objects by default. For a quieter view, choose **Menu → Settings → Camera controls → Hidden**. The Menu remains reachable, and wheel, drag, pinch and keyboard controls still work. You can restore camera controls or show more labels at any time. These display preferences are remembered on your device.

| Control | Action |
| --- | --- |
| Mouse wheel | Zoom toward the cursor |
| Left drag / one finger | Orbit the view |
| Right drag / Shift + drag | Pan across the scene |
| Two fingers | Pinch to zoom; move both fingers to pan |
| Click / tap | Select an object; use **Details** to read its card in Menu |
| Double-click / double-tap | Enter the pointed object's next layer |
| On-screen **+ / −** | Zoom; hold for continuous movement |
| **Go inside** / **Z** / Shift + Enter | Enter a selected object |
| **R** / Home / Reset view | Reframe the current scene |
| **M** / Menu | Open the side Menu |
| **/** | Open the Menu and focus module search |
| **W A S D** / Shift + arrow keys | Pan while the canvas is focused |
| Arrow keys | Rotate while the canvas is focused |
| Back button / outward zoom | Return to the previous layer |
| Escape | Close the active panel, release selection, then go back |

Use **Menu → Search** for a direct destination: try **Quiz**, **Sachs**, **DNA**, **phosphorus**, **paani**, **پانی**, or a mission's name. The **Modules**, **3D worlds** and **Objects** filters narrow the results. Selecting an individual practical opens that practical, and selecting a molecule or atom establishes the matching 3D context. **Menu → Explore** also keeps the browsable material, scale and element catalogues.

### Try these routes

- River → water specimen → water molecule → oxygen or hydrogen atom → nucleus.
- Tree trunk → cellulose fibres → cellulose repeat unit → carbon or oxygen atom → nucleus.
- Herbivore → animal tissue → membrane, protein or DNA building block → atom.
- Leaf → mesophyll cell → chloroplast → thylakoid → molecular machines → atoms.
- Soil → representative mineral crystal → silicate network → silicon or oxygen atom.
- Sun → plasma → a neutral hydrogen reference → hydrogen-1 nucleus.

You can also inspect empty areas, rotate behind structures and pan away from the centre. Empty space does not send you to an unrelated level. Returning through Back or your journey restores the context and camera for that particular visit, including repeated visits to one level.

## Included content

**14 scene levels:** the original ten photosynthesis scenes, plus material interiors, molecular specimens, neutral atoms and atomic nuclei.

**12 material views:** plant tissue, animal tissue, water, air, minerals, cellulose, proteins, DNA, lipids, sugars, pigments and plasma.

**12 molecular specimens:** H₂O, O₂, N₂, H₂, CO₂, glucose, a cellulose repeat, glycine, a DNA nucleotide, a phospholipid fragment, the chlorophyll core and a silicate motif. Fragments and omitted atoms are labelled in the view.

**13 element choices:** H, He, C, N, O, P, S, Mg, Si, K, Ca, Mn and Fe. The neutral-atom view shows the selected element's electron count and shell occupancy. The nuclear view shows one specified isotope's proton and neutron counts.

The original simulation controls, 7 missions, virtual labs, board practice, quizzes, glossary, photo mode and English/Urdu support remain available through the Menu. The four deep-exploration levels also include their existing bilingual contextual quizzes. Board-exam question banks still cover the original ten photosynthesis chapters.

## What the models mean

This is a procedural educational explorer. It does **not** contain a physically exact, atom-by-atom reconstruction of every point in a real landscape. Clicking different surfaces selects appropriate representative material models. The ruler gives reference orders of magnitude; **VIEW ×** is the camera's local magnification.

Electron clouds are schematic probability-density visualizations, not planetary paths or a numerical many-electron simulation. A cloud dot does not stand for one electron. Nuclei are enlarged separately so they remain selectable. The atom viewer is a neutral reference model even when entered from a molecule, ion or plasma; bonded/ionised states are described separately. Elementary electron and photon details have no fabricated deeper atom layer. The final nuclear view is an intentional endpoint.

See [the science notes](docs/DEEP_EXPLORATION_SCIENCE.md) for specimen definitions and primary references.

## Development and checks

```bash
npm run dev
npm run check
npm run verify -- --strict
npm run test:exploration
npm run test:tuning
npm run test:polish
npm run verify:learning
npm run build
npm start
```

The app uses Next.js, React Three Fiber, Three.js and Zustand. Scene geometry is procedural; no paid service, API key or downloaded 3D asset pack is required. Automatic quality adapts resolution and can cautiously restore model detail after sustained performance headroom, within the detected device budget. **Menu → Settings** contains manual quality and reduced-motion settings. Actual frame rate depends on your device and browser; the verification report distinguishes browser emulation from physical-device coverage.

Debug route: `/?debug=1`. Deep links such as `/?level=L13` or `/?node=L06.chloroplast` open the requested destination with a real path through the exploration graph.

## Files

- `src/features/life-zoom/` — self-contained app feature.
- `exploration/` within that feature — material catalogue, context history, physical routes and exploration HUD.
- `levels/L11-material` to `levels/L14-nucleus` — new procedural scenes and learning data.
- `scripts/test-exploration.ts` — route, return-history, chemistry and atomic-count regression checks.
- `scripts/test-state.ts` and `scripts/test-engine.ts` — targeted state, host persistence, camera, context, resource and retry regressions.
- `TUNING_REPORT.md` and `docs/TUNING_COVERAGE.md` — the maintenance fixes, results and individual module/file coverage.
- `POLISH_REPORT.md` and `docs/POLISH_VERIFICATION.json` — module search, model/engine/language improvements and release verification.
- `scripts/test-engine-polish.ts`, `test-module-search.ts`, `test-mesh-polish.ts` and `test-bilingual.ts` — focused regressions for this release.
- `CLEAN_MENU_REPORT.md` — changes and validation for the clean Menu edition.
- `UPGRADE_REPORT.md` — the preceding deep-exploration upgrade and its validation.
- `INTEGRATION.md` — host-app integration guide. Older integration/redesign reports document the supplied starting version.
