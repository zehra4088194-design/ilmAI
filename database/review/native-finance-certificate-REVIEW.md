# Native finance and verified competition certificates — review-only
No SQL in this PR has been applied to production. Review and explicitly approve
the migrations together with the paired server deployment; never run a generic
database push. The native finance endpoints fail closed if their prerequisite
RPCs are missing. Legacy web mutations migrated to the new RPCs will be
temporarily unavailable unless the matching SQL and server code are deployed in
a coordinated window. Do not merge/deploy this review until that transition is
approved. Never use a real payment or production student as a test fixture.

Finance: native quick fee collection records already-received funds; exact
request replay, tenant locks, invoice balance checks, and legacy insert guard.
Manual claim approval and receipt insert are one transaction. Salary setup
preserves prior compensation periods. Payroll draft is unpaid only; adjustments
and external payment receipt status require explicit confirmation. No payroll
or fee route transfers funds or debits a wallet. Existing settled records remain
unchanged; existing inconsistent invoice or salary data is held for review.

Certificates: only newly created verified competition rounds have a private
answer-key snapshot and authoritative server clock and choices. Existing public
metadata contains a marker, never new question keys. Old score-only clients
cannot submit certified results; old historical scores and certificates remain
stored but cannot be issued as official verified certificates. New reward and
score commits are atomic, while own-only final standings freeze after the round.
A newly verified round cannot be rescheduled or altered while active or frozen.

Disposable assertions exercise actual migration SQL with source table/trigger
fixtures and no live identities. Multi-session PostgreSQL lock/load stress and
production read-only historical consistency audits remain a separate release
requirement. No production migration application, payment, or native signing
done by this PR.
