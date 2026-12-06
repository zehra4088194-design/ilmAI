# Coordinated Study + Online release (review only)

Study PR #4, Online PR #8. Do not merge or deploy either independently of the approved database cutover.
The original wallet migration package (015-023) and rollback/checksum files are retained. Additional migrations 024 and 025 add independent teacher access and a separate approved syllabus bank. No Biology content or real user records are included.

## Release gate
1. Verify both PR heads, CI results, complete Study build and project smoke tests. All new SQL needs disposable database verification before production review.
2. Take a verified restorable backup of the production Study database (including auth and storage metadata), confirm restore procedure and retention. Review exact forward/rollback SQL for 015-025 and obtain owner approval. No production SQL or deployment is approved merely by pushing these drafts.
3. Apply the coordinated migration order and verification scripts described in the existing wallet release guide. Keep all cutover flags off until the schema, auth, payment and user acceptance checks are green.
4. Configure actual model and image/OCR tariffs, safe reservation ceiling and central plan values in Study. Enable usage metering only after testing actual provider responses for every enabled endpoint. No invented provider tariffs.
5. Smart Syllabus defaults off. Import only explicitly authorized book/question files via Admin > Smart Syllabus. New nodes and question copies default disabled/unapproved. Map old question IDs to matching chapter/subtopic, approve individually, enable ancestors and verify shortages. Unmapped legacy generators intentionally fail closed while Smart Syllabus is active, rather than using old questions. Existing history remains stored. Browser-only project progress is retained.
6. Test a disposable ordinary account signup and deletion, independent teacher class access, shared subscription purchase/renewal/refund, simultaneous spending, payment webhooks and rollback. Active paid subscriptions, shared institutions and stored ownership may require separate deletion review. The individual deletion hotfix is already on main.
7. Only after approval and end-to-end staging verification coordinate both production deployments and enable flags. Keep Cloudflare Worker unchanged.

## Remaining audit scope
The public-profile SELECT policy and unrelated privileged function findings in the original audit require separate dependency/security review. Online still relies on a trusted server credential; it is not a narrowly scoped separate-project wallet API. Some legacy test features are blocked, not yet ported to the syllabus bank. Do not describe this candidate as a completed production deployment.
