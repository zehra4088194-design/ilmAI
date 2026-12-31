# Reuse already-configured Gemini credential — REVIEW only

Base Study main f633f0aa3bc622ef45aa3b395a3081ccd3a60ac6. Do not create a new Gemini API key/account or enable billing; no changes to generic AI routing or printed OCR. User requested one isolated fixed synthetic test up to $0.00635, but no existing key/project authorization has been independently verified and no actual test has been run.

## What changed
- Dedicated GEMINI_DOCUMENT_OCR_API_KEY requirement removed. Existing normal gateway Gemini key pool untouched. Visual Scan & Solve uses one explicit approved pool number 1-10, pinned by the existing key's SHA256 digest. If the pool changes or key order changes, fail closed. No fallback, rotation on quota, raw key access or API key disclosure.
- Existing per-feature metering tariff and 64 max credit hold remain; actual verified successful usage is charged/remainder released. Provider 429 is returned without retry. Printed local OCR, generic document/attendance, Groq and other AI untouched.
- Student gates default OFF: GEMINI_DOCUMENT_OCR_ENABLED=false, GEMINI_DOCUMENT_OCR_STUDENT_PERMISSION_VERIFIED=false, GEMINI_DOCUMENT_OCR_ALLOWED_SCANS empty. Never infer authorization from a key or synthetic test. Google standard terms at https://aistudio.google.com/docs/terms require verified authorization for a service accessed by minors; Rabi attested separate permission but it has not been independently confirmed.

## No-new-key online procedure, AFTER code review and redeploy of web + gateway
1. As authenticated admin open /admin/settings/document-ocr-smoke (Admin Settings -> Private OCR smoke). Select the existing Gemini pool number whose project you have verified; Inspect returns only key number and nonsecret SHA256 fingerprint, never provider key or student data, no provider request. Pool ordering follows existing configured numbered/JSON semantics. If key moved or changed, approved binding fails.
2. For eventual student OCR, separately verify that exact existing project/key is authorized for the Study service, ages, region, data processing and retention; verify quota and budget. Keep student flags false until independently authorized. Operator can store server-only wallet.settings key study_gemini_document_ocr_existing_key value { "keyNumber": 1, "keySha256": "<exact digest from inspected slot>" }. Root can write it after verification; no new API key or Coolify secret. Existing tariff study_gemini_document_ocr_metering is unchanged. Do not write generic OCR unitRates. Only after separate authorization and real pilot acceptance should student flags and a verified language/type allowlist be enabled.
3. For the previously agreed one fixed synthetic adult-only test, confirm that one existing project/key is specifically permitted for adult-operator developer API testing and quota is available; existing FREE-only project must be unable to incur paid billing; existing paid project must have verified standard pricing and provider-side real spend/usage boundary <= $0.00635. A billing alert alone is not a hard cap. Do not create paid credentials, upgrade, or use other keys when quota is exhausted.
4. Only after that verification, operator can create this separate service-owned wallet.settings key study_gemini_document_ocr_synthetic_smoke_authorization (NOT written in this review). Use exact existing slot digest, signed-in admin's UUID, verified Google project ID, and expiry no more than 1 hour from now:
    {
      "approvalId":"20261231-fixed-f-ma-one-shot",
      "adminUserId":"<one designated authenticated adult admin UUID>",
      "projectId":"<verified-existing-google-project-id>",
      "binding":{"keyNumber":1,"keySha256":"<exact inspected digest>"},
      "adultOperatorVerified":true,
      "projectAuthorized":true,
      "quotaVerified":true,
      "noPriorAttempt":true,
      "billingMode":"free_only",
      "maxAuthorizedUsd":0,
      "expiresAt":"<UTC timestamp within next hour>"
    }
   If verified existing PAID mode instead, billingMode="paid_bounded" and real verified maxAuthorizedUsd between $0.0025088 and $0.00635 (inclusive). If any check cannot be verified, leave record absent; online smoke blocked. Record restricted to that exact adult admin ID. Route rejects missing/expired/wrong-operator/key approval.
5. Admin inspects the exact approved slot then confirms "Run one synthetic test". Web inserts unique durable wallet.settings attempt marker before provider work (never upsert/delete or retry); internal gateway accepts only HMAC-attested claim from trusted web service and rejects replays in-process. Gateway checks exact bound key, rejects arbitrary photo payloads; fixed synthetic embedded F=ma JPEG SHA a073af89c3d9912b7f69fe396aab273af43e6a5d052b816d765a33175f926b17. Same exact Gemini model, high image resolution, 512 output cap (stricter than production), minimum thinking, no tools, no redirects or retries, fixed endpoint. 4096 input + 512 output conservative standard-paid estimate $0.0025088, below approved $0.00635; actual usage validated. This estimate is not a provider-guaranteed charge cap; independently verify quota/billing mode before approval. Provider may bill failed attempts. No user wallet charged; no student permission flag consulted or falsely set. Quota exhausted -> no provider call, attempt remains consumed. Never delete one-shot marker to retry.
6. Receipt gives model, prompt/candidate/thinking/total counts, standard paid reference USD, expected provider USD based on confirmed billing mode, no Study credit charge, and exact synthetic transcription only. Verify provider billing separately. A success is compatibility only, not proof of handwriting accuracy or student permission; no live user data.

No provider calls, DB writes, keys, activation, push, or deploy in this review.
