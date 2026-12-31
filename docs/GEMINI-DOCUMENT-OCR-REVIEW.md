# Gemini Scan & Solve — REVIEW ONLY; LIVE DISABLED

Credential setup and synthetic-smoke workflow superseded by [existing-key review](GEMINI-EXISTING-KEY-OCR-REVIEW.md): reuse one verified existing key, no new dedicated key. The independently approved student gates and token tariff described below remain unchanged.

User represents that he has separate permission for under-18 students. No contract/document independently verified. Standard Gemini API terms effective March 23, 2026 prohibit clients directed at or likely accessed by under-18s: https://aistudio.google.com/docs/terms . Do not enable this candidate unless authorization covers this app, student ages, geography, API/endpoint and processing/retention of handwritten images. Paid-tier API price table says inputs not used for product improvement; free-tier says yes: https://aistudio.google.com/docs/models/gemini-3.5-flash-lite#pricing . A paid/free key alone is not contractual permission.

## Verified failure
Read-only production wallet settings: study_text_metering contains Groq text tariffs only; no unitRates. Printed local independent rate study_local_printed_ocr_page_credits=1; leave unchanged. Gemini visual route previously tried generic OCR page tariff and failed before image processing. credits_per_usd=10000; min=1; standard multiplier=1; global Gemini daily budget 200/day (not evidence of provider spend or account permission). No DB writes made.

## Proposed narrow workflow
Only handwritten, diagram and math Scan & Solve use the new authenticated private document-scan-metered endpoint. Printed and generic gateway/attendance/text paths unchanged. One explicitly bound already-configured Gemini pool key, pinned by digest, no rotation/retry/fallback, strip EXIF/reencode <=1536px/4MiB, fixed high-resolution (approx 1120 image tokens), bound 4096 input and 2048 candidate+thinking tokens. Confirm modelVersion, complete stop, readable nonempty OCR and verified exact usage totals before settlement. Reject uncertain/unreadable/truncated/missing usage; release customer reservation. Google may still bill attempted/failed requests: provider account-level budget/quotas and reconciliation required. No live API calls were made.

Gemini official standard pricing $0.30 per million input tokens and $2.50 per million output including thinking. At current policy, upper bound (4096*.30 + 2048*2.50)*.01 = 63.488 credits, ceil 64; only actual verified rounded token credits are charged and remainder released. Example synthetic receipt 900 input, 100 visible and 20 thinking = $0.00057 = 5.7 credit, 6 charged/58 released. A user with 4 credits cannot safely reserve a full image+explanation; do not silently undercharge. A lower-resolution crop or extract-only option would require separately benchmarked token limits; not claimed supported.

Required independently approved wallet config (NOT executed):
study_gemini_document_ocr_metering = {"model":"gemini-3.5-flash-lite","inputUsdPerMillion":0.3,"outputUsdPerMillion":2.5,"maxHoldCredits":64}
Do not set global unitRates or change printed/Groq tariff.
Runtime both web and gateway:
- GEMINI_DOCUMENT_OCR_ENABLED=false by default.
- GEMINI_DOCUMENT_OCR_STUDENT_PERMISSION_VERIFIED=false by default; require independently verified scope and privacy terms before changing.
- GEMINI_DOCUMENT_OCR_ALLOWED_SCANS empty by default; permit only tested pairs e.g. handwritten:en after actual test.
Server-only wallet setting study_gemini_document_ocr_existing_key binds one previously configured Gemini pool slot and its SHA256 fingerprint. No new API key. See existing-key review for exact online synthetic workflow. Verify provider-side quota/budget and project authorization. Do not send any secret in chat.
User explicitly confirms before sending a photo to Gemini. No actual user photo used in tests. Existing native API clients without the consent field fail closed; update client before enabling there.

## Acceptance
Run gateway mocked tests and focused wallet/route tests, then the separately authorized one fixed synthetic nonidentifying adult-operator online test on the verified existing project only after permission, quota, spend cap, and exact model confirmed. Validate real receipt includes image tokens, visible and thinking tokens, modelVersion and finishReason; confirm provider cost/reconciliation before live. Verify actual unreadable/uncertain failures, English/Urdu/math/diagram accuracy separately, photo privacy, stale-result removal, unsigned users, existing printed mode unchanged and user balance before/after. No production deployment, provider request, configuration activation or spend in this review.
