-- LOCAL REVIEW: no production application. All changes are confined to finance.
begin;
-- REVIEW ONLY: native draft, no payment/approval or legacy path changes.
create table public.school_native_payroll_draft_receipts (
 organization_id uuid not null,request_id uuid not null,actor_id uuid not null,payroll_month date not null,
 notes text not null,run_id uuid not null,item_count integer not null check(item_count>0),
 created_at timestamptz not null default now(),primary key(organization_id,request_id)
);
alter table public.school_native_payroll_draft_receipts enable row level security;
revoke all on table public.school_native_payroll_draft_receipts from public,anon,authenticated,service_role;
grant select,insert on table public.school_native_payroll_draft_receipts to service_role;

create function public.school_native_create_payroll_draft(
 p_actor uuid,p_organization uuid,p_request uuid,p_month date,p_notes text default ''
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 v_currency text; v_actor uuid; v_modules text[]; v_status text;
 v_notes text:=pg_catalog.btrim(coalesce(p_notes,''));
 v_end date; v_id uuid; v_receipt public.school_native_payroll_draft_receipts%rowtype;
 v_rows jsonb; v_count integer; v_invalid integer; v_distinct integer; v_total numeric;
begin
 if p_actor is null or p_organization is null or p_request is null or p_month is null
    or not pg_catalog.isfinite(p_month) or extract(day from p_month)<>1
    or p_month<date '2000-01-01' or p_month>date '2100-12-01' or pg_catalog.char_length(v_notes)>1000 then
  raise exception using errcode='22023',message='invalid_payroll_request';
 end if;
 v_end:=(p_month + interval '1 month' - interval '1 day')::date;
 -- All new drafts for this organization serialize. Legacy writer does not yet cooperate.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('school-native-payroll:'||p_organization::text,0));
 select currency,status into v_currency,v_status from public.school_organizations where id=p_organization for share;
 if not found or v_status not in ('active','trial') or v_currency is null then
  raise exception using errcode='42501',message='payroll_not_authorized';
 end if;
 select id into v_actor from public.school_memberships where organization_id=p_organization
   and profile_id=p_actor and status='active' and member_role in ('owner','admin','accountant') order by id limit 1 for share;
 if not found then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 select enabled_modules,billing_status into v_modules,v_status from public.school_organization_plan_settings
 where organization_id=p_organization for share;
 if not found or not coalesce('payroll'=any(v_modules),false) or v_status not in ('trial','active') then
  raise exception using errcode='42501',message='payroll_not_authorized';
 end if;
 select * into v_receipt from public.school_native_payroll_draft_receipts where organization_id=p_organization and request_id=p_request;
 if found then
  if v_receipt.actor_id<>p_actor or v_receipt.payroll_month<>p_month or v_receipt.notes<>v_notes then
   raise exception using errcode='23505',message='payroll_request_conflict';
  end if;
  if not exists(select 1 from public.school_payroll_runs where id=v_receipt.run_id and organization_id=p_organization and payroll_month=p_month) then
   raise exception using errcode='55000',message='payroll_receipt_requires_review';
  end if;
  return pg_catalog.jsonb_build_object('runId',v_receipt.run_id,'itemCount',v_receipt.item_count,'replayed',true);
 end if;
 if exists(select 1 from public.school_payroll_runs where organization_id=p_organization and payroll_month between p_month and v_end) then
  raise exception using errcode='23505',message='payroll_month_exists';
 end if;
 -- Frozen full-month salary snapshot. Fail closed instead of silently prorating, mixing currencies or skipping bad records.
 with candidate as materialized (
  select c.membership_id,c.base_salary,c.currency,c.pay_frequency,c.effective_from,c.effective_to
  from public.school_staff_compensation c
  where c.organization_id=p_organization and c.is_active
    and c.effective_from<=v_end and (c.effective_to is null or c.effective_to>=p_month)
  for share of c
 ), shaped as (
  select c.membership_id,c.base_salary,
   (m.id is not null and m.status='active' and m.member_role in ('owner','admin','accountant','teacher','staff','admissions','coordinator')
    and c.currency=v_currency and c.pay_frequency='monthly'
    and c.effective_from<=p_month and (c.effective_to is null or c.effective_to>=v_end)
    and c.base_salary>=0 and c.base_salary<=9999999999.99) as valid
  from candidate c left join public.school_memberships m on m.id=c.membership_id and m.organization_id=p_organization
 )
 select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('membership_id',membership_id,'base_salary',base_salary) order by membership_id),'[]'::jsonb),
   count(*)::integer,count(*) filter(where valid is distinct from true)::integer,
   count(distinct membership_id)::integer,coalesce(sum(base_salary),0)
 into v_rows,v_count,v_invalid,v_distinct,v_total from shaped;
 if v_count<1 or v_count>10000 or v_invalid<>0 or v_distinct<>v_count or v_total<0 or v_total>999999999999.99 then
  raise exception using errcode='55000',message='payroll_compensation_requires_review';
 end if;
 insert into public.school_payroll_runs(organization_id,payroll_month,status,gross_amount,deductions_amount,net_amount,notes,created_by)
 values(p_organization,p_month,'draft',v_total,0,v_total,nullif(v_notes,''),p_actor) returning id into v_id;
 insert into public.school_payroll_items(organization_id,payroll_run_id,membership_id,base_salary,bonus_amount,deduction_amount,net_amount,payment_status)
 select p_organization,v_id,r.membership_id,r.base_salary,0,0,r.base_salary,'unpaid'
 from pg_catalog.jsonb_to_recordset(v_rows) as r(membership_id uuid,base_salary numeric);
 insert into public.school_audit_logs(organization_id,actor_user_id,action,entity_type,entity_id,metadata)
 values(p_organization,p_actor,'create','payroll_run',v_id::text,
  pg_catalog.jsonb_build_object('payrollMonth',p_month,'grossAmount',v_total,'itemCount',v_count,'source','native_atomic_draft'));
 insert into public.school_native_payroll_draft_receipts(organization_id,request_id,actor_id,payroll_month,notes,run_id,item_count)
 values(p_organization,p_request,p_actor,p_month,v_notes,v_id,v_count);
 return pg_catalog.jsonb_build_object('runId',v_id,'itemCount',v_count,'replayed',false);
