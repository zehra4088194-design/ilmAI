-- Bounded reconciliation lease for Online video only. Do not apply without
-- backend reconciliation worker; no provider submission is performed here.
begin;
alter table wallet.generation_requests
  add column if not exists video_reconcile_until timestamptz;
alter table wallet.generation_requests
  add constraint generation_video_reconcile_scope check (
    video_reconcile_until is null or
    (app='online' and kind='video' and video_reconcile_until<=created_at+interval '2 hours')
  );

-- A generic release must not unlock accepted/ambiguous jobs before the cap.
-- The wallet RPC updates balances in the same transaction, so rejection also
-- rolls back any balance change. At the cap no additional charge is permitted;
-- preserve a durable unresolved-provider-accounting receipt.
create or replace function wallet.guard_video_reconciliation()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.app='online' and old.kind='video' and old.status='reserved'
      and old.video_reconcile_until is not null then
    if new.status in ('failed','cancelled') then
      if old.video_reconcile_until>now() then
        raise exception 'video_reconciliation_active' using errcode='55000';
      end if;
      new.result:=coalesce(new.result,'{}'::jsonb) ||
        jsonb_build_object('videoReconciliationUnresolved',true,
          'videoReconciliationDeadline',old.video_reconcile_until);
    elsif new.status='completed' and old.video_reconcile_until<=now() then
      raise exception 'video_reconciliation_deadline_elapsed' using errcode='55000';
    end if;
  end if;
  return new;
end $$;
revoke all on function wallet.guard_video_reconciliation() from public,anon,authenticated;
create trigger guard_video_reconciliation
before update of status on wallet.generation_requests
for each row execute function wallet.guard_video_reconciliation();

-- Explicitly recheck after balance locking; a concurrent heartbeat may have
-- extended the previously selected reservation. Never acquire video-job locks
-- here (completion already holds job->balance->reservation).
create or replace function wallet.expire_generation_reservations()
returns integer language plpgsql security definer set search_path='' as $$
declare r record; n int:=0;
begin
  for r in select gr.id,gr.user_id from wallet.generation_requests gr
      join wallet.balances b on b.user_id=gr.user_id
      where gr.status='reserved' and gr.expires_at<now()
      order by gr.user_id,gr.id for update of b skip locked
  loop
    if exists(select 1 from wallet.generation_requests
       where id=r.id and user_id=r.user_id and status='reserved'
       and expires_at<now()
       and (video_reconcile_until is null or video_reconcile_until<=now())) then
      perform wallet.release_generation(r.id,r.user_id,false); n:=n+1;
    end if;
  end loop;
  return n;
end $$;

