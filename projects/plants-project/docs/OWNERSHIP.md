# Ownership map (hard rule: a session edits ONLY the paths it owns)

All paths are under `src/features/life-zoom/`.

| Session | Owns | Entry export that MUST be kept |
|---|---|---|
| S1 Engine | `engine/**` | `Viewport`, `Hud`, and kit exports in `engine/kit/index.ts` (same props) |
| S2 Levels 1–3 | `levels/L01-sun-earth/**`, `levels/L02-ecosystem/**`, `levels/L03-plant/**` | `level` (index.tsx) + `meta, nodes, quiz` (data.ts) |
| S3 Levels 4–5 | `levels/L04-leaf/**`, `levels/L05-stomata/**` | same |
| S4 Levels 6–7 | `levels/L06-plant-cell/**`, `levels/L07-chloroplast/**` | same |
| S5 Levels 8–9 | `levels/L08-thylakoid/**`, `levels/L09-molecular/**` | same |
| S6 Level 10 | `levels/L10-calvin-cycle/**` | same |
| S7 Missions | `missions/**` | `missions` (data.ts), `panels` (index.ts) |
| S8 Simulation + Labs | `simulation/**` | `computeSim` (model.ts, same signature), `panels` (index.ts) |
| S9 Learning layer | `learning/**` | `panels` (index.ts) |
| S10 Experience polish | `experience/**` | `panels` (index.ts) |
| S11 Integrator | everything, plus `app/**` | — |

## FROZEN (nobody but S11 edits): `core/**`, `modules.ts`, `levels/index.ts`, `LifeZoomApp.tsx`, `index.ts`, `scripts/**`, `package.json`, `tsconfig.json`, `docs/**`

### Need something frozen changed (new dependency, new field, new store action)?
Do NOT edit it. Work around it inside your own folder, and list the request in `REPORT.md → "Contract requests"` (what, why, exact proposed diff). S11 resolves them.
### Need a new npm package?
Avoid. Allowed without asking: nothing beyond package.json. If truly required, list it in REPORT.md (name, version, why, bundle cost) and implement a fallback without it.

## Rules that prevent the "10 parallel sessions" mess
1. No duplicate files outside your folder. No new top-level files. No renames of frozen files.
2. Import only: `core/*`, `engine/kit` (frozen exports), `react`, `three`, `@react-three/fiber`, `@react-three/drei`, `zustand`, `framer-motion`, and files inside your own folder. **Never import another session's folder.** Cross-module talk happens through the store and node ids.
3. Inside the module use RELATIVE imports only (the folder is copied into another repo).
4. Never read/write `localStorage` directly; use the store (`progress`, `lang`, `depth`).
5. Every user-facing string is `Bi` ({en, ur}). Urdu is DOM text, never canvas/WebGL text.
6. `data.ts` / `missions/data.ts` are PURE DATA (no React, three, DOM). `npm run verify` imports them under Node.
