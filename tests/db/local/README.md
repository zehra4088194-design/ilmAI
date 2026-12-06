# Free local database verification

Use a **disposable local database only**. These fixtures imitate the specific Supabase Auth,
storage and study objects touched by migrations 015–023; they are not a production schema dump.
Do not run the fixtures or concurrency script on the shared Supabase project. No paid Supabase
branch is needed or authorized.

## Option A: native PostgreSQL without root or Docker (Linux x64)

This is the bench used for the final verification. It runs actual PostgreSQL 16.16 server
processes and independent client connections. The npm wrapper's `beta` suffix is its packaging
version; the PostgreSQL server identifies itself as 16.16.

From the study repository root:

```bash
export WALLET_PG_TOOL_DIR="$(mktemp -d /tmp/ilmai-pg-tools.XXXXXX)"
npm install --prefix "$WALLET_PG_TOOL_DIR" --ignore-scripts --no-audit --no-fund \
  @embedded-postgres/linux-x64@16.16.0-beta.19 pg@8.23.1
node tests/db/local/run-native.cjs
```

The runner rehydrates the binary package's local library symlinks, creates a temporary cluster,
starts PostgreSQL on an available loopback port, and cleans it up after the run. It never accepts
a production connection string. It applies 015–023 twice, checks original auth/profile counts,
checks seed preservation and exactly-once backfill, runs all SQL tests and concurrency scenarios,
checks grants/RLS/FK indexes, and verifies guarded reverse rollbacks 023–015 locally.

`native-psql.cjs` is a small `pg`-driver adapter for the exact psql options used by these test files;
it is not a general psql replacement. It sends the same SQL to independent native PostgreSQL
backend connections. It does not emulate row locks or serialize concurrency through PGlite.

Expected final line: `ALL NATIVE DATABASE CHECKS PASSED`.

Set `KEEP_WALLET_TEST_DATA=true` only when debugging to retain the disposable cluster/logs. The
runner prints that temporary path. Keep it outside the source archive.

Upstream binary package documentation: [embedded-postgres](https://github.com/leinelissen/embedded-postgres).

## Option B: existing local PostgreSQL and psql

Install PostgreSQL 16+ and its `pgcrypto` extension with your normal local package manager, then
create a fresh dedicated test database. These role names normally already exist in local Supabase;
create them only if missing.

```bash
# Local PostgreSQL superuser connection only:
psql postgres -v ON_ERROR_STOP=1 -c 'create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;'
createdb study_test
export DB_URL='postgresql://postgres@127.0.0.1:5432/study_test'
psql "$DB_URL" -v ON_ERROR_STOP=1 -f tests/db/local/01_auth_storage_stub.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f tests/db/local/02_study_stub.sql
for pass in 1 2; do
  for file in database/migrations/01[5-9]_*.sql database/migrations/02[0-3]_*.sql; do
    psql "$DB_URL" -v ON_ERROR_STOP=1 -f "$file" || exit 1
  done
done
psql "$DB_URL" -v ON_ERROR_STOP=1 -f tests/db/wallet_tests.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f database/migrations/verification/10_postflight.sql
bash tests/db/concurrency.sh
```

`wallet_tests.sql` rolls its fixtures back. `concurrency.sh` commits temporary fixture users and
cleans them up; it requires the marker installed by `01_auth_storage_stub.sql`. It covers:

1. 30 parallel charges: exactly ten succeed against 100 credits.
2. 20 deliveries of one debit key: one debit.
3. Ten reservations: no over-reserving.
4. Ten deliveries of one payment: one payment and one allowance.
5. Charge versus settlement under opposing lock pressure: both complete without a deadlock.
6. Payment replay versus refund under opposing lock pressure: both complete without a deadlock.
7. Twenty deliveries of two partial adjustments: exactly one cumulative full reversal.

Every `violations` value in `verification/10_postflight.sql` must be zero. This local check is
not a claim that live Supabase Auth, PostgREST exposure, RLS advisors, storage, Paddle, or production
migration drift have been verified. Those checks remain in the go-live guide.
