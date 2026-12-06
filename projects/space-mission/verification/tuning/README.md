# Current tuning evidence

The authoritative release record is ../../VALIDATION.md. release-results.json
records the final gates and source fingerprint. evidence-files.json records the
actual packaged bytes and SHA-256 of each selected evidence file.

Evidence paths in coverage JSON are normalized relative to this directory.
Raw logs retain their original execution text and line numbers. Source hashes
inside the physics coverage record describe the original execution files;
path normalization changes packaged JSON bytes, whose hashes are listed in
evidence-files.json instead.
Agent review notes preserve their original working paths and intermediate-log
references as history; use the coverage indexes and release record for the
portable paths of the evidence selected for this delivery.

Earlier unsuccessful attempts are included only where needed for staged
assertion provenance or to explain a measured defect. They are not represented
as passing full runs. Each coverage index selects the later successful evidence
and the release record identifies the clean bounded followups.

Files in the parent verification directory are from the previous delivery and
are retained as history. Current screenshots are appearance checks in Chromium,
not physical-device or hardware-performance measurements.
