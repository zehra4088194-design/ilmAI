#!/usr/bin/env bash
# Concurrency tests for the wallet. LOCAL disposable fixture DB only; creates rows and cleans them up.
# Usage: DB_URL="postgresql://..." tests/db/concurrency.sh        (local: DB_URL="dbname=study_test")
set -euo pipefail
DB_URL="${DB_URL:?set DB_URL}"
P() { psql "$DB_URL" -At -v ON_ERROR_STOP=0 "$@" 2>&1; }
U=cccccccc-0000-0000-0000-000000000001
U2=cccccccc-0000-0000-0000-000000000002
U3=cccccccc-0000-0000-0000-000000000003
U4=cccccccc-0000-0000-0000-000000000004
U5=cccccccc-0000-0000-0000-000000000005
RUN_DIR=$(mktemp -d)
local_marker=$(P -c "select to_regclass('wallet_test.local_bench') is not null")
[ "$local_marker" = t ] || [ "$local_marker" = true ] || { echo "Refusing: tests/db/local fixture marker is missing"; exit 1; }
cleanup() { P -c "delete from auth.users where id in ('$U','$U2','$U3','$U4','$U5')" >/dev/null || true; rm -rf "$RUN_DIR"; }
trap cleanup EXIT
P -c "delete from auth.users where id in ('$U','$U2','$U3','$U4','$U5')" >/dev/null
P -c "insert into auth.users(id,email) values ('$U','conc1@test.pk'),('$U2','conc2@test.pk'),('$U3','conc3@test.pk'),('$U4','conc4@test.pk'),('$U5','conc5@test.pk')" >/dev/null
fail() { echo "FAIL: $1"; exit 1; }

# A: 30 parallel charges of 10 against a balance of 100 -> exactly 10 succeed, balance 0, never negative
P -c "select wallet.charge_credits('$U',400,'setup','setupA')" >/dev/null
for i in $(seq 1 30); do ( P -c "select wallet.charge_credits('$U',10,'conc','A-$i')" >"$RUN_DIR"/conc_A_$i.out ) & done; wait
ok=$(grep -l "walletBalance" "$RUN_DIR"/conc_A_*.out | wc -l); bad=$(grep -l "insufficient_credits" "$RUN_DIR"/conc_A_*.out | wc -l)
bal=$(P -c "select balance from wallet.balances where user_id='$U'")
[ "$ok" = 10 ] && [ "$bad" = 20 ] && [ "$bal" = 0 ] || fail "A ok=$ok insufficient=$bad balance=$bal (expected 10/20/0)"
echo "PASS A: 30 parallel charges -> 10 ok, 20 insufficient, balance 0"

# B: same idempotency key 20x in parallel -> debited once
for i in $(seq 1 20); do ( P -c "select wallet.charge_credits('$U2',50,'conc','same-key')" >"$RUN_DIR"/conc_B_$i.out ) & done; wait
bal=$(P -c "select balance from wallet.balances where user_id='$U2'")
rows=$(P -c "select count(*) from wallet.credit_transactions where user_id='$U2' and idempotency_key='same-key'")
[ "$bal" = 450 ] && [ "$rows" = 1 ] || fail "B balance=$bal rows=$rows (expected 450/1)"
echo "PASS B: 20 parallel retries with one idempotency key -> one debit"

# C: parallel reservations of 300 against 500 -> exactly 1 succeeds, reserved never exceeds balance
for i in $(seq 1 10); do ( P -c "select wallet.reserve_generation(gen_random_uuid(),'$U3','C-$i','chat',300)" >"$RUN_DIR"/conc_C_$i.out ) & done; wait
ok=$(grep -l '"duplicate": false' "$RUN_DIR"/conc_C_*.out | wc -l)
res=$(P -c "select reserved from wallet.balances where user_id='$U3'")
[ "$ok" = 1 ] && [ "$res" = 300 ] || fail "C ok=$ok reserved=$res (expected 1/300)"
echo "PASS C: 10 parallel reservations of 300 on 500 -> 1 ok, reserved 300"

