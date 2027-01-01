# Native institution management companion (review only)

This application change does not create a migration or write live records. It adds server-authenticated native management endpoints with explicit institution ID, current owner/admin membership, existing permission/module gates, and RLS-backed existing queries. It does not change school/college billing, price, wallet, owner membership or student grants.

## User-facing scope
- Compact school/college launchpad, directory/search/role filters, existing setup and academic/campus shortcuts.
- People import with bounded CSV, exact term/class/section scope, role/identifier validation, duplicate checks, preview and exact recipient list. HMAC proof binds user, tenant, kind, normalized rows and all proposed external invitation recipients, expires after five minutes; actual import and new invitations require explicit confirmation. Existing shared web import actions retain existing verified invitation system and institution student grant policy. Generated institution accounts only use controlled institution-specific names, no external mailbox confirmation shortcut.
- Guardian link is only to an existing separate account for an actively enrolled student and matches current guardian relation permissions. Existing two-step membership and relationship write may leave a membership if the latter fails; no claim of cross-service atomicity. Bulk import may produce per-row partial outcomes (auth and database are separate); never blindly retry.
- Current scoped overdue/family balances; collectible vouchers link to separate reviewed atomic finance path. No payout or bulk direct write enabled here.
- Current scoped growth, attendance/fees/results/admissions/audit reports; exports bounded and CSV formula starters escaped in native.
- Organization profile using existing scoped RPC; currency change fails closed if current invoices exist. Existing logo/signature upload flow preserved, validated type/size and explicit confirmation. Existing calling preferences do not widen phone access.
- School published report-card PDF (private no-store), guardian email with explicit recipient/content/attachment preview, current active same-institution guardian relation, signed short-lived exact report and recipient proof, and recheck after rendering. No automatic retry if provider completion unclear. Email rate limited; client confirmation required, no actual send in tests. Native download and email do not expose a student's phone or institution-unrelated data. College's existing reports remain visible and exportable; its web does not expose this School report-card email action.

## Intentional gates
- Principal AI brief remains disabled in the native candidate: existing web route claims institution funding but does not supply the current personal-wallet metering actor. No unexpected personal-credit deduction, institution-wide grant, or unmetered paid generation is introduced. Verify an institution-funded metering contract before implementing.
- Separate review PR for finance/certificate migrations must be accepted and deployed with the appropriate native API companion before those controls become available; no payment or official certificate issuance here.
- Existing import route is not cross-system transactional; external auth, membership, and enrollment are distinct operations. Read exact preview and per-row result and reconcile partials before retrying.
- No production payment/email/invite, real user fixture, signed AAB or real-device completion is asserted by this PR.

## Verification
Use release check, full TypeScript, ESLint, Vitest, and exact CI. Focused tests verify cross-tenant/teacher denial, directory field allowlist, explicit confirmed profile RPC, strict CSV and exact invitation proof, protected published report PDF and mocked-only exact guardian email.
