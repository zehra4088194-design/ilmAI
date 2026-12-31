# ECAT Entry Test Preparation (system-only web release)

Scope: an independent entry-preparation experience for complete Grade 11/12 student profiles, not university profiles or other roles. No changes to school/college marks, board/Smart Syllabus progress, quizzes, wallet, XP, streaks, native release/signing, or unrelated AI features. Future entry exams can use separate versioned catalogs/blueprints.

## Catalog and future import

- Published 2026 UET ECAT practice reference: https://ecat.uet.edu.pk/General/Ecat. 100-minute/100-MCQ practice with three 30-MCQ subject sections and 10 English, +4 correct, no negative scoring. All 5 combinations. Not a claim about future official test formats.
- The catalog stores separate original questions or references to eligible existing study questions. The policy validates references against current grade XI/XII active chapters, verified MCQs, source-linked resources and quality screening. Source rows are not duplicated or modified.
- Service-only DB catalog/write access; no direct authenticated access to answer keys. Original content and seed/import payloads are deliberately excluded from this system-only PR. The existing deployed database inventory is unchanged. Subsequent content import requires independently reviewed, authorized content and a separate import operation.
- Runtime shows only actual eligible availability, no partial mocks or invented explanations. Existing source option order is preserved. A missing explanation is displayed as unavailable. Future generic admission exams need new versioned combinations and validation rather than mixing with existing ECAT attempts.

## Changes and deployment order

Schema is already applied in the target deployment after separate authorization; this system-only PR does not rerun migrations or import questions. For a new disposable environment, schema order is:

1. `database/review/entry-test-bank.sql`: creates dedicated catalog and two service-only views (security invoker, RLS, grants deny anon/authenticated) without foreign keys to or updates of board source tables.
2. `database/review/entry-test-preparation.sql`: creates dedicated private attempts and 3 service-only functions. Each state mutation checks profile eligibility, exact owner, locked row, server wall clock and optimistic revision. Concurrent starts are serialized by owner; expired late answers do not count. Snapshot references validated against the exact current bank rows. No client reads of keys, including one's own active paper.
3. Verify actual table/view quantities, no existing question or metrics mutations, grants, and actual catalog availability before merging/deploying the web changes. No content import files are shipped in this system-only change. Once live, independently test authorized synthetic Grade11/12 account, teacher and Grade10 rejection, all 5 combinations, mobile responsive mock/practice, concurrent timer/answer tabs, attempt history/isolated progress, and actual source availability. Never claim live-verified before such tests.

New web path `/entry-test` with authenticated eligibility and sidebar link for college students; `/api/entry-test` guarded JSON API. Owner-scoped save/resume, submit, review wrong/skipped, source and explanations only after completion, progress, weak chapters, stream readiness evidence and recent mocks. No AI/credit usage. No native changes; separately plan native parity after web contract verification.

Local verification: PGlite disposable fixture, 135 synthetic originals + 175 valid synthetic linked references, idempotent double seed, no role leakage, all five timed model quotas, scoring, ownership, retry, stale revisions, expiration, source revocation, isolated progress. Run `PGLITE_MODULE=/path/to/pglite/dist/index.js node database/review/entry-test-assertions.mjs`. Focused selection/API/React tests are included. The disposable assertions do not access production. Live signed-in browser verification remains a separate deployment check.
