# Life Zoom — Deep Explorer upgrade

Completed 6 December 2026.

## What changed for the player

The supplied version followed a fixed ten-level photosynthesis sequence. This version opens directly into the ecosystem and lets the player explore a chosen surface, move across the scene, and follow that material through smaller structures to an atom and its nucleus.

The mouse wheel now zooms toward the position under the cursor. The scene raycast identifies the actual surface, including instanced leaves and chloroplasts. Double-clicking or double-tapping enters that surface's next layer. Empty space remains freely navigable without advancing to an unrelated lesson. Right-drag and Shift-drag pan; one-finger dragging rotates; two fingers zoom and pan around their midpoint. Keyboard movement, reset, continuous on-screen zoom, Back, and a visible Go inside action provide alternatives.

Selections no longer pull the camera back after the information panel is closed. Returning outward restores the saved camera view, and Back/breadcrumb navigation restores the corresponding material context. A short welcome card replaces the blocking introduction and dismisses when exploration starts. Idle camera rotation has been removed so the user's view stays where they put it.

## Branching exploration

The routes follow the selected material rather than just incrementing the scene number. Examples included in the project:

| Starting point | Example journey |
| --- | --- |
| River | Water neighbourhood → H₂O → oxygen or hydrogen → nucleus |
| Tree trunk | Cellulose fibres → cellulose repeat → carbon or oxygen → nucleus |
| Herbivore | Animal tissue → membrane, protein or DNA component → atom |
| Leaf | Photosynthetic tissue → cell → chloroplast → thylakoid → molecular structures |
| Soil | Mineral specimen → silicate network motif → silicon or oxygen → nucleus |
| Sun | Plasma → labelled neutral hydrogen reference → hydrogen-1 nucleus |

Terrain, soil, tree trunks, branches, leaves, grass, clouds, water and biological structures have appropriate inspection or exploration targets. A searchable Explore map makes the same content accessible when a small target is hard to point at.

## Added worlds and content

| Addition | Included content |
| --- | --- |
| L11: Inside matter | 12 contextual materials: plant, animal, water, air, mineral, cellulose, protein, DNA, lipid, sugar, pigment and plasma |
| L12: Molecules & bonds | 12 specimens: water, oxygen, nitrogen, hydrogen, carbon dioxide, glucose, cellulose repeat, glycine, dAMP, lipid fragment, chlorophyll core and silicate motif |
| L13: Inside an atom | 13 selectable neutral element references with electron totals, shell occupancy and a schematic probability cloud |
| L14: Atomic nucleus | Labelled representative isotopes with matching proton and neutron counts |
| Learning | 32 added bilingual quiz questions plus basic/advanced facts for the new worlds |

The completed registry contains **14 levels, 178 nodes and 7 missions**. The original simulation, lab, quiz, board-practice, glossary, photo and language tools remain available. Existing board practice retains its original ten-chapter scope; the four new worlds have their own contextual quizzes. Learning activities now filter out objects that are absent from the active material or molecule.

The HUD shows both a reference scale and local camera magnification. Material, molecule and element selectors show the active specimen. The molecular view names fragment and omitted-atom limitations. Mobile information panels are compact and expandable, and the atlas has keyboard focus management, search and Escape handling.

## Scientific boundaries

The explorer presents representative procedural teaching models. It does not claim to reconstruct every atom at an arbitrary point in a real landscape. Camera movement is continuous inside a scene; entering a smaller structural level loads its corresponding model.

The atom view is explicitly a neutral reference, including when approached from a molecule, ion or plasma. Electron-cloud dots represent schematic probability samples, not individual electrons or planetary tracks. The visible nucleus is enlarged so it can be selected. A cell nucleus and an atomic nucleus are described separately.

Glycine is labelled as a protein building block, not an entire protein. DNA, lipid, chlorophyll and cellulose fragments identify what is omitted or cut. Silica uses a network motif with shared oxygen atoms. Photons and free electrons have informational endpoints, not invented atom interiors. The deepest rendered world is the atomic nucleus.

The detailed specimen definitions, equations and primary scientific references are in [docs/DEEP_EXPLORATION_SCIENCE.md](docs/DEEP_EXPLORATION_SCIENCE.md).

## Implementation notes

The feature retains its existing Next.js/React Three Fiber host structure. A new exploration catalogue and context store drive material-specific routes, selectors, visible targets and scale labels. Level IDs, registry validation, deep links and progress tracking cover all fourteen levels. The four new scenes are loaded as separate modules.

Pointer picking and camera movement use the actual hit position. Transition readiness tracks the scene that has mounted; transition timing was shortened and no longer stalls excessively at a low frame rate. Strict Mode initialization keeps navigation locked until the new scene is ready. Software graphics rendering selects the low-quality tier automatically, and manual quality/reduced-motion controls remain available.

Generated geometry supplies the scenes, so there are no runtime asset-service credentials or external 3D model downloads. The archive contains source, lockfile, launchers and documentation; dependencies and generated build output are installed or produced locally.

## Validation performed

| Check | Result |
| --- | --- |
| TypeScript type check | Passed |
| Strict content/route contract | Passed: 178 nodes and 7 missions |
| Exploration regression checks | Passed: all 14 levels reachable; representative physical routes; return history; terminal endpoints; 12 molecular models; 13 neutral atom references |
| Molecular checks | Passed atom counts, connectivity, ordinary valences for complete small molecules, and the reference water bond angle |
| Existing learning self-check | Passed: 80 board questions, 30 extra MCQs, 77 glossary entries and 19 badges |
| Final production build | Passed; root route and original photosynthesis route generated successfully |
| Production browser scene checks | All 14 levels, 12 material variants and 12 molecular variants rendered with zero page errors |
| Actual pointed-object interaction | Water molecule → pointed oxygen atom → nucleus; Back preserved the selected element |
| Mouse-wheel branch entry | Actual wheel events entered oxygen's atom view while preserving O |
| Pan and reset | Right-drag changed the target and kept it stable; Home restored the initial view |
| Native two-finger pinch | Actual touch events changed camera distance from 9 to 4.68; raycasts followed the midpoint within 3 pixels |
| Resize smoke check | WebGL scene remained available after resizing to 900 × 780 |
| Responsive layout and map | Layout checks at 320, 390, 1024 and 1440 px widths; no horizontal overflow; map keyboard focus and Escape checked |

Browser checks used Chromium with software WebGL in the available environment. Touch validation used native browser touch events; it was not a test on a physical phone. The 390 px and desktop scenes were visually inspected, while the 320/1024 px checks focused on layout. These checks establish the observed behavior, not a frame-rate guarantee across devices.

The source regression checks are included and can be repeated with:

```bash
npm ci
npm run check
npm run verify -- --strict
npm run test:exploration
npm run verify:learning
npm run build
```

## Running the delivered project

Install Node.js 20.19 or newer, then extract the whole ZIP. On Windows, double-click `START-WINDOWS.bat`; on macOS or Linux, run `bash start.sh`. The first launch installs dependencies and requires internet access. The launcher starts the local app and opens the browser when the server responds. Keep its terminal window open while exploring.

For a manual start:

```bash
npm ci
npm run explore
```

Open `http://localhost:3000` if the browser does not open automatically. Production mode is available through `npm run build` followed by `npm start`. The README lists all mouse, touch and keyboard controls.