end
$$;
revoke all on function public.school_native_create_payroll_draft(uuid,uuid,uuid,date,text) from public,anon,authenticated;
grant execute on function public.school_native_create_payroll_draft(uuid,uuid,uuid,date,text) to service_role;

-- REVIEW ONLY. Atomic recording of already-received school fees, never transfer/debit funds.
create table public.school_native_bulk_fee_receipts (
 organization_id uuid not null, request_id uuid not null, actor_id uuid not null,
 items jsonb not null, method text not null, provider_reference text, notes text not null,
 group_id uuid not null unique, receipt_number text not null,
 item_count integer not null check(item_count between 1 and 100),
 total numeric(14,2) not null check(total>0), created_at timestamptz not null default now(),
 primary key(organization_id,request_id),unique(organization_id,receipt_number)
);
create unique index school_native_bulk_fee_reference_uniq on public.school_native_bulk_fee_receipts(organization_id,provider_reference) where provider_reference is not null;
alter table public.school_native_bulk_fee_receipts enable row level security;
revoke all on table public.school_native_bulk_fee_receipts from public,anon,authenticated,service_role;
grant select,insert on table public.school_native_bulk_fee_receipts to service_role;
create function public.school_native_bulk_fee_receipt_immutable()
returns trigger language plpgsql security invoker set search_path='' as $$
begin raise exception using errcode='42501',message='native_fee_receipt_is_immutable';end
$$;
revoke all on function public.school_native_bulk_fee_receipt_immutable() from public,anon,authenticated,service_role;
create trigger school_native_bulk_fee_receipts_immutable before update or delete on public.school_native_bulk_fee_receipts
for each row execute function public.school_native_bulk_fee_receipt_immutable();

