# Study science projects

Both original source directories are retained. Study owns the signed-in catalogue, routes, navigation and deployment. No additional runtime server, database, billing or login is needed.

- /projects — Space Exploration and Plants cards in the student/university dashboard.
- /projects/space-exploration and /projects/plants — full-viewport launchers with a Back to Projects link.
- A client-only Vite build mounts each real module with its original CSS and dependencies, bypassing preview-platform server, database and auth. The existing Space lockfile supplies the build toolchain for both.
- Static documents are framed same-origin with a narrowly scoped CSP. Main-site framing restrictions remain unchanged. Study's service worker owns caching; the Space classroom worker is not registered in this build.
- Static JS/CSS are public build assets. Documents and launchers reuse Study authentication. Local project progress is still browser-local, not account-synced.
- No AI charging, wallet changes, biology question import or schema changes are part of this integration.

## Verification before deployment

Node 22.12+:

```sh
npm ci
npm run build:projects
npm run typecheck
npm test -- --run tests/projects.test.ts
npx playwright install chromium
npm run test:projects
npm run build
```

Root production builds now build both project frontends using their own existing lockfiles. The existing Docker runner copies root public assets. For local development, build project assets before opening the launcher. To reuse previously installed nested dependencies, use npm run build:projects -- --skip-install.

The browser smoke checks simulator startup on desktop and mobile under the scoped CSP. It is not a hosted login test. Before merging, verify actual Study login, logout/direct document access, back navigation, fullscreen, plant deep links and Space classroom links in staging. No production SQL is needed.
