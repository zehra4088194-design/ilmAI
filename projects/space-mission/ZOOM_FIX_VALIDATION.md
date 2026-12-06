# Target-aware zoom corrections (2026-12-06)

## Corrected behavior
- Solar: zooming onto Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune or other non-Earth positions stays in the Solar view. The handoff to the Earth scene requires the zoom focus to be on Earth at the Earth close-up threshold. Other bodies can zoom further (up to 64x); outward handoff remains at the wide Solar limit.
- Universe: the Milky Way is the only gateway to the inner Galaxy scene. Zooming near Andromeda (M31), Triangulum (M33), M87 and other galaxy positions remains in the Universe map; named galaxy sprites remain visible below the old generic visibility threshold and minimum view radius is now 0.0006 Mly.
- Pointer-centred pan/zoom remains in place, and both scroll and pinch use the same zoom handler.

## Verification and limitations
- Both changed TSX files passed standalone TypeScript transpilation syntax checks with zero diagnostics.
- Complete typecheck, browser tests, unit suite and production build could **not** be completed in this runtime: project dependencies were unavailable, online install stalled and offline install failed with ENOTCACHED (zustand).
- Browser behavior on real hardware is **not verified**. Please run `npm install`, `npm run typecheck`, `npm run test:modules`, `npx vite build`, and desktop/mobile Playwright interaction tests on a machine with dependencies available.
- Deep galaxy zoom enlarges the existing rendered sprite; this is a schematic close-up, not a physically accurate simulation of individual stars.
