# ilmAI local release handoff — 6 Dec 2026

## Contents and exact bases

- `ilmAI-remaining-study.patch`: actual 23-file incremental patch for Study review head `92240067d4b891b0c606649f80dad1352f481b7e` (PR #4). Do NOT apply directly to older main.
- `export_full_patches.py`: optional local exporter for both cumulative patches, using the exact already-pushed review commits. No remote writes or SQL. It creates temporary detached worktrees and checks full patch applicability; Python 3 and Git required. The exporter was syntax-checked here, not run against full remote clones in this environment.
- `parser-test-results.txt`: actual Node test output (9 passing).
- `REMAINING.md`: scope, limitations and required release checks.

Study main base: `7f836eea19345aa4bb5b3f53354da59018e30d05`.
Online main base: `06670773fe0f31d32b67791de054d74986f7a1db`.
Online review head: `1dc5b24cefe3861271ca5552e42b770ba1048c4a` (PR #8).

## Fast path: use the already-pushed integrated review branches

Run from clean local clones. Commit or stash your own unrelated work first. Substitute the actual absolute path to this extracted patch.

Study:

```bash
git fetch origin
git switch -c local/combined-study 92240067d4b891b0c606649f80dad1352f481b7e
git apply --check /path/to/ilmAI-remaining-study.patch
git apply /path/to/ilmAI-remaining-study.patch
git diff --check
```

Online (no new Study syllabus-specific changes needed):

```bash
git fetch origin
git switch -c local/combined-online 1dc5b24cefe3861271ca5552e42b770ba1048c4a
```

The two review branches contain the previous combined audit implementation; this patch adds the new source-bank work to Study. Do not merge PR #3 separately over the combined Study branch without checking history; its project integration is already included there.

## Optional: export two standalone full patches for older main clones

```bash
python export_full_patches.py --study /path/to/ilmAI --online /path/to/ilmai.online
```

On Windows use `py -3` if needed and quote paths containing spaces. The script writes `full-patches/ilmAI-study-full.patch` and `full-patches/ilmAI-online-full.patch` and checks each against its pinned main base. It does not change your current working files or push. Apply **either** the exported full patch on its matching main base **or** the incremental patch on Study review; not both. Full patch output includes previous branch changes, but not the lockfile repair below until you perform it and create a new diff. A newer base needs a reviewed merge/rebase, not force-apply.

## Fix the observed Study CI dependency failure

The actual CI log for Study review head says `Missing: lru-cache@11.5.4 from lock file` in the nested project `npm ci`. Repair the Space lock with the same Node/npm toolchain as CI and commit the resulting lock diff. Do not bypass npm ci with an uncontrolled install in the production build.

```bash
npm --prefix projects/space-mission install --package-lock-only --ignore-scripts --no-audit --no-fund
npm --prefix projects/space-mission ci --include=dev --no-audit --no-fund
npm ci
npm run typecheck
npm run test -- --run
node --experimental-strip-types --test scripts/test-source-bank.mjs
npm run build
npm run test:projects
```

For a local, read-only check of the provided TXT (not an import):

```bash
node --experimental-strip-types scripts/inspect-source-bank.mjs "/path/to/Biology_11_Source_Question_Bank_By_Subtopic (1).txt"
```

On a disposable PostgreSQL 15+ instance only, create a fresh empty database named `ilmai_source_bank_test` and execute `psql -X -v ON_ERROR_STOP=1 -d ilmai_source_bank_test -f tests/db/source_question_bank_fixture.sql`. The fixture explicitly rejects existing application schemas and wrong database names. It is a test, not a production migration. The script has not been executed in this environment.

Follow the review branch's coordinated release instructions and actual package scripts for the remaining Study gateway, full app and wallet/Online test suites. For Online run its locked install, typecheck, tests and production build. Latest Online PR CI passed; rerun after local integration.

## How the replacement works, after verified deployment

Admin > Smart Syllabus > Source question bank (.txt). Choose the exact existing book title, subject, grade and board. Preview. The parser requires the categorized section/inventory, actual nested paths, record IDs, source file names, line ranges and supplied answers. It ignores the textbook reference section as a source of new questions. Resolve the resource mapping list, then explicitly confirm replacement. All links and records for the book are committed atomically. If an old numeric-grade alias or a different title would create two competing books, replacement fails rather than guessing.

New/changed records need approval. Existing unchanged records retain approvals, and existing topic toggles persist. Missing prior rows are retired, not hard-deleted. Explicit legacy re-mapping remains available for approved chapter-matching questions; it is not automatic. Source filenames link original resource type, even if its actual categorized question type differs (e.g. an Inquisitive long from a shorts file). Identical wording in different nodes remains independent; related-topic references are metadata only. The three question categories are separate. Unflagged records can be approved per topic/type; flagged records require review. Default marks are 1/3/8 and difficulty MEDIUM for records without explicit exam metadata; review these defaults before production use. Source wording and original metadata are preserved, not fact-checked or rewritten. No file contents or answers from the real Biology bank are embedded in the patch.

With the coordinated `SMART_SYLLABUS_ENABLED=true` mode, mapped resource tests/analysis and chapter questions read the canonical active bank, not the legacy resource cache. Resource full tests open a stored, server-side attempt that is revalidated before loading/submission. Missing/disabled material produces a shortage or an error, not an AI-generated substitute. Prior legacy cache rows remain for rollback/history; with the feature flag OFF the previous legacy paths remain available. Keep flags off until cutover is verified. Do not delete existing PDFs or entire question/resource tables.

## Production gate

Read `docs/COORDINATED_RELEASE.md` in Study PR #4. Obtain restorable DB backup and owner review/approval of exact migration SQL before applying production migrations. New migration 026 follows 025 and includes guarded rollback plus read-only postflight. Do not replay historical SQL. Test the migration and the complete combined release in a disposable environment first. No Biology content has been uploaded/imported, no live SQL has run, and no GitHub changes were made in this turn. This package is not a deployment command.
