const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const U=(n)=>"'"+uid(n)+"'";
let tests=0;
await db.exec(`
 create role anon;create role authenticated;create role service_role bypassrls;
 grant usage on schema public to anon,authenticated,service_role;
 create table profiles(id uuid primary key,full_name text);
 insert into profiles values ${Array.from({length:12},(_,i)=>'('+U(i+1)+",'Synthetic "+(i+1)+"')").join(',')};
`);
for(const kind of ['school','college']){
 const level=kind==='school'?'classes':'semesters',fk=kind==='school'?'class_id':'semester_id',adviser=kind==='school'?'homeroom_teacher_id':'advisor_id',offering=kind==='school'?'subject_offerings':'course_offerings',number=kind==='school'?'admission_number':'registration_number';
 await db.exec(`
 create table ${kind}_organizations(id uuid primary key,name text,status text);
 create table ${kind}_memberships(id uuid primary key default gen_random_uuid(),organization_id uuid,profile_id uuid,member_role text,status text);
 create table ${kind}_academic_years(id uuid primary key,organization_id uuid,name text,status text);
 create table ${kind}_${level}(id uuid primary key,organization_id uuid,academic_year_id uuid,name text,is_active bool);
 create table ${kind}_sections(id uuid primary key,organization_id uuid,${fk} uuid,name text,is_active bool,${adviser} uuid);
 create table ${kind}_${offering}(id uuid primary key default gen_random_uuid(),organization_id uuid,section_id uuid,teacher_id uuid);
 create table ${kind}_enrollments(id uuid primary key,organization_id uuid,academic_year_id uuid,section_id uuid,student_id uuid,${number} text,roll_number text,enrolled_on date,status text);
 insert into ${kind}_organizations values (${U(100)},'Institution A','active'),(${U(101)},'Institution B','active');
 insert into ${kind}_academic_years values (${U(200)},${U(100)},'2027','active'),(${U(201)},${U(101)},'2027','active');
 insert into ${kind}_${level} values(${U(300)},${U(100)},${U(200)},'Level A',true),(${U(301)},${U(101)},${U(201)},'Level B',true);
 insert into ${kind}_sections values(${U(400)},${U(100)},${U(300)},'Section A',true,${U(3)}),(${U(401)},${U(100)},${U(300)},'Other section',true,${U(4)}),(${U(402)},${U(101)},${U(301)},'Section B',true,${U(6)});
 insert into ${kind}_${offering}(organization_id,section_id,teacher_id) values(${U(100)},${U(400)},${U(5)});
 insert into ${kind}_memberships(organization_id,profile_id,member_role,status) values
  (${U(100)},${U(1)},'owner','active'),(${U(100)},${U(2)},'admin','active'),(${U(100)},${U(3)},'teacher','active'),
  (${U(100)},${U(4)},'teacher','active'),(${U(100)},${U(5)},'teacher','active'),(${U(101)},${U(6)},'teacher','active'),
  (${U(100)},${U(7)},'student','active'),(${U(100)},${U(8)},'student','active'),(${U(101)},${U(9)},'student','active'),
  (${U(100)},${U(10)},'staff','active'),(${U(100)},${U(11)},'parent','active'),(${U(101)},${U(12)},'owner','active');
 insert into ${kind}_enrollments values(${U(500)},${U(100)},${U(200)},${U(400)},${U(7)},'A-1','7','2026-12-01','active'),
  (${U(501)},${U(100)},${U(200)},${U(401)},${U(8)},'A-2','8','2026-12-01','active'),
  (${U(502)},${U(101)},${U(201)},${U(402)},${U(9)},'B-1','9','2026-12-01','active');
 grant select on ${kind}_organizations,${kind}_memberships,${kind}_academic_years,${kind}_${level},${kind}_sections,${kind}_${offering},${kind}_enrollments to service_role;
 -- FOR SHARE row locks require UPDATE privilege, as the actual service role has on these tables.
 grant update on ${kind}_organizations,${kind}_memberships,${kind}_academic_years,${kind}_sections,${kind}_${level},${kind}_enrollments to service_role;
 `);
}
await db.exec(`create table public.school_student_records(organization_id uuid,student_id uuid,date_of_birth date,gender text,blood_group text,city text,previous_school text,b_form_number text,guardian_phone text);
 insert into school_student_records values(${U(100)},${U(7)},'2010-03-01','boy','O+','Test city','Test previous','SECRET_ID','SECRET_PHONE');
 grant select on profiles,school_student_records to service_role;
`);
await db.exec(fs.readFileSync(process.argv[2]||'database/review/institution-student-card-locators.sql','utf8'));
async function get(sql){return (await db.query(sql)).rows[0].value;}
function eq(x,y){assert.deepEqual(x,y);tests++;}
for(const kind of ['school','college']){
 await db.exec('set role service_role');
 const issue=(actor,ids,action='issue',org=100)=>get(`select ${kind}_card_issue(${U(actor)},${U(org)},array[${ids.map(U).join(',')}]::uuid[],'${action}') value`);
 const resolve=(actor,token)=>get(`select ${kind}_card_resolve(${U(actor)},'${token}') value`);
 eq(await issue(3,[500]),null);eq(await issue(1,[502]),null);eq(await issue(1,[500,502]),null);eq(await issue(12,[500]),null);eq(await issue(1,[500,500]),null);
 const c=(await issue(1,[500]))[0];
 assert.equal(c.active,true);tests++;assert.match(c.token,/^[0-9a-f-]{36}$/);tests++;
 eq((await issue(2,[500]))[0].token,c.token);
 for(const actor of [1,2,3,5,7]){
  const p=await resolve(actor,c.token);eq(p.fullName,'Synthetic 7');eq(p.studentId,uid(7));
  assert(!JSON.stringify(p).includes('SECRET_'));tests++;
  if(kind==='school') eq(!!p.record,[1,2,7].includes(actor));
 }
 for(const actor of [4,6,8,9,10,11,12])eq(await resolve(actor,c.token),null);
 eq(await resolve(1,uid(9999)),null);
 const both=await issue(1,[500,501]);eq(both.length,2);
 eq((await issue(1,[500],'revoke'))[0].token,null);
 eq(await resolve(1,c.token),null);eq((await issue(1,[500]))[0].active,false);
 const newCard=(await issue(2,[500],'rotate'))[0];assert.notEqual(newCard.token,c.token);tests++;
 eq(await resolve(1,c.token),null);eq((await resolve(1,newCard.token)).fullName,'Synthetic 7');
 await db.exec('reset role');
 await db.exec(`update ${kind}_memberships set status='suspended' where profile_id=${U(3)};
 insert into ${kind}_enrollments values(${U(503)},${U(100)},${U(200)},${U(400)},${U(7)},'new A-1','7','2027-01-01','active');
 update ${kind}_enrollments set status='promoted' where id=${U(500)};`);
 await db.exec('set role service_role');
 // Old locator must not silently rebind to another active enrollment of the same student.
 eq(await resolve(1,newCard.token),null);eq(await issue(1,[500]),null);
 const replacement=(await issue(1,[503]))[0];eq((await resolve(1,replacement.token)).fullName,'Synthetic 7');
 eq(await resolve(3,replacement.token),null);eq((await resolve(5,replacement.token)).fullName,'Synthetic 7');
 // An administrative edit must never re-bind a printed locator to another child.
 await db.exec('reset role');
 await db.exec(`update ${kind}_enrollments set student_id=${U(8)} where id=${U(503)}`);
 await db.exec('set role service_role');
 eq(await resolve(1,replacement.token),null);
 eq((await issue(1,[503]))[0].active,false);
 const rebound=(await issue(1,[503],'rotate'))[0];eq((await resolve(1,rebound.token)).fullName,'Synthetic 8');
 eq(await resolve(7,rebound.token),null);eq((await resolve(8,rebound.token)).fullName,'Synthetic 8');

 await db.exec('reset role');
 await db.exec(`update ${kind}_organizations set status='suspended' where id=${U(100)};`);
 await db.exec('set role service_role');eq(await resolve(1,replacement.token),null);
 await db.exec('reset role');
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  await assert.rejects(()=>db.query(`select * from ${kind}_student_card_locators`),/permission denied/);tests++;
  await assert.rejects(()=>db.query(`select ${kind}_card_resolve(${U(1)},'${replacement.token}')`),/permission denied/);tests++;
  await assert.rejects(()=>db.query(`select ${kind}_card_issue(${U(1)},${U(100)},array[${U(503)}]::uuid[],'issue')`),/permission denied/);tests++;
  await db.exec('reset role');
 }
}
console.log('Student-card SQL: '+tests+' assertions passed for school and college');
await db.close();
