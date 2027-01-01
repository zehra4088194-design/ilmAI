-- Dedicated complimentary subscription allowance: never records a fake paid payment.
-- Transactional with the manual subscription/profile; uses the same wallet balance row lock
-- as paid fulfillment/charging and preserves provider-owned subscriptions and buckets.
begin;
create or replace function wallet.apply_manual_plan_grant(
  p_user uuid, p_tier text, p_duration text, p_mode text,
  p_sponsor_name text default null, p_sponsor_type text default null,
  p_expected_start timestamptz default null, p_expected_end timestamptz default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamptz := now();
  v_profile public.profiles;
  v_sub public.subscriptions;
  v_plan wallet.billing_plans;
  v_family text;
  v_cycle text;
  v_ref text;
  v_start timestamptz;
  v_end timestamptz;
  v_key text;
  v_existing wallet.credit_transactions;
  v_bucket_id uuid;
  v_amount bigint := 0;
  v_wallet bigint;
  v_frozen boolean;
  v_already boolean := false;
  v_active boolean := false;
  v_effective_tier public.subscription_tier := 'FREE';
  v_effective_end timestamptz;
  v_effective_ref text;
begin
  if p_user is null or p_tier is null or p_tier not in ('FREE','PRO','ELITE')
     or p_duration is null or p_duration not in ('monthly','yearly','lifetime')
     or p_mode is null or p_mode not in ('include_credits','access_only')
     or ((p_tier = 'FREE' or p_duration = 'lifetime') and p_mode <> 'access_only')
     or (p_tier = 'FREE' and p_duration <> 'lifetime')
     or (p_expected_start is null) <> (p_expected_end is null)
     or (p_expected_start is not null and (p_tier = 'FREE' or p_mode <> 'include_credits'))
     or length(coalesce(p_sponsor_name,'')) > 160
     or (nullif(btrim(coalesce(p_sponsor_name,'')), '') is not null
         and (p_sponsor_type is null or p_sponsor_type not in ('school','college'))) then
    raise exception 'invalid_manual_grant' using errcode = '22023';
  end if;

  -- Verify the recipient before ensure_balance; lock order agrees with wallet paid fulfillment.
  if not exists(select 1 from public.profiles where id = p_user) then
    raise exception 'manual_grant_user_not_found' using errcode = 'P0002';
  end if;
  perform wallet.ensure_balance(p_user);
  select balance, frozen into v_wallet, v_frozen from wallet.balances where user_id = p_user for update;
  select * into strict v_profile from public.profiles where id = p_user for update;

  if p_tier = 'FREE' then
    update public.subscriptions set tier='FREE', status='canceled', cancel_at_period_end=false, updated_at=v_now
     where user_id=p_user and provider='manual_admin' and status <> 'canceled';
    -- Cancel only genuine manual allowance rows. Outstanding generation reservations remain settleable.
    update wallet.plan_credit_buckets b set status='expired', credits_remaining=b.credits_reserved, updated_at=v_now
     where b.user_id=p_user and b.status='active' and exists(
      select 1 from wallet.credit_transactions tx
       where tx.user_id=p_user and tx.plan_bucket_id=b.id and tx.idempotency_key like 'manual-plan:%'
         and tx.reason like 'manual_plan_allowance:%');
  else
    v_ref := 'manual_' || lower(p_tier) || '_' || p_duration || '_' || p_user::text;
    select * into v_sub from public.subscriptions
     where user_id=p_user and provider='manual_admin' and provider_subscription_id=v_ref
       and status='active' and current_period_start <= v_now and current_period_end > v_now
     for update;
    if found then
      -- A repeated grant, or repair of an old access-only grant, uses its exact original period.
      v_start := v_sub.current_period_start;
      v_end := v_sub.current_period_end;
    else
      if p_expected_start is not null then
        raise exception 'manual_grant_period_changed' using errcode = 'P0001';
      end if;
      v_start := v_now;
      v_end := case p_duration when 'monthly' then v_start + interval '1 month'
        when 'yearly' then v_start + interval '1 year'
        else '2099-12-31T23:59:59Z'::timestamptz end;
    end if;
    if p_expected_start is not null and (v_start <> p_expected_start or v_end <> p_expected_end) then
      raise exception 'manual_grant_period_changed' using errcode = 'P0001';
    end if;

    if p_mode='include_credits' then
      if v_frozen then raise exception 'manual_grant_wallet_frozen' using errcode = 'P0001'; end if;
      -- Resolve from the recipient's authoritative profile, not request-provided plan/amount.
      -- Sponsor names only annotate a personal grant; separate institution billing is unchanged.
      v_family := case when v_profile.role::text='parent' then 'parent'
        when v_profile.role::text='teacher' then 'teacher'
        when v_profile.education_level='university' then 'university' else 'student' end;
      v_cycle := case when p_duration='yearly' then 'annual' else 'monthly' end;
      v_key := 'manual-plan:' || v_ref || ':' || extract(epoch from v_start)::text;
      select * into v_existing from wallet.credit_transactions
       where user_id=p_user and idempotency_key=v_key
        and reason like 'manual_plan_allowance:%';
      if found then
        v_already := true;
        v_bucket_id := v_existing.plan_bucket_id;
        select exists(select 1 from wallet.plan_credit_buckets
          where id=v_bucket_id and user_id=p_user and status='active' and period_end>v_now) into v_active;
      else
        select * into v_plan from wallet.billing_plans
         where id=v_family || '-' || lower(p_tier) || '-' || v_cycle
           and active and archived_at is null and family=v_family and cycle=v_cycle and tier_granted=p_tier;
        if not found then raise exception 'manual_grant_plan_unavailable' using errcode = 'P0001'; end if;
        -- The paid wallet has one authoritative active allowance, not additive stacked buckets.
        -- Never replace a provider-owned active bucket or an active purchased entitlement.
        if exists (select 1 from wallet.plan_credit_buckets b
          where b.user_id=p_user and b.status='active' and b.period_end>v_now)
          or exists(select 1 from public.subscriptions s where s.user_id=p_user
            and coalesce(s.provider,'') not in ('manual_admin','school_erp','college_erp')
            and s.status in ('active','trialing','past_due') and s.current_period_end>v_now
            and s.tier::text in ('PRO','ELITE'))
        then
          raise exception 'manual_grant_existing_allowance' using errcode = 'P0001';
        end if;
        -- Revoking/regranting or switching a plan cannot reset the same unexpired gift.
        if exists (select 1 from wallet.credit_transactions tx
          join wallet.plan_credit_buckets b on b.id=tx.plan_bucket_id and b.user_id=tx.user_id
          where tx.user_id=p_user and tx.idempotency_key like 'manual-plan:%'
            and tx.reason like 'manual_plan_allowance:%' and b.period_end>v_now)
        then
          raise exception 'manual_grant_existing_period' using errcode = 'P0001';
        end if;
        v_amount := v_plan.credits_per_period;
        insert into wallet.plan_credit_buckets(user_id, plan_id, period_start, period_end,
          credits_granted, credits_remaining, credits_reserved, status)
        values(p_user,v_plan.id,v_start,v_end,v_amount,v_amount,0,'active')
        returning id into v_bucket_id;
        insert into wallet.credit_transactions(user_id,app,delta,balance_after,reason,idempotency_key,
          wallet_delta,plan_delta,plan_bucket_id,metadata)
        values(p_user,'admin',v_amount,v_wallet,'manual_plan_allowance:'||v_plan.id,v_key,0,v_amount,v_bucket_id,
          jsonb_build_object('source','manual_admin','subscription_ref',v_ref,'period_start',v_start,'period_end',v_end));
        v_active := true;
      end if;
    end if;
    -- Upsert only the exact manual reference; no provider-owned subscription is rewritten.
    insert into public.subscriptions(user_id,tier,status,provider,provider_customer_id,provider_subscription_id,
        current_period_start,current_period_end,cancel_at_period_end,updated_at)
    values (p_user,p_tier::public.subscription_tier,'active','manual_admin',null,v_ref,v_start,v_end,false,v_now)
    on conflict(provider_subscription_id) where provider_subscription_id is not null do update set tier=excluded.tier,status=excluded.status,
      current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,
      cancel_at_period_end=false,updated_at=v_now
    where public.subscriptions.user_id=p_user and public.subscriptions.provider='manual_admin';
    if not found then raise exception 'manual_grant_identity_conflict' using errcode='P0001'; end if;
    update public.subscriptions set status='canceled', updated_at=v_now
     where user_id=p_user and provider='manual_admin' and provider_subscription_id<>v_ref
       and status<>'canceled';
  end if;

  -- Reconcile from all still-active entitlements; setting Free only revokes the manual source.
  select tier,current_period_end,provider_subscription_id into v_effective_tier,v_effective_end,v_effective_ref
    from public.subscriptions where user_id=p_user and status in ('active','trialing','past_due')
      and tier::text in ('PRO','ELITE') and current_period_end>v_now
    order by case tier::text when 'ELITE' then 2 else 1 end desc,current_period_end desc
    limit 1;
  if not found then v_effective_tier:='FREE'; v_effective_end:=null;
  elsif v_effective_ref in ('manual_pro_lifetime_'||p_user::text,'manual_elite_lifetime_'||p_user::text)
    then v_effective_end:=null;
  end if;
  update public.profiles set subscription_tier=v_effective_tier,subscription_expires_at=v_effective_end,
     sponsored_institution_name=case when p_tier='FREE' then null else nullif(btrim(coalesce(p_sponsor_name,'')),'') end,
     sponsored_institution_type=case when p_tier='FREE' or nullif(btrim(coalesce(p_sponsor_name,'')),'') is null
       then null else p_sponsor_type end
   where id=p_user returning * into v_profile;
  return jsonb_build_object('success',true,'tier',p_tier,'duration',p_duration,'expiresAt',v_effective_end,
    'creditsGranted',v_amount,'allowanceAlreadyGranted',v_already,'allowanceActive',v_active,
    'planBucketId',v_bucket_id,'periodStart',v_start,'periodEnd',v_end,
    'user',jsonb_build_object('id',v_profile.id,'full_name',v_profile.full_name,'email',v_profile.email,
      'username',v_profile.username,'sponsored_institution_name',v_profile.sponsored_institution_name,
      'sponsored_institution_type',v_profile.sponsored_institution_type,
      'subscription_tier',v_profile.subscription_tier,'subscription_expires_at',v_profile.subscription_expires_at,
      'xp',v_profile.xp,'created_at',v_profile.created_at));
end $$;
revoke all on function wallet.apply_manual_plan_grant(uuid,text,text,text,text,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function wallet.apply_manual_plan_grant(uuid,text,text,text,text,text,timestamptz,timestamptz) to service_role;
commit;