-- Acquires the fixed, not renewable, absolute cap before any upstream request.
-- Call on every poll or scheduler pass. Returns inactive for terminal or
-- elapsed jobs; no revival and no new credits held. Legacy Picsart jobs can
-- acquire the same lease while their original reservation is still active.
create or replace function online.heartbeat_video_reservation(p_job uuid,p_user uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  j online.video_jobs;
  r wallet.generation_requests;
  deadline timestamptz;
begin
  select * into j from online.video_jobs where id=p_job and user_id=p_user for update;
  if not found then raise exception 'video_job_not_found' using errcode='P0002'; end if;
  if j.status not in ('queued','submitted','processing','downloading','storing') then
    return jsonb_build_object('active',false,'status',j.status);
  end if;
  perform 1 from wallet.balances where user_id=p_user for update;
  select * into r from wallet.generation_requests
    where id=j.generation_request_id and user_id=p_user and app='online' and kind='video' for update;
  if not found then raise exception 'video_reservation_not_found' using errcode='P0002'; end if;
  deadline:=coalesce(r.video_reconcile_until,r.created_at+interval '2 hours');
  if r.status='completed' then
    -- Completed requests are never re-submitted or refunded by polling.
    return jsonb_build_object('active',false,'status',r.status);
  end if;
  if r.status<>'reserved' or r.expires_at<=now() or deadline<=now() then
    if r.status='reserved' then
      if r.video_reconcile_until is null then
        update wallet.generation_requests
          set result=coalesce(result,'{}'::jsonb)||jsonb_build_object(
            'videoReconciliationUnresolved',true,'videoReconciliationDeadline',r.expires_at)
          where id=r.id;
      end if;
      perform wallet.release_generation(r.id,p_user,false);
    end if;
    update online.video_jobs set status='expired',
      error='Reconciliation deadline elapsed; provider outcome unverified; no user credits charged.',
      completed_at=now(),updated_at=now() where id=j.id;
    return jsonb_build_object('active',false,'status','expired','deadline',deadline);
  end if;
  update wallet.generation_requests
    set video_reconcile_until=deadline,expires_at=deadline
    where id=r.id;
  return jsonb_build_object('active',true,'status',j.status,'deadline',deadline);
end $$;
revoke all on function online.heartbeat_video_reservation(uuid,uuid) from public,anon,authenticated;
grant execute on function online.heartbeat_video_reservation(uuid,uuid) to service_role;

CREATE OR REPLACE FUNCTION online.fail_video_job(p_job uuid, p_user uuid, p_status text, p_error text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job online.video_jobs;
begin
  if p_status not in ('failed','cancelled','expired') then
    raise exception 'invalid_video_terminal_status' using errcode='22023';
  end if;
  select * into v_job from online.video_jobs
    where id=p_job and user_id=p_user for update;
  if not found then raise exception 'video_job_not_found' using errcode='P0002'; end if;
  if v_job.status='ready' then return jsonb_build_object('status','ready','assetId',v_job.media_asset_id); end if;
  if v_job.status in ('failed','cancelled','expired') then
    return jsonb_build_object('status',v_job.status,'error',v_job.error);
  end if;
  -- Only this service-role terminal transition may clear an accepted-video hold.
  -- Caller MUST have definitive provider terminal evidence, not poll/network timeout.
  perform 1 from wallet.balances where user_id=p_user for update;
  update wallet.generation_requests set video_reconcile_until=null
    where id=v_job.generation_request_id and user_id=p_user
      and app='online' and kind='video' and status='reserved'
      and video_reconcile_until>now();
  perform wallet.release_generation(v_job.generation_request_id,p_user,p_status='cancelled');
  update online.video_jobs
    set status=p_status,error=left(coalesce(p_error,''),1000),completed_at=now(),updated_at=now()
    where id=p_job and user_id=p_user;
  return jsonb_build_object('status',p_status);
end;
$function$;

CREATE OR REPLACE FUNCTION online.complete_video_job(p_job uuid, p_user uuid, p_asset uuid, p_charge bigint, p_usage jsonb, p_result jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job online.video_jobs;
  v_asset online.media_assets;
  v_settlement jsonb;
  v_openrouter boolean;
begin
  select * into v_job from online.video_jobs
    where id=p_job and user_id=p_user for update;
  if not found then raise exception 'video_job_not_found' using errcode='P0002'; end if;
  if v_job.status='ready' then
    return jsonb_build_object('status','ready','assetId',v_job.media_asset_id,'creditsCharged',v_job.credits_charged);
  end if;
  if v_job.status<>'storing' then
    raise exception 'video_job_not_storing' using errcode='40001';
  end if;
  if p_charge<0 or p_charge>v_job.credits_reserved then
    raise exception 'video_charge_exceeds_reservation' using errcode='22023';
  end if;
  v_openrouter:=coalesce(v_job.config->>'provider','')='openrouter';
  select * into v_asset from online.media_assets
    where id=p_asset and user_id=p_user and kind='video'
      and status=case when v_openrouter then 'pending' else 'ready' end
    for update;
  if not found then raise exception 'video_asset_not_owned' using errcode='42501'; end if;
  if v_openrouter and (
      v_job.media_asset_id is distinct from p_asset or
      v_asset.meta->>'video_job_id' is distinct from p_job::text or
      v_asset.meta->>'provider' is distinct from 'openrouter'
    ) then
    raise exception 'video_asset_link_mismatch' using errcode='42501';
  end if;

  v_settlement := wallet.settle_generation(
    v_job.generation_request_id,p_user,p_charge,p_usage,
    coalesce(p_result,'{}'::jsonb)||jsonb_build_object('videoJobId',p_job,'assetId',p_asset)
  );
  -- OpenRouter's pending asset is not downloadable until the debit and usage
  -- record succeed. This update, settlement and the job completion commit together.
  if v_openrouter then
    update online.media_assets set status='ready'
      where id=p_asset and user_id=p_user and status='pending';
    if not found then raise exception 'video_asset_publish_conflict' using errcode='40001'; end if;
  end if;
  update online.video_jobs
    set status='ready',media_asset_id=p_asset,credits_charged=p_charge,
        provider_usage=coalesce(p_usage,'{}'::jsonb),error=null,completed_at=now(),updated_at=now()
    where id=p_job and user_id=p_user;
  return jsonb_build_object('status','ready','assetId',p_asset,'creditsCharged',p_charge,'settlement',v_settlement);
end;
$function$;

revoke all on function online.complete_video_job(uuid,uuid,uuid,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function online.complete_video_job(uuid,uuid,uuid,bigint,jsonb,jsonb) to service_role;
revoke all on function online.fail_video_job(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function online.fail_video_job(uuid,uuid,text,text) to service_role;
revoke all on function wallet.expire_generation_reservations() from public,anon,authenticated;
grant execute on function wallet.expire_generation_reservations() to service_role;
-- OpenRouter image publication is atomic too; this does NOT extend the
-- image reservation or solve ambiguous synchronous upstream outcomes.
create or replace function online.complete_image_generation(
  p_id uuid,p_user uuid,p_asset uuid,p_charge bigint,p_usage jsonb,p_result jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  r wallet.generation_requests;
  a online.media_assets;
  settlement jsonb;
  output jsonb;
begin
  perform 1 from wallet.balances where user_id=p_user for update;
  select * into r from wallet.generation_requests
    where id=p_id and user_id=p_user and app='online' and kind='image' for update;
  if not found then raise exception 'image_reservation_not_found' using errcode='P0002'; end if;
  if r.status='completed' then
    return jsonb_build_object('charged',r.charged,'result',r.result,'duplicate',true);
  end if;
  if r.status<>'reserved' or r.expires_at<=now() then
    raise exception 'image_reservation_not_active' using errcode='55000';
  end if;
  select * into a from online.media_assets
    where id=p_asset and user_id=p_user and kind='image' and status='pending'
    for update;
  if not found or a.meta->>'request_id' is distinct from p_id::text
      or a.meta->>'provider' is distinct from 'openrouter' then
    raise exception 'image_asset_link_mismatch' using errcode='42501';
  end if;
  output:=coalesce(p_result,'{}'::jsonb)||jsonb_build_object('assetId',p_asset);
  settlement:=wallet.settle_generation(p_id,p_user,p_charge,p_usage,output);
  update online.media_assets set status='ready'
    where id=p_asset and user_id=p_user and status='pending';
  if not found then raise exception 'image_asset_publish_conflict' using errcode='40001'; end if;
  return settlement||jsonb_build_object('result',output);
end $$;
revoke all on function online.complete_image_generation(uuid,uuid,uuid,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function online.complete_image_generation(uuid,uuid,uuid,bigint,jsonb,jsonb) to service_role;
-- Pre-provider gate: the application must require an exact active:true
-- response, and abort on missing RPC/transport error, before any paid image call.
-- This does not claim the reservation or extend its original sync expiry.
create or replace function online.assert_image_generation_active(p_id uuid,p_user uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  b wallet.balances;
  r wallet.generation_requests;
begin
  select * into b from wallet.balances where user_id=p_user for update;
  if not found or b.frozen then return jsonb_build_object('active',false); end if;
  select * into r from wallet.generation_requests
    where id=p_id and user_id=p_user and app='online' and kind='image' for update;
  if not found then return jsonb_build_object('active',false); end if;
  return jsonb_build_object('active',r.status='reserved' and r.expires_at>now());
end $$;
revoke all on function online.assert_image_generation_active(uuid,uuid) from public,anon,authenticated;
grant execute on function online.assert_image_generation_active(uuid,uuid) to service_role;
commit;
