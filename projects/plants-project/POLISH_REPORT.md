# Life Zoom — Polished Explorer Edition

**Version 1.2.0 · 6 December 2026 · All release gates passed**

This release improves the existing explorer and implements the requested module search. The main screen keeps its clean layout: the tools remain in the side Menu. The existing 14 levels, specimens, learning banks, practicals and missions remain the content base. No runtime or development dependency was added or upgraded.

## 1. Search that opens the actual destination

The search field is available above every Menu section. Its **259 targets** comprise 30 modules/practicals/missions, 51 world/material/molecule/element destinations and 178 objects. Search supports English, Urdu, common Roman Urdu terms and normalized chemical subscripts.

Examples: **Quiz**, **Sachs**, **DNA**, **phosphorus**, **paani**, **پانی**, **lughat**, **H2O** and **H₂O**. Exact names rank ahead of weaker matches. All, Modules, 3D worlds and Objects filters narrow the list; results are paginated in groups of 18.

- Each of the six learning tabs opens directly, including Quiz, Board and Glossary.
- Each of the five existing practicals opens its own experiment.
- Each of the seven existing missions can be selected directly.
- Simulation Controls, Graphs and Compare open the intended tab while retaining simulation state.
- World and object destinations reuse the existing contextual navigation, so a selected atom or specimen has a matching surrounding model.
- Tour, Photo, Settings and Help are also indexed.

