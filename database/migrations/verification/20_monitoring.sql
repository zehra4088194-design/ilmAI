-- READ ONLY. Review daily for the first seven days, then on your normal schedule.
select provider, event_id, event_type, status, error, received_at
  from wallet.webhook_events where status = 'failed'
 order by received_at desc limit 100;

select provider, provider_payment_id, status, amount, currency, credits_granted,
       refund_amount, refund_reversed_credits, refund_shortfall_credits, paid_at
  from wallet.payments where paid_at >= now() - interval '7 days'
 order by paid_at desc;

select app, kind, count(*) as requests, sum(credits_used) as credits_used,
       sum(cost_usd) as provider_cost_usd
  from wallet.usage_events where created_at >= now() - interval '7 days'
 group by app, kind order by app, credits_used desc;

select user_id, balance, reserved, frozen from wallet.balances
 where balance < 0 or reserved < 0 or reserved > balance;

select id, user_id, app, kind, expires_at from wallet.generation_requests
 where status = 'reserved' and expires_at < now() order by expires_at;

select (created_at at time zone 'UTC')::date as utc_day,
       count(*) as topped_up_users, sum(delta) as credits_granted
  from wallet.credit_transactions
 where reason = 'daily_free_topup' and created_at >= now() - interval '7 days'
 group by 1 order by 1 desc;

select user_id, provider, provider_payment_id, refund_shortfall_credits
  from wallet.payments where refund_shortfall_credits > 0
 order by refunded_at desc limit 100;