create function public.school_native_record_bulk_fee(
 p_actor uuid,p_organization uuid,p_request uuid,p_items jsonb,p_method text,p_reference text default null,p_notes text default ''
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 v_actor uuid; v_modules text[]; v_status text;
 v_notes text:=pg_catalog.btrim(coalesce(p_notes,'')); v_reference text:=nullif(pg_catalog.upper(pg_catalog.btrim(coalesce(p_reference,''))),'');
 v_items jsonb; v_total numeric; v_count integer; v_distinct integer; v_locked integer;
 v_row record; v_old numeric; v_payment record;
 v_group uuid; v_number text; v_receipt public.school_native_bulk_fee_receipts%rowtype;
begin
 if p_actor is null or p_organization is null or p_request is null or p_items is null or pg_catalog.jsonb_typeof(p_items)<>'array'
    or p_method is null or p_method not in ('cash','bank','card','wallet','online') or pg_catalog.char_length(v_notes)>1000
    or (p_method='cash' and v_reference is not null)
    or (p_method<>'cash' and (v_reference is null or v_reference !~ '^[A-Z0-9][A-Z0-9 ./_:-]{2,119}$')) then
  raise exception using errcode='22023',message='invalid_fee_request';
 end if;
 if pg_catalog.jsonb_array_length(p_items) not between 1 and 100 then raise exception using errcode='22023',message='invalid_fee_request';end if;
 for v_row in select x from pg_catalog.jsonb_array_elements(p_items) as t(x) loop
  if pg_catalog.jsonb_typeof(v_row.x)<>'object' or not(v_row.x ?& array['invoiceId','amount'])
   or (v_row.x-array['invoiceId','amount'])<>'{}'::jsonb
   or pg_catalog.jsonb_typeof(v_row.x->'invoiceId')<>'string' or pg_catalog.jsonb_typeof(v_row.x->'amount')<>'string'
   or (v_row.x->>'invoiceId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or (v_row.x->>'amount') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then
    raise exception using errcode='22023',message='invalid_fee_request';
  end if;
  if (v_row.x->>'amount')::numeric<=0 then raise exception using errcode='22023',message='invalid_fee_request';end if;
 end loop;
 with parsed as (select (x->>'invoiceId')::uuid as id,(x->>'amount')::numeric(12,2) as amount from pg_catalog.jsonb_array_elements(p_items) t(x))
 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('invoiceId',id,'amount',amount) order by id),
  count(*)::integer,count(distinct id)::integer,sum(amount)
 into v_items,v_count,v_distinct,v_total from parsed;
 if v_count<>v_distinct or v_total is null or v_total<=0 or v_total>999999999999.99 then
  raise exception using errcode='22023',message='invalid_fee_request';
 end if;
 -- Scope auth in both wrapper and DB, serialize request IDs and fee recordings for this tenant.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('school-native-bulk-fee:'||p_organization::text,0));
 select status into v_status from public.school_organizations where id=p_organization for share;
 if not found or v_status not in ('active','trial') then raise exception using errcode='42501',message='fees_not_authorized';end if;
 select id into v_actor from public.school_memberships where organization_id=p_organization and profile_id=p_actor
 and status='active' and member_role in ('owner','admin','accountant') order by id limit 1 for share;
 if not found then raise exception using errcode='42501',message='fees_not_authorized';end if;
 select enabled_modules,billing_status into v_modules,v_status from public.school_organization_plan_settings where organization_id=p_organization for share;
 if not found or not coalesce('fees'=any(v_modules),false) or v_status not in ('trial','active') then raise exception using errcode='42501',message='fees_not_authorized';end if;
 select * into v_receipt from public.school_native_bulk_fee_receipts where organization_id=p_organization and request_id=p_request;
 if found then
  if v_receipt.actor_id<>p_actor or v_receipt.items<>v_items or v_receipt.method<>p_method
     or v_receipt.provider_reference is distinct from v_reference or v_receipt.notes<>v_notes then
   raise exception using errcode='23505',message='fee_request_conflict';
  end if;
  -- Receipt is immutable, but legacy admin can change payment records; don't attest an inconsistent historical group.
  if not exists(select 1 from public.school_fee_payments where organization_id=p_organization and payment_group_id=v_receipt.group_id
    having count(*)=v_receipt.item_count and sum(amount)=v_receipt.total
      and pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('invoiceId',invoice_id,'amount',amount) order by invoice_id)=v_receipt.items
      and bool_and(payment_method=v_receipt.method and provider_reference is not distinct from v_receipt.provider_reference
                   and received_by=v_receipt.actor_id and coalesce(notes,'')=v_receipt.notes)) then
   raise exception using errcode='55000',message='fee_receipt_requires_review';
  end if;
  return pg_catalog.jsonb_build_object('groupId',v_receipt.group_id,'receiptNumber',v_receipt.receipt_number,'itemCount',v_receipt.item_count,'total',v_receipt.total::text,'replayed',true);
 end if;
 if v_reference is not null and (exists(select 1 from public.school_native_bulk_fee_receipts where organization_id=p_organization and provider_reference=v_reference)
  or exists(select 1 from public.school_fee_payments where organization_id=p_organization and pg_catalog.upper(pg_catalog.btrim(provider_reference))=v_reference)) then
  raise exception using errcode='23505',message='fee_reference_exists';
 end if;

 -- Lock exact invoices in stable order; after locks, recheck actual ledger sum.
 perform i.id from public.school_fee_invoices i join pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric) on r."invoiceId"=i.id
 where i.organization_id=p_organization order by i.id for update of i;
 get diagnostics v_locked=row_count;
 if v_locked<>v_count then raise exception using errcode='42501',message='fee_invoice_unavailable';end if;
 for v_row in select i.id,i.total_amount,i.paid_amount,i.status,r.amount as incoming
   from public.school_fee_invoices i join pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric)
   on r."invoiceId"=i.id where i.organization_id=p_organization order by i.id loop
  select coalesce(sum(amount),0) into v_old from public.school_fee_payments where invoice_id=v_row.id and organization_id=p_organization;
  if v_row.status not in ('issued','partial','overdue') or v_old<>v_row.paid_amount or v_old+v_row.incoming>v_row.total_amount then
   raise exception using errcode='55000',message='fee_invoice_requires_review';
  end if;
 end loop;
 v_group:=pg_catalog.gen_random_uuid();
 v_number:='NATIVE-'||v_group::text;
 insert into public.school_fee_payments(organization_id,invoice_id,amount,payment_method,provider_reference,receipt_number,payment_group_id,received_by,notes)
 select p_organization,r."invoiceId",r.amount,p_method,v_reference,
    v_number||'-'||pg_catalog.row_number() over(order by r."invoiceId")::text,v_group,p_actor,nullif(v_notes,'')
 from pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric);
 -- Keep existing school_apply_fee_payment trigger; assert exact postcondition before commit.
 for v_payment in select i.id,i.paid_amount,i.total_amount,i.status from public.school_fee_invoices i
  join pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric) on r."invoiceId"=i.id where i.organization_id=p_organization loop
  select coalesce(sum(amount),0) into v_old from public.school_fee_payments where invoice_id=v_payment.id and organization_id=p_organization;
  if v_payment.paid_amount<>v_old or v_old>v_payment.total_amount
   or v_payment.status<>(case when v_old=v_payment.total_amount then 'paid' else 'partial' end) then
    raise exception using errcode='55000',message='fee_invoice_requires_review';
  end if;
 end loop;
 insert into public.school_audit_logs(organization_id,actor_user_id,action,entity_type,entity_id,metadata)
 values(p_organization,p_actor,'bulk_create','fee_payment_group',v_group::text,
  pg_catalog.jsonb_build_object('count',v_count,'total',v_total,'source','native_atomic_received_fee','receiptNumber',v_number));
 insert into public.school_native_bulk_fee_receipts(organization_id,request_id,actor_id,items,method,provider_reference,notes,group_id,receipt_number,item_count,total)
 values(p_organization,p_request,p_actor,v_items,p_method,v_reference,v_notes,v_group,v_number,v_count,v_total);
 return pg_catalog.jsonb_build_object('groupId',v_group,'receiptNumber',v_number,'itemCount',v_count,'total',v_total::text,'replayed',false);
