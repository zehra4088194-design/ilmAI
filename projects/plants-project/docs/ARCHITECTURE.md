# Life Zoom — Architecture & Quality Bar

## Product
A zoomable, simulation-driven 3D explorer of photosynthesis for Pakistani students (Class 9–12, Punjab/SNC curriculum). Embedded inside **ilmai.study** (Next.js 15 App Router, React 19, TS strict, Tailwind v4, Zustand, Framer Motion). Basic learning is never paywalled.

## Mental model: a zoom GRAPH of levels
Each **level** is one 3D scene with clickable **nodes**. A node with `zoomTo` opens another level. Breadcrumb = history stack. (`L07.granum → L08`, `L07.stroma → L10`, `L08.psii → L09`; all required edges in `core/ids.ts → REQUIRED_ZOOMS`.)

```
L01 Sun–Earth ─► L02 Ecosystem ─► L03 Plant ─► L04 Leaf ─┬► L05 Stomata
                                                          └► L06 Plant cell ─► L07 Chloroplast ─┬► L08 Thylakoid ─► L09 Molecular
                                                                                                └► L10 Calvin cycle
```

## Contract (all in `core/`, FROZEN)
- `types.ts` — `Bi`, `NodeDef`, `InfoCard`, `QuizItem`, `LevelMeta/LevelDefinition`, `MissionDef`, `SimInputs/SimOutputs`, `PanelDef`, `IlmAiHost`, `ProgressSnapshot`.
- `ids.ts` — level ids and **`REQUIRED_NODES`** (the node-id manifest every session codes against) + required zoom edges.
- `store.ts` — one Zustand store `useLZ` (lang, depth, quality, currentLevel/history, focusedNode, sim, mission, openModal, progress…).
- `registry.ts` (`getLevel/getNode`), `i18n.tsx` (`T`, `tx`, `useT`), `host.tsx` (`useHost`), `sim.ts` (`useSimOutputs`).
- `modules.ts` — aggregates `panels` from missions/simulation/learning/experience. **Panel slots:** `toolbar | left | right | bottom | overlay` (DOM) and `canvas` (rendered inside the R3F Canvas; use the zustand store only — React context is not bridged into the canvas).

## Level folder convention
```
levels/L05-stomata/
  data.ts    // PURE DATA: export meta, nodes, quiz            (verified by scripts/verify-contract.ts)
  index.tsx  // export const level: LevelDefinition = { ...meta, nodes, quiz, Scene }
  scene.tsx  // the R3F scene (+ any parts/*.tsx helpers)
```
Scenes wrap every NodeDef in `<Interactive id="L05.guard-cell">…</Interactive>` and may add `<Pin nodeId=… position=… />`. Read simulation via `useSimOutputs()`; read language/depth via `useLZ`.

## Quality bar (every session)
1. **Scientifically correct** — follow `docs/SCIENCE_RULES.md`. A wrong label is worse than a missing one.
2. **Bilingual** — English + natural Urdu (use `docs/URDU_GLOSSARY.md`; Pakistani textbook terms, not literal translation).
3. **Two depths** — `card` = Class 9–10; `card.advanced` = Class 11–12 (≥70 % of nodes).
4. **Procedural graphics** — no external model/texture files; keep the whole module light (< 150 KB gz per level code, 0 binary assets). Use instancing, shared geometries, `useMemo`.
5. **Mobile-first performance** — 30+ fps on a mid-range Android; honour `quality` (`low|medium|high`) by scaling particle counts/segments; honour `reducedMotion`.
6. **Animated, alive** — every scene shows its process moving (particles, rotation, pulsing), driven by `useSimOutputs()` where relevant (light, CO₂, stomatal openness, day/night).
7. **Accessible** — touch targets ≥ 44 px effective, keyboard reachable HUD, `aria-label`s on controls, no information by colour alone.
8. **Typed & clean** — `npm run typecheck` and `npm run verify -- --strict <your levels>` pass; `npm run build` passes.

## Visual language
Scientific-but-friendly: deep navy/near-black backgrounds, luminous accents. Brand: teal `#2dd4bf`, gold `#fbbf24`. Each level has `theme.sky/accent` in `meta`. Light = warm gold/white, electrons = cyan, water = blue, CO₂ = grey-violet, O₂ = pink-red, ATP = amber, NADPH = magenta, protons H⁺ = orange. Keep this colour code **consistent across all levels** (students learn it).

## Deliverable format (every session)
Return ONE zip containing ONLY your owned paths (same relative paths from repo root) + `REPORT.md` with: what you built, node ids you added beyond the manifest, how to test, known issues, **Contract requests**, and the output of `npm run check` / `npm run build`. Share it with the file-presentation tool. Do not paste whole files in chat.

## Dev loop for each session
```bash
npm install && npm run dev        # base runs with placeholders
npm run check                     # typecheck + verify (must pass)
npm run verify -- --strict L04    # your levels/modules must pass strict
npm run build
```
