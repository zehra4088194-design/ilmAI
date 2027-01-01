// Synthetic disposable fixture only. Never points at production.
import {pathToFileURL} from 'node:url';
if(!process.env.PGLITE_MODULE)throw new Error('PGLITE_MODULE must point to a disposable PGlite package.');
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE).href);
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite(), path='supabase/migrations/';
const school=fs.readFileSync(path+'20260727100000_school_erp_core.sql','utf8'),college=fs.readFileSync(path+'20260812090000_college_erp_core.sql','utf8'),payroll=fs.readFileSync(path+'20260806110000_institution_limits_payroll_resources.sql','utf8'),claims=fs.readFileSync(path+'20260813090000_institution_fee_payment_claims.sql','utf8');
function table(text,name){let start=text.indexOf('create table if not exists public.'+name+' (');assert(start>=0,name);let end=text.indexOf('\n);',start);assert(end>start);return text.slice(start,end+3);}
await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table profiles(id uuid primary key);");
for(const [kind,sql] of [['school',school],['college',college]]){
 await db.exec(`create table ${kind}_organizations(id uuid primary key,currency text,status text);create table ${kind}_memberships(id uuid primary key,organization_id uuid,profile_id uuid,status text,member_role text);create table ${kind}_organization_plan_settings(organization_id uuid primary key,enabled_modules text[],billing_status text);create table ${kind}_academic_years(id uuid primary key);create table ${kind}_fee_structures(id uuid primary key);`);
 for(const t of ['fee_invoices','fee_payments','audit_logs'])await db.exec(table(sql,kind+'_'+t));
 await db.exec('alter table '+kind+'_fee_payments add column payment_group_id uuid');
 let from=sql.indexOf('create or replace function public.'+kind+'_apply_fee_payment()'), to=sql.indexOf('for each row execute function public.'+kind+'_apply_fee_payment();',from);
 assert(from>=0&&to>from);await db.exec(sql.slice(from,to)+('for each row execute function public.'+kind+'_apply_fee_payment();'));
}
for(const t of ['school_staff_compensation','school_payroll_runs','school_payroll_items'])await db.exec(table(payroll,t));
await db.exec(table(claims,'institution_fee_payment_claims'));
await db.exec(fs.readFileSync(path+'20270101120000_native_finance_atomic_review.sql','utf8'));
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const org=id(1), other=id(2), owner=id(10), teacher=id(11),student=id(12),member=id(20),year=id(30);
const sql=async (s,p=[])=>await db.query(s,p);
for(const i of [owner,teacher,student])await sql('insert into profiles values($1)',[i]);
for(const [kind,k] of [['school',100],['college',200]]){
 for(const o of [org,other])await sql('insert into '+kind+'_organizations values($1,$2,$3)',[o,'PKR','active']);
 await sql('insert into '+kind+'_organization_plan_settings values($1,$2,$3)',[org,['fees','payroll'],'active']);
 await sql('insert into '+kind+'_memberships values($1,$2,$3,$4,$5)',[member,org,owner,'active','owner']);
 await sql('insert into '+kind+'_memberships values($1,$2,$3,$4,$5)',[id(21),org,teacher,'active','teacher']);
 await sql('insert into '+kind+'_academic_years values($1)',[year]);
 for(const [n,o] of [[k,org],[k+1,org],[k+2,other],[k+3,org]]){
  await sql('insert into '+kind+'_fee_invoices(id,organization_id,academic_year_id,student_id,voucher_number,issue_date,due_date,subtotal,created_by) values($1,$2,$3,$4,$5,current_date,current_date,100,$6)',[id(n),o,year,student,'V'+n,owner]);
 }
 const pay=async(n,items,actor=owner,method='cash',ref=null)=> (await sql('select public.'+kind+'_native_record_bulk_fee($1,$2,$3,$4::jsonb,$5,$6,$7) as r',[actor,org,id(n),JSON.stringify(items.map(([i,a])=>({invoiceId:id(i),amount:String(a)}))),method,ref,'received'])).rows[0].r;
 const invoice=async n=>(await sql('select paid_amount::text,status from '+kind+'_fee_invoices where id=$1',[id(n)])).rows[0];
 await assert.rejects(pay(k+12,[[k,30],[k+2,20]]),/unavailable/);
 assert.equal((await invoice(k)).paid_amount,'0.00');
 await assert.rejects(pay(k+14,[[k,30]],teacher),/authorized/);
 const rec=await pay(k+10,[[k,30],[k+1,100]]);assert.equal(rec.replayed,false);assert.equal(rec.itemCount,2);
 assert.deepEqual(await invoice(k),{paid_amount:'30.00',status:'partial'});
 assert.deepEqual(await invoice(k+1),{paid_amount:'100.00',status:'paid'});
 assert.equal((await pay(k+10,[[k+1,100],[k,30]])).replayed,true);
 await assert.rejects(pay(k+10,[[k,31],[k+1,100]]),/conflict/);
 await assert.rejects(pay(k+11,[[k,71]]),/review/);
 const direct='insert into '+kind+'_fee_payments(organization_id,invoice_id,amount,payment_method,receipt_number,received_by) values($1,$2,$3,$4,$5,$6)';
 await assert.rejects(sql(direct,[org,id(k),71,'cash','LEGACY-over',owner]),/review/);
 await sql(direct,[org,id(k),10,'cash','LEGACY-valid',owner]);
 assert.equal((await invoice(k)).paid_amount,'40.00');
 await assert.rejects(sql('delete from '+kind+'_fee_payments where organization_id=$1 and receipt_number like $2',[org,'NATIVE-%']),/immutable/);
 // Manual fee claim: a too-large claim leaves status pending on failure.
 const claim=(n,invoiceNo,amount)=>sql('insert into institution_fee_payment_claims(id,institution_type,organization_id,invoice_id,student_id,amount,method,contact_email) values($1,$2,$3,$4,$5,$6,$7,$8)',[id(n),kind,org,id(invoiceNo),student,amount,'bank_transfer','dummy@example.invalid']);
 const review=async(n,actor=owner)=>(await sql('select public.institution_native_review_fee_claim($1,$2,$3,$4,$5) as r',[actor,org,kind,id(n),'verified'])).rows[0].r;
 await claim(k+20,k,61);await assert.rejects(review(k+20),/review/);assert.equal((await sql('select status from institution_fee_payment_claims where id=$1',[id(k+20)])).rows[0].status,'pending_review');
 await claim(k+21,k+3,50);const v=await review(k+21);assert.equal(v.ok,true);assert.equal((await review(k+21)).replayed,true);assert.equal((await invoice(k+3)).paid_amount,'50.00');
 console.log(kind,'fee: auth, cross-tenant rollback, mixed bulk receipt, replay, conflicting replay, overpayment, legacy guard, immutable receipt, atomic claims PASS');
}
await sql('insert into school_staff_compensation(organization_id,membership_id,base_salary,currency,pay_frequency,effective_from) values($1,$2,50000,$3,$4,$5)',[org,member,'PKR','monthly','2026-01-01']);
const payrollDraft=async(n,month,who=owner)=>(await sql('select public.school_native_create_payroll_draft($1,$2,$3,$4,$5) as r',[who,org,id(n),month,'draft only'])).rows[0].r;
await assert.rejects(payrollDraft(500,'2027-01-01',teacher),/authorized/);
let run=await payrollDraft(501,'2027-01-01');assert.equal(run.itemCount,1);
assert.equal((await payrollDraft(501,'2027-01-01')).replayed,true);
await assert.rejects(payrollDraft(502,'2027-01-01'),/exists/);
await assert.rejects(sql('insert into school_payroll_runs(organization_id,payroll_month) values($1,$2)',[org,'2027-01-02']),/first/);
const p=(await sql('select status,gross_amount::text,net_amount::text from school_payroll_runs')).rows[0];assert.deepEqual(p,{status:'draft',gross_amount:'50000.00',net_amount:'50000.00'});
assert.equal((await sql('select payment_status from school_payroll_items')).rows[0].payment_status,'unpaid');
for(const role of ['anon','authenticated'])for(const name of ['school_native_record_bulk_fee','college_native_record_bulk_fee','school_native_create_payroll_draft','institution_native_review_fee_claim']){
 const r=(await sql('select has_function_privilege($1,p.oid,$2) as access from pg_proc p where p.proname=$3',[role,'EXECUTE',name])).rows[0];assert.equal(r.access,false);
}
console.log('payroll draft/replay/duplicate/month validation, no payout, service-only RPC ACL PASS');
await db.exec('grant insert,update,delete on school_staff_compensation,school_payroll_items to authenticated');
await db.exec(fs.readFileSync(path+'20270101121000_native_payroll_management_review.sql','utf8'));
const salary=async(actor,membership,date,amount)=> (await sql('select public.school_native_save_staff_compensation($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as r',[actor,org,membership,amount,'PKR','monthly',date,'','','','new salary'])).rows[0].r;
await assert.rejects(salary(teacher,member,'2027-02-01',55000),/authorized/);
await assert.rejects(salary(owner,id(999),'2027-02-01',55000),/unavailable/);
const sal=await salary(owner,member,'2027-02-01',55000);assert.equal(sal.replayed,false);
assert.equal((await salary(owner,member,'2027-02-01',55000)).replayed,true);
await assert.rejects(salary(owner,member,'2027-02-01',60000),/conflict/);
const periods=(await sql('select effective_from::text,effective_to::text,base_salary::text from school_staff_compensation order by effective_from')).rows;
assert.equal(periods[0].effective_to,'2027-01-31');assert.equal(periods[0].base_salary,'50000.00');assert.equal(periods[1].base_salary,'55000.00');
const item=(await sql('select id from school_payroll_items')).rows[0].id;
const adjust=async(status,confirm,bonus=5000,deduction=1000,actor=owner,ref='REF-001',method='bank')=>(await sql('select public.school_native_update_payroll_item($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as r',[actor,org,item,bonus,deduction,status,method,ref,'test payroll',confirm])).rows[0].r;
await assert.rejects(adjust('paid',false),/invalid_payroll/);
await assert.rejects(adjust('paid',true,5000,1000,teacher),/authorized/);
const adjusted=await adjust('unpaid',false,5000,1000,owner,null,null);assert.equal(Number(adjusted.net),54000);
assert.deepEqual((await sql('select gross_amount::text,deductions_amount::text,net_amount::text from school_payroll_runs')).rows[0],{gross_amount:'55000.00',deductions_amount:'1000.00',net_amount:'54000.00'});
const paidItem=await adjust('paid',true);assert.equal(paidItem.replayed,false);assert.equal((await adjust('paid',true)).replayed,true);
await assert.rejects(adjust('paid',true,6000),/immutable/);
assert.equal((await sql('select payment_status from school_payroll_items')).rows[0].payment_status,'paid');
assert.equal((await sql("select has_table_privilege('authenticated','school_payroll_items','UPDATE') as access")).rows[0].access,false);
console.log('Salary scope, new effective dates, exact replay and conflict; payroll totals, explicit already-paid confirmation, immutable settled item, direct write denial PASS');
await db.close();