# D: same payment id 10x in parallel -> one bucket, credits once
for i in $(seq 1 10); do ( P -c "select wallet.apply_paid_payment('paddle','txn_conc','$U2','student-pro-monthly',2.99,'USD')" >"$RUN_DIR"/conc_D_$i.out ) & done; wait
buckets=$(P -c "select count(*) from wallet.plan_credit_buckets where user_id='$U2'")
pay=$(P -c "select count(*) from wallet.payments where provider_payment_id='txn_conc'")
rem=$(P -c "select credits_remaining from wallet.plan_credit_buckets where user_id='$U2'")
[ "$buckets" = 1 ] && [ "$pay" = 1 ] && [ "$rem" = 12000 ] || fail "D buckets=$buckets payments=$pay remaining=$rem"
echo "PASS D: 10 parallel replays of one payment -> 1 payment, 1 bucket, 12000 credits"
# E: force the old balance -> bucket / bucket -> balance inversion; both must finish.
P -c "select wallet.apply_paid_payment('paddle','txn_lock_E','$U4','student-pro-monthly',3.00,'USD')" >/dev/null
R=dddddddd-0000-0000-0000-000000000001
P -c "select wallet.reserve_generation('$R','$U4','lock-E','chat',100)" >/dev/null
P -c "begin; select balance from wallet.balances where user_id='$U4' for update; select pg_sleep(0.5); select wallet.charge_credits('$U4',100,'lock-E','lock-E-charge'); commit" >"$RUN_DIR/E_charge.out" & a=$!
P -c "select pg_sleep(0.1); select wallet.settle_generation('$R','$U4',50,'{}')" >"$RUN_DIR/E_settle.out" & b=$!
wait "$a" || fail 'E charge failed / deadlocked'
wait "$b" || fail 'E settlement failed / deadlocked'
rem=$(P -c "select credits_remaining from wallet.plan_credit_buckets where user_id='$U4' and status='active'")
[ "$rem" = 11850 ] || fail "E remaining=$rem (expected 11850)"
echo "PASS E: concurrent direct charge and settlement finish without lock-order deadlock"

# F: a replay holds the balance while a refund starts; refund must not hold payment first.
P -c "begin; select balance from wallet.balances where user_id='$U4' for update; select pg_sleep(0.5); select wallet.apply_paid_payment('paddle','txn_lock_E','$U4','student-pro-monthly',3.00,'USD'); commit" >"$RUN_DIR/F_replay.out" & a=$!
P -c "select pg_sleep(0.1); select wallet.apply_refund('paddle','txn_lock_E','re_lock_F',1.00)" >"$RUN_DIR/F_refund.out" & b=$!
wait "$a" || fail 'F payment replay failed / deadlocked'
wait "$b" || fail 'F refund failed / deadlocked'
refund=$(P -c "select refund_reversed_credits from wallet.payments where provider_payment_id='txn_lock_E'")
[ "$refund" = 4000 ] || fail "F reversed=$refund (expected 4000)"
echo "PASS F: payment replay and refund finish without lock-order deadlock"

# G: distinct approved partial adjustments arriving concurrently must accumulate exactly once.
P -c "select wallet.apply_paid_payment('paddle','txn_parts_G','$U5','student-pro-monthly',3.00,'USD')" >/dev/null
for i in $(seq 1 10); do
  ( P -c "select wallet.apply_refund('paddle','txn_parts_G','re_G_1',1.00)" >"$RUN_DIR/G_first_$i.out" ) &
  ( P -c "select wallet.apply_refund('paddle','txn_parts_G','re_G_2',2.00)" >"$RUN_DIR/G_second_$i.out" ) &
done; wait
refund=$(P -c "select refund_reversed_credits from wallet.payments where provider_payment_id='txn_parts_G'")
status=$(P -c "select status from wallet.payments where provider_payment_id='txn_parts_G'")
rem=$(P -c "select credits_remaining from wallet.plan_credit_buckets where user_id='$U5' and status='active'")
[ "$refund" = 12000 ] && [ "$status" = refunded ] && [ "$rem" = 0 ] || fail "G reversed=$refund status=$status remaining=$rem"
echo "PASS G: 20 concurrent deliveries of two partial refunds reverse exactly 12000 credits"
echo "ALL CONCURRENCY TESTS PASSED"