Press **/** to open and focus search. Enter opens the first enabled result; arrow keys, Home and End navigate the result buttons. Escape clears the query first, then closes the Menu. Opening the Menu normally does not summon the phone keyboard. Focus stays within the active drawer or modal, and returning to an already-open section still puts focus in the intended place.

## 2. Clearer and more useful 3D models

| Area | Change and practical result |
| --- | --- |
| Shared lighting | Neutral fill and softer reflections improve shape and color separation without adding lights or postprocessing passes. |
| Whole plant | Lighter leaf surfaces, less decorative glow and curved veins on both faces make the leaf structure easier to read. The veins share one drawable mesh. |
| Stomata | Beveled surrounding cell edges make depth and openings clearer. |
| Plant cell | Calmer wall texture, a smoother nucleus and less emissive organelles make internal structures easier to distinguish. |
| Chloroplast | Activity still controls the thylakoid glow, with a lower maximum so neighboring layers remain visible. |
| Material interiors | Open rounded wall and membrane cutaway rims replace distracting edge fragments. The open centers remain available for picking interior objects. |
| Molecules | Each bond half takes the color of its corresponding atom. Bond positions, lengths, connectivity and atom radii remain consistent with the existing specimens. Each stick still uses one drawable mesh and material. |
| Atoms and nuclei | Softer surface shading and reduced halos improve separation. Electron/proton/neutron counts and the existing nuclear glyph placement are preserved. |

### Phone framing and return navigation

The L11 material overview now uses actual transformed and instanced geometry bounds. Tissue views fit the central cell rather than trying to fit all background neighbors. The scene hint stays above the bottom controls and hides while an object is focused.

An additional first-entry timing defect affected both L11 and L12: the fitted view was calculated after arrival had already started. Incoming scenes now apply their calculated overview under the transition cover. A fresh DNA search at 320px and direct material entry both receive their fitted camera view.

Saved visits and focused-node views retain their own camera. Back restores the previous zoom and pan, including repeated visits to the same level. Resizing or changing quality only refits a camera that is still at its overview; a manually adjusted view stays under the user's control. Reset returns to the fitted overview.

## 3. Input, automatic quality and loading

**Pinch input:** the two finger events are combined once per camera frame, using their final midpoint and combined spread. Cancellation, blur and unmount clear unapplied input. Native browser touch events verified that the pointed oxygen atom stays under the pinch midpoint and a modest pinch does not skip a layer.

**Held keys:** opposite directions cancel while both are held. Releasing one resumes the other, and releasing a key on one axis no longer cancels a direction held on the other axis. Existing cursor-directed wheel entry, pan persistence and Home reset passed again. Wheel sensitivity and transition timing constants were not changed without physical-device evidence.

**Automatic quality:** resolution adaptation remains active, and geometry can recover one tier after sustained headroom. Recovery requires 30 seconds of good samples and at least 45 seconds between changes, stays within the detected device ceiling and respects manual/external choices. A failed recovery rolls back and increases its retry delay. Hidden, transitioning, modal, error and unavailable-WebGL states do not provide valid recovery evidence. The performance monitor no longer stops adapting after a finite number of incline/decline decisions.

**Scene loading:** hovered/focused destinations have priority, followed by the actual return route and authored outgoing paths. A short hover dwell prevents immediate speculation on every crossed item. The queue uses limited concurrency and respects visibility, scene readiness, offline/save-data settings and reported network limits. Obsolete queued work is cancelled. Already-started JavaScript imports finish into the shared cache because those imports cannot be aborted. Foreground rendering and preloading share one promise; failed preloads remain retryable and late retired loads cannot mark a replacement ready.

## 4. Urdu explanations and scientific notation

Reviewed the Urdu content of the 80 Board questions, 30 additional MCQs and 77 glossary entries against their English counterparts. **96 Urdu values were corrected. All 777 English values in these banks remain identical to the delivered 1.1.1 release.** IDs, choice counts/order, correct-answer indices and bank sizes are retained.

Corrections include water-potential terminology, dicot wording, neighboring plant cells, nuclear genes, CAM explanations, diagram labels, awkward phrasing and ambiguous process-arrow passages. Chemical equations keep the same reactant-to-product order as their English versions.

The shared Urdu text renderer isolates scientific/Latin runs with `<bdi dir="ltr">`. This keeps formulas, ions, Greek symbols and balanced Latin parentheses readable within Urdu. Unmatched parentheses and brackets around Urdu commentary stay outside those isolates. Original text is preserved, natural wrapping remains available, and English rendering does not add these spans.

The actual renderer was tested at 320px with all 777 Urdu strings and all 20 long Board answers. No text loss or horizontal overflow was found. DOM range positions confirmed the visual order of photosynthesis, respiration and photolysis equations, including wrapped equations. An independent review also rechecked the final parenthetical correction. Authoring guidance is in [URDU_GLOSSARY.md](docs/URDU_GLOSSARY.md).

## 5. Verification

### Source, unit checks and build

| Check | Result and scope |
| --- | --- |
| TypeScript | PASS, including portable configuration after the production build. |
| Existing tuning suite | PASS: state, engine, exploration, simulation, missions and learning. Simulation includes 3,555 assertions; missions cover 62 steps and 21 recap questions; labeling covers 135 specimen rounds. |
| Strict content contract | PASS: 178 nodes and 7 missions. |
| Learning bank check | PASS: existing Board, MCQ, glossary and badge contracts. |
| Engine polish suite | PASS: recovery/rollback/device ceiling/manual guards, actual quality-store subscription, preload priority/network policy/cache/retry, pinch anchors and held keys. |
| Search suite | PASS: all 259 English/Urdu titles, aliases, formula queries, six learning tabs, five practicals, seven missions and contextual/module navigation. |
| Mesh suite | PASS: 148 bonds across 12 specimens, real open-rim raycasts, transformed/instanced bounds and 12 overview projection cases. |
| Bilingual suite | PASS after the final bracket fix: 10 direction cases, 777 bilingual values, three full equations and MCQ reaction parity. |
| Existing engine suite, repeated | PASS after final mesh changes. |
| Production build | PASS: compiled, typechecked and generated all pages. |
| Independent release review | PASS: changes match the requested scope; dependency graph, portable configuration and launchers remain consistent with 1.1.1. |

### Final production browser runs

All five suites used the final production build. There were **zero recorded page runtime errors** and no failed assertions in these suites.

| Suite | Result | Runtime in this test environment |
| --- | --- | --- |
| scenes | PASS | 144 s |
| gestures | PASS | 26 s |
| entry | PASS | 19 s |
| search | PASS | 27 s |
| visuals | PASS | 30 s |

- **Scenes:** all 14 levels, 12 materials, 12 molecules, 13 atom choices and 13 nuclear choices; electron follow, molecular presets, sliced-leaf targets, repeated camera history, search, deep links and scene menus at 390px/320px.
- **Gestures:** actual mouse-wheel entry into the pointed oxygen atom, right-drag pan persistence, keyboard reset, native held-key continuity, native two-finger pinch and viewport resize.
- **First entry/return:** cold DNA search, direct material entry, saved L11/L12 cameras and focused-node deep linking.
- **Search:** seven interaction groups covering direct learning/lab/simulation destinations, filters, pagination, keys, empty results, focus handoffs, contextual phosphorus entry and narrow Urdu menus.
- **Visuals:** L10 labels, 16 water/DNA × language × viewport combinations, molecule selector/refit/manual-camera behavior and four oxygen/iron nuclear glyph views.

Additional model review covered nine rendered views and all 12 material specimens at 390×844 and 740×390, including manual-camera preservation and Reset. Screenshots were inspected during the work. The machine-readable release record is [POLISH_VERIFICATION.json](docs/POLISH_VERIFICATION.json).

### Practical limits

Browser checks used Chromium with a software GPU, emulated phone viewports and browser-generated touch events. Physical Android/iPhone hardware, Safari, sustained hardware frame rate, heat and battery usage were not measured. Automatic quality behavior was tested with controlled performance traces; no fixed FPS improvement is claimed.

The existing models remain representative procedural teaching models, not an atom-by-atom reconstruction of a real landscape. Existing host-persistence regression fixtures passed, but this release did not add a new live host-account or tutor-service integration test.

## 6. Package and history

The release ZIP contains complete source, launchers, lockfile, tests and documentation. It excludes installed dependencies, build output, temporary logs, environment secrets and generated TypeScript cache. ZIP integrity and every archived file are checked against the prepared source before upload.

`TUNING_REPORT.md` and `docs/VERIFICATION.json` remain the historical 1.1.1 record; two stale status phrases in that report were corrected to reflect already-completed baseline checks. This document and `docs/POLISH_VERIFICATION.json` describe 1.2.0.

Use the startup instructions in [README.md](README.md). Windows users can extract the ZIP and run `START-WINDOWS.bat`; macOS/Linux users can run `bash start.sh`. The first dependency install needs internet access.
