# Shared wallet browser smoke

This test runs the real study admin editor, public plans API, online pricing page,
and logged-out study checkout redirect in Chromium. Supabase Auth/REST is a local
in-memory HTTP fixture. It does **not** prove live Supabase grants, Paddle payment,
Google OAuth, provider usage, or distributed cache behavior. Database tests cover
SQL separately; sandbox/live account acceptance remains in `GO_LIVE_GUIDE.md`.

Requirements: both repos installed/built, study `@playwright/test`, and Chromium
at `/usr/bin/chromium` (override `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if needed).
The test listens only on loopback ports 54321, 3100 and 3200, and starts all test
servers inside the same parent process.

Build study with these inert values (never deploy these example credentials):

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
NEXT_PUBLIC_SUPABASE_ANON_KEY=local-smoke-anon-key \
SUPABASE_SERVICE_ROLE_KEY=local-smoke-service-key \
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100 \
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3100 \
npm run build
```

Build online with:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
NEXT_PUBLIC_SUPABASE_ANON_KEY=local-smoke-anon-key \
SUPABASE_SERVICE_ROLE_KEY=local-smoke-service-key \
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3200 \
STUDY_APP_URL=http://127.0.0.1:3100 \
npm run build
```

Run from the study root:

```bash
node tests/smoke/shared-wallet-smoke.mjs ../ilmai.online-main
```

Optional `SMOKE_OUTPUT_DIR` chooses where the JSON report/app logs are written.
The default `.smoke-output/` is excluded from release archives. The fixture uses
only fake `.test` accounts and synthetic tokens. It checks both logged-out and
authenticated non-admin requests against the real study admin route, then changes
the Pro price through the real admin page. Online starts after the edit with its
local fetch cache cleared so the test is deterministic; production revalidation
latency still needs checking after deployment.
