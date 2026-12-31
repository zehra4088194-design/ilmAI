# Native Study API v4: local review and staging gate

This review is based on exact Study web main 722fac4ee66a8cb947471fb98a69c2ffbf8475f1, with the recovered native companion routes and new curriculum, written assignment and institution-library adapters. The existing web app behavior and signing identity are retained. API v4 advertises the native route contract, not complete device or production feature parity.

## Explicitly unavailable until separate prerequisites

- PR #58 (live class volume, message actions and fair Store rotation) was still open/unmerged at review. The existing web direct-message route only has authenticated GET and POST. Native basic messages and supported file attachments use these existing scoped routes, but native message edit/delete/reactions and saved-note sharing return HTTP 409 instead of attempting an unsupported write or silently sending different content. Do not add privileged fallbacks. Review PR #58 independently against current main and its reviewed database dependencies before enabling those capabilities.
- Native token and live-state responses use the teacher ID resolved from the authorized session's parent class, never a user-supplied identity. Existing room joins/ends remain available subject to existing permissions. **Creating a new live room from the native app defaults disabled** until `STUDY_NATIVE_LIVE_STARTS_ENABLED=true` is set at runtime after verification of the unique active session constraint. This flag does not enable or alter web class creation.
- Curriculum feature setting is currently absent (default disabled); the only catalog book observed was draft and zero globally published books or chapter/class/board-scoped objectives were present. No draft may be exposed or published merely for a test. The institution resource catalogs were also empty. The native adapters correctly fail closed/return empty. Approved institution Drive PDF streaming supports no arbitrary remote or unverifiable storage links.
- Native first written submission is an authenticated INSERT, not website UPSERT. The existing school/college assignment+student unique constraints reject cross-device duplicate submissions. No first-write fallback or direct native database mutation is enabled.

## Review before deployment

1. Apply the corrected combined patch in a local staging branch based on the exact main above (`git apply --check` first). If main moved, reconcile deliberately and rerun all CI. Never apply the superseded earlier standalone native v4 patch on top of this combined patch.
2. Review and test the database prerequisites on an isolated staging Supabase project/fixtures with synthetic authorized student, teacher, parent and administrator accounts. In read-only production metadata on 31 Dec, the profile early-class column, scoped call directory/profile RPCs and revoked authenticated/anonymous raw phone SELECT were confirmed. Direct message edited_at existed but reaction table did not. Verification is not migration authorization.
3. The file `database/review/native-live-single-active.sql` is a review-only index migration, NOT automatically applied by the patch. Immediately before any separately authorized production migration, check:
   ```sql
   select class_id, count(*)
   from public.class_live_sessions
   where status = 'live'
   group by class_id
   having count(*) > 1;
   ```
   Zero duplicate groups were observed at review, but the partial unique index was absent. Stop if any duplicate exists; do not delete/end sessions to make the migration fit. Apply the reviewed index only after separate approval and suitable migration window; verify `pg_get_indexdef` exactly enforces unique class_id where status='live', and test two simultaneous native starts on staging. Only then set `STUDY_NATIVE_LIVE_STARTS_ENABLED=true` on the target runtime. Default is false, and existing live room reuse does not require enabling it.
4. Review and apply the combined application backend to staging first, with existing billing, personal data, feature and AI safeguards unchanged. Confirm both the normal Study API host and the dedicated Play consumption-only HTTPS host return `mobileApi >= 4` after the authorized deployment. Validate existing checkout denial, Digital Asset Links, signed account identity, provider settings, and plan catalog using the normal release guard.
5. Perform role-by-role actual device checks: login/profile completion, class enrollment/joins, questions across full/Smart banks, assignments and privacy, live A/V and 16 KB device operation, AI token billing/credit release, scan, protected files, direct conversations, and Play license-test purchases/restores. Native debug build is not signed with the real upload key, and an unsigned review AAB must not be uploaded. The Windows source builder reuses the existing upload certificate/keystore and DPAPI file, requires API v4 and preserves package ID. Choose a Play versionCode higher than every prior track. No actual purchase or Play upload is authorized by this review.

Do not deploy or change production based solely on unit tests. Full ERP workflows and PR #58-dependent message functionality are still release gaps. No production writes, flag changes, deployment, push or merge were done by this review.
