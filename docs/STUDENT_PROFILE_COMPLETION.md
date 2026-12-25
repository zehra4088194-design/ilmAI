# Student profile completion release

1. Apply `database/migrations/034_student_early_learning_class.sql` before deploying the updated web app or using a new native build. It only adds a nullable lower-school class field and an allowed-values check, with the authenticated update grant needed by the profile editor. Existing profiles are never backfilled.
2. Deploy web and its API before distributing updated Study Android. Signed-in institutional staff, non-students, and account settings are not forced through the student form. New and returning students are checked by actual saved values, not onboarding flags; a missing value opens the profile form. Valid existing values are retained. Kids use the lower-school choices rather than an invented high-school grade.
3. Verify email and Google login, deep-linked learning pages, and a native sign-in with test accounts (complete, missing gender, missing class, younger learner, university and staff). `GET /api/profile/completion` and the bearer-auth mobile equivalent return a minimal completion state; protected learning routes reject incomplete students. Unauthenticated account endpoints remain 401.

If deployment needs rollback, revert app code first. Keep the additive column and any choices already collected; do not drop student data.