end
$$;
revoke all on function public.school_native_record_bulk_fee(uuid,uuid,uuid,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.school_native_record_bulk_fee(uuid,uuid,uuid,jsonb,text,text,text) to service_role;

-- REVIEW ONLY. Atomic recording of already-received college fees, never transfer/debit funds.
create table public.college_native_bulk_fee_receipts (
 organization_id uuid not null, request_id uuid not null, actor_id uuid not null,
 items jsonb not null, method text not null, provider_reference text, notes text not null,
 group_id uuid not null unique, receipt_number text not null,
 item_count integer not null check(item_count between 1 and 100),
 total numeric(14,2) not null check(total>0), created_at timestamptz not null default now(),
 primary key(organization_id,request_id),unique(organization_id,receipt_number)
);
create unique index college_native_bulk_fee_reference_uniq on public.college_native_bulk_fee_receipts(organization_id,provider_reference) where provider_reference is not null;
alter table public.college_native_bulk_fee_receipts enable row level security;
revoke all on table public.college_native_bulk_fee_receipts from public,anon,authenticated,service_role;
grant select,insert on table public.college_native_bulk_fee_receipts to service_role;
create function public.college_native_bulk_fee_receipt_immutable()
returns trigger language plpgsql security invoker set search_path='' as $$
begin raise exception using errcode='42501',message='native_fee_receipt_is_immutable';end
$$;
revoke all on function public.college_native_bulk_fee_receipt_immutable() from public,anon,authenticated,service_role;
create trigger college_native_bulk_fee_receipts_immutable before update or delete on public.college_native_bulk_fee_receipts
for each row execute function public.college_native_bulk_fee_receipt_immutable();

create function public.college_native_record_bulk_fee(
 p_actor uuid,p_organization uuid,p_request uuid,p_items jsonb,p_method text,p_reference text default null,p_notes text default ''
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 v_actor uuid; v_modules text[]; v_status text;
 v_notes text:=pg_catalog.btrim(coalesce(p_notes,'')); v_reference text:=nullif(pg_catalog.upper(pg_catalog.btrim(coalesce(p_reference,''))),'');
 v_items jsonb; v_total numeric; v_count integer; v_distinct integer; v_locked integer;
 v_row record; v_old numeric; v_payment record;
 v_group uuid; v_number text; v_receipt public.college_native_bulk_fee_receipts%rowtype;
begin
 if p_actor is null or p_organization is null or p_request is null or p_items is null or pg_catalog.jsonb_typeof(p_items)<>'array'
    or p_method is null or p_method not in ('cash','bank','card','wallet','online') or pg_catalog.char_length(v_notes)>1000
    or (p_method='cash' and v_reference is not null)
    or (p_method<>'cash' and (v_reference is null or v_reference !~ '^[A-Z0-9][A-Z0-9 ./_:-]{2,119}$')) then
  raise exception using errcode='22023',message='invalid_fee_request';
 end if;
 if pg_catalog.jsonb_array_length(p_items) not between 1 and 100 then raise exception using errcode='22023',message='invalid_fee_request';end if;
 for v_row in select x from pg_catalog.jsonb_array_elements(p_items) as t(x) loop
  if pg_catalog.jsonb_typeof(v_row.x)<>'object' or not(v_row.x ?& array['invoiceId','amount'])
   or (v_row.x-array['invoiceId','amount'])<>'{}'::jsonb
   or pg_catalog.jsonb_typeof(v_row.x->'invoiceId')<>'string' or pg_catalog.jsonb_typeof(v_row.x->'amount')<>'string'
   or (v_row.x->>'invoiceId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or (v_row.x->>'amount') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then
    raise exception using errcode='22023',message='invalid_fee_request';
  end if;
  if (v_row.x->>'amount')::numeric<=0 then raise exception using errcode='22023',message='invalid_fee_request';end if;
 end loop;
 with parsed as (select (x->>'invoiceId')::uuid as id,(x->>'amount')::numeric(12,2) as amount from pg_catalog.jsonb_array_elements(p_items) t(x))
 select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('invoiceId',id,'amount',amount) order by id),
  count(*)::integer,count(distinct id)::integer,sum(amount)
 into v_items,v_count,v_distinct,v_total from parsed;
 if v_count<>v_distinct or v_total is null or v_total<=0 or v_total>999999999999.99 then
  raise exception using errcode='22023',message='invalid_fee_request';
 end if;
 -- Scope auth in both wrapper and DB, serialize request IDs and fee recordings for this tenant.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('college-native-bulk-fee:'||p_organization::text,0));
 select status into v_status from public.college_organizations where id=p_organization for share;
 if not found or v_status not in ('active','trial') then raise exception using errcode='42501',message='fees_not_authorized';end if;
 select id into v_actor from public.college_memberships where organization_id=p_organization and profile_id=p_actor
 and status='active' and member_role in ('owner','admin','accountant') order by id limit 1 for share;
 if not found then raise exception using errcode='42501',message='fees_not_authorized';end if;
 select enabled_modules,billing_status into v_modules,v_status from public.college_organization_plan_settings where organization_id=p_organization for share;
 if not found or not coalesce('fees'=any(v_modules),false) or v_status not in ('trial','active') then raise exception using errcode='42501',message='fees_not_authorized';end if;
 select * into v_receipt from public.college_native_bulk_fee_receipts where organization_id=p_organization and request_id=p_request;
 if found then
  if v_receipt.actor_id<>p_actor or v_receipt.items<>v_items or v_receipt.method<>p_method
     or v_receipt.provider_reference is distinct from v_reference or v_receipt.notes<>v_notes then
   raise exception using errcode='23505',message='fee_request_conflict';
  end if;
  -- Receipt is immutable, but legacy admin can change payment records; don't attest an inconsistent historical group.
  if not exists(select 1 from public.college_fee_payments where organization_id=p_organization and payment_group_id=v_receipt.group_id
    having count(*)=v_receipt.item_count and sum(amount)=v_receipt.total
      and pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('invoiceId',invoice_id,'amount',amount) order by invoice_id)=v_receipt.items
      and bool_and(payment_method=v_receipt.method and provider_reference is not distinct from v_receipt.provider_reference
                   and received_by=v_receipt.actor_id and coalesce(notes,'')=v_receipt.notes)) then
   raise exception using errcode='55000',message='fee_receipt_requires_review';
  end if;
  return pg_catalog.jsonb_build_object('groupId',v_receipt.group_id,'receiptNumber',v_receipt.receipt_number,'itemCount',v_receipt.item_count,'total',v_receipt.total::text,'replayed',true);
 end if;
 if v_reference is not null and (exists(select 1 from public.college_native_bulk_fee_receipts where organization_id=p_organization and provider_reference=v_reference)
  or exists(select 1 from public.college_fee_payments where organization_id=p_organization and pg_catalog.upper(pg_catalog.btrim(provider_reference))=v_reference)) then
  raise exception using errcode='23505',message='fee_reference_exists';
 end if;

 -- Lock exact invoices in stable order; after locks, recheck actual ledger sum.
 perform i.id from public.college_fee_invoices i join pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric) on r."invoiceId"=i.id
 where i.organization_id=p_organization order by i.id for update of i;
 get diagnostics v_locked=row_count;
 if v_locked<>v_count then raise exception using errcode='42501',message='fee_invoice_unavailable';end if;
 for v_row in select i.id,i.total_amount,i.paid_amount,i.status,r.amount as incoming
   from public.college_fee_invoices i join pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric)
   on r."invoiceId"=i.id where i.organization_id=p_organization order by i.id loop
  select coalesce(sum(amount),0) into v_old from public.college_fee_payments where invoice_id=v_row.id and organization_id=p_organization;
  if v_row.status not in ('issued','partial','overdue') or v_old<>v_row.paid_amount or v_old+v_row.incoming>v_row.total_amount then
   raise exception using errcode='55000',message='fee_invoice_requires_review';
  end if;
 end loop;
 v_group:=pg_catalog.gen_random_uuid();
 v_number:='NATIVE-'||v_group::text;
 insert into public.college_fee_payments(organization_id,invoice_id,amount,payment_method,provider_reference,receipt_number,payment_group_id,received_by,notes)
 select p_organization,r."invoiceId",r.amount,p_method,v_reference,
    v_number||'-'||pg_catalog.row_number() over(order by r."invoiceId")::text,v_group,p_actor,nullif(v_notes,'')
 from pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric);
 -- Keep existing college_apply_fee_payment trigger; assert exact postcondition before commit.
 for v_payment in select i.id,i.paid_amount,i.total_amount,i.status from public.college_fee_invoices i
  join pg_catalog.jsonb_to_recordset(v_items) as r("invoiceId" uuid,amount numeric) on r."invoiceId"=i.id where i.organization_id=p_organization loop
  select coalesce(sum(amount),0) into v_old from public.college_fee_payments where invoice_id=v_payment.id and organization_id=p_organization;
  if v_payment.paid_amount<>v_old or v_old>v_payment.total_amount
   or v_payment.status<>(case when v_old=v_payment.total_amount then 'paid' else 'partial' end) then
    raise exception using errcode='55000',message='fee_invoice_requires_review';
  end if;
 end loop;
 insert into public.college_audit_logs(organization_id,actor_user_id,action,entity_type,entity_id,metadata)
 values(p_organization,p_actor,'bulk_create','fee_payment_group',v_group::text,
  pg_catalog.jsonb_build_object('count',v_count,'total',v_total,'source','native_atomic_received_fee','receiptNumber',v_number));
 insert into public.college_native_bulk_fee_receipts(organization_id,request_id,actor_id,items,method,provider_reference,notes,group_id,receipt_number,item_count,total)
 values(p_organization,p_request,p_actor,v_items,p_method,v_reference,v_notes,v_group,v_number,v_count,v_total);
 return pg_catalog.jsonb_build_object('groupId',v_group,'receiptNumber',v_number,'itemCount',v_count,'total',v_total::text,'replayed',false);
