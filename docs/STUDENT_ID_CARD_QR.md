# Institution student ID card QR — review and rollout

This is an additive School/College feature. It does **not** add a second student record or modify existing student profile edit permissions. The existing student enrollment roster and ID-card design remain the starting point; QR preparation, replacement, revocation, current-profile lookup and native scanner are separate.

## Authorization and data boundaries

- All QR codes are opaque random UUID v4 locators. They encode neither student IDs nor names, phone numbers, documents or passwords. URL: `https://ilmai.study/student-card/{school|college}/{locator}`. QR possession alone is not access.
- Only active owner/admin of the exact institution with people-management permission can prepare, rotate or revoke a locator. The service-only database RPC validates the exact institution, current enrollment/class/year and student membership again, holding row locks during mutation.
- Lookup requires a freshly verified non-anonymous session. The service-only SQL projection grants the exact current institution owner/admin, a current teacher with homeroom/advisor or subject/course offering assignment in this active section, or the enrolled student themself. An old QR cannot silently move to another child or enrollment. The phone is looked up only by the existing request-authenticated relationship oracle.
- Basic view: name, institution, admission/registration and roll number, class, year, enrollment date, status and phone only if the existing oracle permits it. School admin/self also see selected existing record fields: date of birth, gender, blood group, city and previous school. No B-form/CNIC, sensitive notes, guardian phone/emergency details, address, or private image URL in this page. No raw student or institution IDs serialized. An assigned teacher gets only the basic projection. Profile edits continue to use existing separately scoped flows.
- New locator tables have RLS and no public, anonymous or authenticated raw privileges. Grant limited select/insert/update to service_role only; four security-invoker RPCs service_role only. No legacy grants or policies are changed. The broad existing school_student_records policy is deliberately **not** assumed to be a valid QR authorization check.
- Rotation invalidates all previously printed copies. Revocation persists across repeated preparation and must be explicitly rotated to replace it. Enrollment/role/section/class and institution status are rechecked on every read. A re-bound enrollment cannot transfer a locator without explicit rotation.

## User experience

Open Students / People → Student ID cards. Select students, prepare QR cards, then print/save PDF. Print rechecks the QR state before opening the browser print dialog. Replace/revoke are explicit actions. The printed SVG uses a high-contrast 17 mm QR with a 2 mm white quiet zone.
A camera scan opens a dedicated private profile page and preserves the precise login return path.

Native API: `GET /api/mobile/student-card?kind=...&org=...&offset=...` for owner/admin roster; `POST /api/mobile/student-card` for issue/rotate/revoke; `GET /api/mobile/student-card?kind=...&token=...` for authorized profile. All three verify bearer session. Native patch must be integrated separately into existing native source; it uses ZXing locally and never uploads scan photos. No paid features, no signing key changes.

## Deployment (manual only)

Apply the reviewed SQL in `database/review/institution-student-card-locators.sql` only after explicit approval; this path is outside automatic migration scanning. Verify production privilege/schema metadata and exact version, merge/deploy the web code, then build integrated native source as usual. No live DDL was run during development.
SQL fixture `database/review/institution-student-card-assertions.mjs` is executed on disposable PGlite by the Release workflow. It tests issuance, individual roles, cross-tenant denial, stale and revoked tokens, class/membership and institution status, re-bound enrollment prevention, and anon/auth privileges. No real student details are used in the fixture.

