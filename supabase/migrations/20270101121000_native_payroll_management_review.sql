-- REVIEW ONLY; prerequisite native_finance_atomic_review. No money movement.
begin;
create function public.school_native_save_staff_compensation(p_actor uuid,p_org uuid,p_member uuid,p_salary numeric,p_currency text,p_frequency text,p_effective date,p_bank_title text,p_bank_number text,p_wallet text,p_notes text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.school_staff_compensation; existing public.school_staff_compensation; result uuid; currency_value text;
begin
 if not coalesce((public.institution_native_finance_capabilities(p_actor,p_org,'school')->>'payrollDraft')::boolean,false) then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 select currency into currency_value from public.school_organizations where id=p_org and status in('active','trial') for share;
 if p_salary is null or p_salary<0 or p_salary>9999999999.99 or round(p_salary,2)<>p_salary or p_currency is distinct from currency_value
   or p_frequency not in('monthly','weekly','daily','contract') or p_effective is null or p_effective not between date '2000-01-01' and date '2100-12-31'
   or char_length(coalesce(p_bank_title,''))>200 or char_length(coalesce(p_bank_number,''))>120 or char_length(coalesce(p_wallet,''))>120 or char_length(coalesce(p_notes,''))>1000 then raise exception using errcode='22023',message='invalid_compensation';end if;
 perform pg_advisory_xact_lock(hashtextextended('school-native-payroll:'||p_org::text,0));
 perform id from public.school_memberships where organization_id=p_org and profile_id=p_actor and status='active' and member_role in('owner','admin','accountant') order by id limit 1 for share;
 if not found then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 perform organization_id from public.school_organization_plan_settings where organization_id=p_org and billing_status in('active','trial') and 'payroll'=any(enabled_modules) for share;
 if not found then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 if not exists(select 1 from public.school_memberships where id=p_member and organization_id=p_org and status='active' and member_role in('owner','admin','accountant','coordinator','admissions','teacher','staff')) then raise exception using errcode='42501',message='payroll_member_unavailable';end if;
 select * into existing from public.school_staff_compensation where organization_id=p_org and membership_id=p_member and effective_from=p_effective for update;
 if found then
  if existing.base_salary=p_salary and existing.currency=p_currency and existing.pay_frequency=p_frequency and existing.bank_account_title is not distinct from nullif(btrim(p_bank_title),'') and existing.bank_account_number is not distinct from nullif(btrim(p_bank_number),'') and existing.wallet_number is not distinct from nullif(btrim(p_wallet),'') and existing.notes is not distinct from nullif(btrim(p_notes),'') then return jsonb_build_object('id',existing.id,'replayed',true);end if;
  raise exception using errcode='23505',message='compensation_date_conflict';
 end if;
 -- No silent rewriting of future/overlapping historical compensation.
 if exists(select 1 from public.school_staff_compensation where organization_id=p_org and membership_id=p_member and is_active and effective_from>p_effective) then raise exception using errcode='55000',message='future_salary_requires_review';end if;
 if (select count(*) from public.school_staff_compensation where organization_id=p_org and membership_id=p_member and is_active and effective_from<p_effective and (effective_to is null or effective_to>=p_effective))>1 then raise exception using errcode='55000',message='overlapping_salary_requires_review';end if;
 -- Close at most one prior effective period; keep its salary and payment history.
 update public.school_staff_compensation set effective_to=p_effective-1,updated_at=clock_timestamp()
 where organization_id=p_org and membership_id=p_member and is_active and effective_from<p_effective and (effective_to is null or effective_to>=p_effective);
 insert into public.school_staff_compensation(organization_id,membership_id,base_salary,currency,pay_frequency,effective_from,bank_account_title,bank_account_number,wallet_number,notes,created_by)
 values(p_org,p_member,p_salary,p_currency,p_frequency,p_effective,nullif(btrim(p_bank_title),''),nullif(btrim(p_bank_number),''),nullif(btrim(p_wallet),''),nullif(btrim(p_notes),''),p_actor) returning id into result;
 insert into public.school_audit_logs(organization_id,actor_user_id,action,entity_type,entity_id,metadata) values(p_org,p_actor,'create','staff_compensation',result::text,jsonb_build_object('membershipId',p_member,'effectiveFrom',p_effective,'baseSalary',p_salary,'source','atomic_compensation'));
 return jsonb_build_object('id',result,'replayed',false);
end $$;
revoke all on function public.school_native_save_staff_compensation(uuid,uuid,uuid,numeric,text,text,date,text,text,text,text) from public,anon,authenticated;
grant execute on function public.school_native_save_staff_compensation(uuid,uuid,uuid,numeric,text,text,date,text,text,text,text) to service_role;

create function public.school_native_update_payroll_item(p_actor uuid,p_org uuid,p_item uuid,p_bonus numeric,p_deduction numeric,p_status text,p_method text,p_reference text,p_notes text,p_received_confirmed boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.school_payroll_items;r public.school_payroll_runs;net numeric;method_name text:=nullif(btrim(p_method),'');ref text:=nullif(btrim(p_reference),'');note text:=nullif(btrim(p_notes),'');
begin
 if not coalesce((public.institution_native_finance_capabilities(p_actor,p_org,'school')->>'payrollDraft')::boolean,false) then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 if p_bonus is null or p_deduction is null or p_bonus<0 or p_deduction<0 or p_bonus>9999999999.99 or p_deduction>9999999999.99 or round(p_bonus,2)<>p_bonus or round(p_deduction,2)<>p_deduction
   or p_status not in('unpaid','held','cancelled','paid') or char_length(coalesce(note,''))>1000 or char_length(coalesce(ref,''))>120
   or (p_status='paid' and (p_received_confirmed is distinct from true or method_name is null or method_name not in('cash','bank','wallet','card','online') or (method_name<>'cash' and ref is null)))
   or (p_status<>'paid' and (method_name is not null or ref is not null or p_received_confirmed)) then raise exception using errcode='22023',message='invalid_payroll_item_update';end if;
 perform pg_advisory_xact_lock(hashtextextended('school-native-payroll:'||p_org::text,0));
 perform id from public.school_memberships where organization_id=p_org and profile_id=p_actor and status='active' and member_role in('owner','admin','accountant') order by id limit 1 for share;
 if not found then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 perform organization_id from public.school_organization_plan_settings where organization_id=p_org and billing_status in('active','trial') and 'payroll'=any(enabled_modules) for share;
 if not found then raise exception using errcode='42501',message='payroll_not_authorized';end if;
 select * into i from public.school_payroll_items where id=p_item and organization_id=p_org for update;
 if not found then raise exception using errcode='42501',message='payroll_item_unavailable';end if;
 select * into r from public.school_payroll_runs where id=i.payroll_run_id and organization_id=p_org for update;
 if not found then raise exception using errcode='42501',message='payroll_run_unavailable';end if;
 if i.payment_status=p_status and i.bonus_amount=p_bonus and i.deduction_amount=p_deduction and i.payment_method is not distinct from method_name and i.payment_reference is not distinct from ref and i.notes is not distinct from note then return jsonb_build_object('id',i.id,'net',i.net_amount,'replayed',true);end if;
 if i.payment_status='paid' or r.status in('paid','cancelled') then raise exception using errcode='55000',message='settled_payroll_immutable';end if;
 if p_deduction>i.base_salary+p_bonus then raise exception using errcode='22023',message='deduction_exceeds_payroll';end if;
 net:=i.base_salary+p_bonus-p_deduction;
 if net>9999999999.99 then raise exception using errcode='22023',message='payroll_item_amount_too_large';end if;
 update public.school_payroll_items set bonus_amount=p_bonus,deduction_amount=p_deduction,net_amount=net,payment_status=p_status,payment_method=method_name,payment_reference=ref,notes=note,
 paid_at=case when p_status='paid' then clock_timestamp() else null end,updated_at=clock_timestamp() where id=i.id;
 update public.school_payroll_runs set gross_amount=(select coalesce(sum(base_salary+bonus_amount),0) from public.school_payroll_items where payroll_run_id=r.id and payment_status<>'cancelled'),
 deductions_amount=(select coalesce(sum(deduction_amount),0) from public.school_payroll_items where payroll_run_id=r.id and payment_status<>'cancelled'),
 net_amount=(select coalesce(sum(net_amount),0) from public.school_payroll_items where payroll_run_id=r.id and payment_status<>'cancelled'),
 updated_at=clock_timestamp() where id=r.id;
 insert into public.school_audit_logs(organization_id,actor_user_id,action,entity_type,entity_id,metadata) values(p_org,p_actor,'update','payroll_item',i.id::text,jsonb_build_object('status',p_status,'netAmount',net,'source','atomic_payroll_adjustment','alreadyPaidRecorded',p_status='paid'));
 return jsonb_build_object('id',i.id,'net',net,'replayed',false);
end $$;
revoke all on function public.school_native_update_payroll_item(uuid,uuid,uuid,numeric,numeric,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.school_native_update_payroll_item(uuid,uuid,uuid,numeric,numeric,text,text,text,text,boolean) to service_role;
create function public.school_native_payroll_management_ready(p_actor uuid,p_org uuid) returns boolean language sql security invoker set search_path='' as $$
 select coalesce((public.institution_native_finance_capabilities(p_actor,p_org,'school')->>'payrollDraft')::boolean,false)
$$;
revoke all on function public.school_native_payroll_management_ready(uuid,uuid) from public,anon,authenticated;
grant execute on function public.school_native_payroll_management_ready(uuid,uuid) to service_role;
-- Block legacy direct writes on these finance tables after paired web/native adapters
-- are deployed. Restrictive write policies may be present on live schema; table ACL
-- hardens both paths while leaving existing reads unchanged.
revoke insert,update,delete on public.school_staff_compensation,public.school_payroll_items from anon,authenticated;
commit;