end
$$;
revoke all on function public.college_native_record_bulk_fee(uuid,uuid,uuid,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.college_native_record_bulk_fee(uuid,uuid,uuid,jsonb,text,text,text) to service_role;


-- Every payment writer uses the same invoice lock before its amount is added.
create function public.school_native_fee_ledger_guard()
returns trigger language plpgsql security invoker set search_path='' as $$
declare v_invoice uuid; v_org uuid; v_total numeric; v_paid numeric; v_sum numeric; v_status text; v_incoming numeric;
begin
 if TG_OP='DELETE' then
  v_invoice:=old.invoice_id;v_org:=old.organization_id;v_incoming:=-old.amount;
 elsif TG_OP='UPDATE' then
  if new.invoice_id<>old.invoice_id or new.organization_id<>old.organization_id then
   raise exception using errcode='22023',message='fee_invoice_identity_immutable';end if;
  v_invoice:=old.invoice_id;v_org:=old.organization_id;v_incoming:=new.amount-old.amount;
 else
  v_invoice:=new.invoice_id;v_org:=new.organization_id;v_incoming:=new.amount;
 end if;
 select total_amount,paid_amount,status into v_total,v_paid,v_status
 from public.school_fee_invoices where id=v_invoice and organization_id=v_org for update;
 if not found then
  if TG_OP='DELETE' then return old;end if;
  raise exception using errcode='42501',message='fee_invoice_unavailable';end if;
 if TG_OP in ('DELETE','UPDATE') then
  if old.receipt_number like 'NATIVE-%' then raise exception using errcode='42501',message='native_fee_receipt_immutable';end if;
 end if;
 select coalesce(sum(amount),0) into v_sum from public.school_fee_payments
 where invoice_id=v_invoice and organization_id=v_org;
 if v_sum<>v_paid or v_sum+v_incoming<0 or v_sum+v_incoming>v_total then
  raise exception using errcode='55000',message='fee_invoice_requires_review';end if;
 if TG_OP='INSERT' and v_status not in ('issued','partial','overdue') then
  raise exception using errcode='55000',message='fee_invoice_not_collectible';end if;
 if TG_OP='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function public.school_native_fee_ledger_guard() from public,anon,authenticated,service_role;
create trigger school_native_fee_ledger_guard before insert or update or delete on public.school_fee_payments
for each row execute function public.school_native_fee_ledger_guard();

-- Every payment writer uses the same invoice lock before its amount is added.
create function public.college_native_fee_ledger_guard()
returns trigger language plpgsql security invoker set search_path='' as $$
declare v_invoice uuid; v_org uuid; v_total numeric; v_paid numeric; v_sum numeric; v_status text; v_incoming numeric;
begin
 if TG_OP='DELETE' then
  v_invoice:=old.invoice_id;v_org:=old.organization_id;v_incoming:=-old.amount;
 elsif TG_OP='UPDATE' then
  if new.invoice_id<>old.invoice_id or new.organization_id<>old.organization_id then
   raise exception using errcode='22023',message='fee_invoice_identity_immutable';end if;
  v_invoice:=old.invoice_id;v_org:=old.organization_id;v_incoming:=new.amount-old.amount;
 else
  v_invoice:=new.invoice_id;v_org:=new.organization_id;v_incoming:=new.amount;
 end if;
 select total_amount,paid_amount,status into v_total,v_paid,v_status
 from public.college_fee_invoices where id=v_invoice and organization_id=v_org for update;
 if not found then
  if TG_OP='DELETE' then return old;end if;
  raise exception using errcode='42501',message='fee_invoice_unavailable';end if;
 if TG_OP in ('DELETE','UPDATE') then
  if old.receipt_number like 'NATIVE-%' then raise exception using errcode='42501',message='native_fee_receipt_immutable';end if;
 end if;
 select coalesce(sum(amount),0) into v_sum from public.college_fee_payments
 where invoice_id=v_invoice and organization_id=v_org;
 if v_sum<>v_paid or v_sum+v_incoming<0 or v_sum+v_incoming>v_total then
  raise exception using errcode='55000',message='fee_invoice_requires_review';end if;
 if TG_OP='INSERT' and v_status not in ('issued','partial','overdue') then
  raise exception using errcode='55000',message='fee_invoice_not_collectible';end if;
 if TG_OP='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function public.college_native_fee_ledger_guard() from public,anon,authenticated,service_role;
create trigger college_native_fee_ledger_guard before insert or update or delete on public.college_fee_payments
for each row execute function public.college_native_fee_ledger_guard();

-- Normalize future months in the web adapter; leave historical dates unchanged.
create function public.school_native_payroll_month_guard()
returns trigger language plpgsql security invoker set search_path='' as $$
declare v_first date;
begin
 if TG_OP='UPDATE' then
  if old.organization_id<>new.organization_id or old.payroll_month<>new.payroll_month then
   raise exception using errcode='22023',message='payroll_month_immutable';end if;
  return new;
 end if;
 if extract(day from new.payroll_month)<>1 then
  raise exception using errcode='22023',message='payroll_month_must_be_first';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('school-native-payroll:'||new.organization_id::text,0));
 v_first:=new.payroll_month;
 if exists(select 1 from public.school_payroll_runs where organization_id=new.organization_id
     and payroll_month between v_first and (v_first+interval '1 month'-interval '1 day')::date) then
   raise exception using errcode='23505',message='payroll_month_exists';end if;
 return new;
end $$;
revoke all on function public.school_native_payroll_month_guard() from public,anon,authenticated,service_role;
create trigger school_native_payroll_month_guard before insert or update of organization_id,payroll_month on public.school_payroll_runs
for each row execute function public.school_native_payroll_month_guard();
create function public.institution_native_finance_capabilities(p_actor uuid,p_org uuid,p_kind text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_modules text[];
begin
 if p_kind='school' then
  select p.enabled_modules into v_modules from public.school_organizations o join public.school_organization_plan_settings p on p.organization_id=o.id
   where o.id=p_org and o.status in ('active','trial') and p.billing_status in ('active','trial')
   and exists(select 1 from public.school_memberships m where m.organization_id=o.id and m.profile_id=p_actor and m.status='active' and m.member_role in ('owner','admin','accountant'));
 elsif p_kind='college' then
  select p.enabled_modules into v_modules from public.college_organizations o join public.college_organization_plan_settings p on p.organization_id=o.id
   where o.id=p_org and o.status in ('active','trial') and p.billing_status in ('active','trial')
   and exists(select 1 from public.college_memberships m where m.organization_id=o.id and m.profile_id=p_actor and m.status='active' and m.member_role in ('owner','admin','accountant'));
 end if;
 return pg_catalog.jsonb_build_object('bulkFee',coalesce('fees'=any(v_modules),false),'payrollDraft',coalesce(p_kind='school' and 'payroll'=any(v_modules),false));
end $$;
revoke all on function public.institution_native_finance_capabilities(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.institution_native_finance_capabilities(uuid,uuid,text) to service_role;

-- Manual claim review is atomic with receipt creation; an invalid payment never
-- leaves the claim marked verified. Existing historical claims are not rewritten.
create function public.institution_native_review_fee_claim(p_actor uuid,p_org uuid,p_kind text,p_claim uuid,p_decision text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.institution_fee_payment_claims; method_name text; receipt text; matching boolean;
begin
 if p_decision not in ('verified','rejected') or p_kind not in ('school','college') or p_actor is null
    or not coalesce((public.institution_native_finance_capabilities(p_actor,p_org,p_kind)->>'bulkFee')::boolean,false) then
  raise exception using errcode='42501',message='fees_not_authorized';end if;
 select * into c from public.institution_fee_payment_claims where id=p_claim and institution_type=p_kind and organization_id=p_org for update;
 if not found then raise exception using errcode='42501',message='claim_unavailable';end if;
 receipt:='CLAIM-'||c.id::text;
 if c.status<>'pending_review' then
  if c.status=p_decision and c.reviewed_by=p_actor and (p_decision='rejected' or
    (p_kind='school' and exists(select 1 from public.school_fee_payments where organization_id=p_org and invoice_id=c.invoice_id and receipt_number=receipt and amount=c.amount)) or
    (p_kind='college' and exists(select 1 from public.college_fee_payments where organization_id=p_org and invoice_id=c.invoice_id and receipt_number=receipt and amount=c.amount))) then
    return pg_catalog.jsonb_build_object('ok',true,'status',c.status,'replayed',true);
  end if;
  raise exception using errcode='55000',message='claim_already_reviewed';end if;
 if p_kind='school' then
  select exists(select 1 from public.school_fee_invoices where id=c.invoice_id and organization_id=p_org and student_id=c.student_id) into matching;
 else
  select exists(select 1 from public.college_fee_invoices where id=c.invoice_id and organization_id=p_org and student_id=c.student_id) into matching;
 end if;
 if not matching then raise exception using errcode='42501',message='claim_invoice_mismatch';end if;
 if p_decision='verified' then
  method_name:=case c.method when 'jazzcash' then 'wallet' when 'easypaisa' then 'wallet' when 'bank_transfer' then 'bank' when 'card' then 'card' else null end;
  if method_name is null then raise exception using errcode='22023',message='claim_method_invalid';end if;
  if p_kind='school' then
   insert into public.school_fee_payments(organization_id,invoice_id,amount,payment_method,provider,receipt_number,received_by,notes)
   values(p_org,c.invoice_id,c.amount,method_name,c.method,receipt,p_actor,'Verified manual fee claim');
  else
   insert into public.college_fee_payments(organization_id,invoice_id,amount,payment_method,provider,receipt_number,received_by,notes)
   values(p_org,c.invoice_id,c.amount,method_name,c.method,receipt,p_actor,'Verified manual fee claim');
  end if;
 end if;
 update public.institution_fee_payment_claims set status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp() where id=c.id;
 return pg_catalog.jsonb_build_object('ok',true,'status',p_decision,'replayed',false);
end $$;
revoke all on function public.institution_native_review_fee_claim(uuid,uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.institution_native_review_fee_claim(uuid,uuid,text,uuid,text) to service_role;
commit;
