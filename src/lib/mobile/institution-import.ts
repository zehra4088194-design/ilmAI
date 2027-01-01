import 'server-only';
import {z} from 'zod';
import {createHash} from 'node:crypto';
import {createAdminClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {managementContext} from './institution-management';
import {importBodyHash,makeImportProof,verifyImportProof} from './institution-import-proof';
import {toCsv} from '@/lib/school-erp/csv';
import {importSchoolStudents,importSchoolStaff} from '@/lib/school-erp/import-actions';
import {importCollegeStudents,importCollegeStaff} from '@/lib/college-erp/import-actions';
import {INITIAL_SCHOOL_IMPORT_STATE} from '@/lib/school-erp/import-types';
import {INITIAL_COLLEGE_IMPORT_STATE} from '@/lib/college-erp/import-types';
const id=z.string().uuid();
const request=z.object({kind:z.enum(['school','college']),org:id,mode:z.enum(['students','staff']),csv:z.string().min(1).max(128000),year:id.optional(),section:id.optional(),action:z.enum(['preview','commit']),proof:z.string().max(150).optional(),confirmed:z.boolean().optional()}).strict();
type Input=z.infer<typeof request>;
type Row=Record<string,string>;
const studentHeaders=['full_name','name','student_name','admission_number','registration_number','admission_no','roll_number','email','phone','section','guardian_name','father_name','guardian_email','guardian_phone','guardian_relationship'];
const staffHeaders=['full_name','name','email','role','member_role','designation','employee_code','phone'];
const text=(s:string|undefined,n=120)=>s?.trim().slice(0,n)||'';
const normalize=(s:string)=>s.trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const canonical=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)+'-'+createHash('sha256').update(s).digest('hex').slice(0,10);
export function strictCsv(raw:string,mode:Input['mode']){
 const records:string[][]=[];let fields:string[]=[],value='',quoted=false,closed=false;
 const clean=raw.replace(/^\ufeff/,'').replace(/\r\n/g,'\n');
 const flush=()=>{fields.push(value.trim());records.push(fields);fields=[];value='';closed=false;};
 for(let i=0;i<clean.length;i++){const c=clean[i];
  if(quoted){if(c==='"'){if(clean[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;continue;}
  if(c===','||c==='\n'){if(c==='\n')flush();else{fields.push(value.trim());value='';closed=false;}continue;}
  if(closed){if(c===' '||c==='\t')continue;throw Error('Malformed CSV quote.');}
  if(c==='"'){if(value.trim())throw Error('Malformed CSV quote.');value='';quoted=true;continue;}
  value+=c;
 }
 if(quoted)throw Error('Unclosed CSV quotation.');
 if(fields.length||value.trim())flush();
 const nonempty=records.filter(r=>r.some(Boolean));if(nonempty.length<2||nonempty.length>101)throw Error('Import one to 100 records per batch.');
 const headers=nonempty[0]!.map(normalize),allowed=mode==='students'?studentHeaders:staffHeaders;
 if(headers.some(h=>!allowed.includes(h))||new Set(headers).size!==headers.length)throw Error('CSV contains unknown, blank or duplicate headers.');
 const rows=nonempty.slice(1).map((r,i)=>{if(r.length!==headers.length)throw Error('Row '+(i+2)+' has the wrong number of fields.');return Object.fromEntries(headers.map((h,j)=>[h,r[j]||'']));});
 return rows;
}
const emailOk=(s:string)=>!s||z.string().email().max(200).safeParse(s).success;
export function validateImportRows(rows:Row[],mode:Input['mode'],ownerRole:string){
 const studentEmails=new Set(rows.map(r=>(r.email||'').toLowerCase()).filter(Boolean));
 const seenIds=new Set<string>(),seenEmails=new Set<string>(),generated=new Set<string>();const errors:{row:number;error:string}[]=[];
 rows.forEach((r,i)=>{
  const line=i+2,name=r.full_name||r.name||r.student_name||'',number=mode==='students'?r.admission_number||r.registration_number||r.admission_no||r.roll_number:r.employee_code||r.email;
  const email=(r.email||'').toLowerCase(),guardian=(r.guardian_email||'').toLowerCase(),role=(r.role||r.member_role||'teacher').toLowerCase();
  const problem=(msg:string)=>errors.push({row:line,error:msg});
  if(!name||name.length>120)problem('A valid full name is required.');
  if(!number||number.length>120)problem('Stable admission, registration or employee identifier is required.');
  if(number&&seenIds.has(number.toLowerCase()))problem('Duplicate identifier.');if(number)seenIds.add(number.toLowerCase());
  if(!emailOk(email)||!emailOk(guardian)||guardian&&studentEmails.has(guardian))problem('Invalid or identical student/guardian email.');
  if(email&&seenEmails.has(email))problem('Duplicate account email.');if(email)seenEmails.add(email);
  if(mode==='staff'&&(!['teacher','staff','accountant','admissions','admin'].includes(role)||role==='admin'&&ownerRole!=='owner'))problem('Role is not permitted.');
  if(mode==='staff'&&!email&&!r.employee_code)problem('Employee code is required for a generated login.');
  if(!email&&number){const key=canonical(number);if(generated.has(key))problem('Generated login identifier collision.');generated.add(key);}
  if(Object.values(r).some(v=>v.length>1000))problem('A field is too long.');
 });
 return errors;
}
async function preview(p:Input,a:NonNullable<Awaited<ReturnType<typeof managementContext>>>){
 const rows=strictCsv(p.csv,p.mode);const errors=validateImportRows(rows,p.mode,a.c.membership.member_role);const db=a.auth as any;
 const canonicalRows:Row[]=[];
 let year='',defaultSection='',sections:any[]=[];
 const numberField=p.kind==='school'?'admission_number':'registration_number';
 if(p.mode==='students'){
  if(!p.year||!p.section)throw Error('Choose the academic year and default class/section.');
  const relation=p.kind==='school'?'school_classes(name,academic_year_id)':'college_semesters(name,academic_year_id)';
  const [yr,sec]=await Promise.all([db.from(p.kind+'_academic_years').select('id').eq('organization_id',p.org).eq('id',p.year).maybeSingle(),db.from(p.kind+'_sections').select('id,name,'+relation).eq('organization_id',p.org).eq('is_active',true).limit(1000)]);
  if(yr.error||!yr.data||sec.error)throw Error('Verified academy setup unavailable.');
  const parentKey=p.kind==='school'?'school_classes':'college_semesters';
  sections=(sec.data||[]).filter((s:any)=>(Array.isArray(s[parentKey])?s[parentKey][0]:s[parentKey])?.academic_year_id===p.year);
  if(!sections.some(s=>s.id===p.section))throw Error('Default section must belong to this academic year.');
  year=p.year;defaultSection=p.section;
  const sectionLabel=(s:any)=>{const par=Array.isArray(s[parentKey])?s[parentKey][0]:s[parentKey];return [par?.name,s.name].filter(Boolean).join(' ');};
  const numbers=rows.map(r=>r.admission_number||r.registration_number||r.admission_no||r.roll_number||'').filter(Boolean);
  const existing=await db.from(p.kind+'_enrollments').select('id,student_id,academic_year_id,'+numberField+',profiles!'+p.kind+'_enrollments_student_id_fkey(email)').eq('organization_id',p.org).in(numberField,numbers);
  if(existing.error)throw Error('Could not verify existing enrollment numbers.');
  const map=new Map((existing.data||[]).map((v:any)=>[String(v[numberField]).toLowerCase(),v]));
  const [plan,seats]=await Promise.all([db.from(p.kind+'_organization_plan_settings').select('max_students').eq('organization_id',p.org).maybeSingle(),db.from(p.kind+'_enrollments').select('id',{count:'exact',head:true}).eq('organization_id',p.org).eq('status','active')]);
  if(plan.error||!plan.data||seats.error||seats.count===null)throw Error('Cannot verify institution student capacity.');
  const additions=numbers.filter(n=>!map.has(n.toLowerCase())).length;
  if(seats.count+additions>Number(plan.data.max_students))errors.push({row:0,error:'The reviewed batch exceeds the configured student capacity.'});
  rows.forEach((r,i)=>{
   const number=r.admission_number||r.registration_number||r.admission_no||r.roll_number||'',name=r.full_name||r.name||r.student_name||'';
   const matches=r.section?sections.filter(s=>[String(s.name).toLowerCase(),sectionLabel(s).toLowerCase()].includes(r.section.toLowerCase())):sections.filter(s=>s.id===defaultSection);
   if(matches.length!==1)errors.push({row:i+2,error:'Section label is missing or ambiguous in this year.'});
   const old:any=map.get(number.toLowerCase());
   const oldEmail=Array.isArray(old?.profiles)?old.profiles[0]?.email:old?.profiles?.email;
   if(old&&(old.academic_year_id!==year||r.email&&String(oldEmail||'').toLowerCase()!==r.email.toLowerCase()))errors.push({row:i+2,error:'Existing identifier has a different student or academic year. Review individually.'});
   if(old&&(r.guardian_name||r.father_name)&&!r.guardian_email)errors.push({row:i+2,error:'Existing student guardian update needs the guardian email.'});
   // Existing import action supports exact default section, or unique parent+section label.
   const selected=matches[0],label=selected&&selected.id!==defaultSection?sectionLabel(selected):'';
   if(label&&sections.filter(s=>sectionLabel(s).toLowerCase()===label.toLowerCase()).length!==1)errors.push({row:i+2,error:'Duplicate class/section names require separate batches.'});
   canonicalRows.push({full_name:name,[numberField]:number,roll_number:r.roll_number||'',email:(r.email||'').toLowerCase(),phone:r.phone||'',section:label,guardian_name:r.guardian_name||r.father_name||'',guardian_email:(r.guardian_email||'').toLowerCase(),guardian_phone:r.guardian_phone||'',guardian_relationship:r.guardian_relationship||''});
  });
 }else{
  const codes=rows.map(r=>r.employee_code).filter(Boolean);
  const existing=codes.length?await db.from(p.kind+'_memberships').select('employee_code,member_role,profiles(email)').eq('organization_id',p.org).in('employee_code',codes):{data:[],error:null};
  if(existing.error)throw Error('Could not verify existing staff codes.');
  rows.forEach((r,i)=>{
   const role=(r.role||r.member_role||'teacher').toLowerCase(),matches=(existing.data||[]).filter((m:any)=>String(m.employee_code||'').toLowerCase()===(r.employee_code||'').toLowerCase());
   const old=matches[0],oldEmail=Array.isArray(old?.profiles)?old.profiles[0]?.email:old?.profiles?.email;
   if(matches.length>1||old&&(old.member_role!==role||r.email&&r.email.toLowerCase()!==String(oldEmail||'').toLowerCase()))errors.push({row:i+2,error:'Existing staff code has a different account or role. Review individually.'});
   canonicalRows.push({full_name:r.full_name||r.name||'',email:(r.email||oldEmail||'').toLowerCase(),role,designation:r.designation||'',employee_code:r.employee_code||'',phone:r.phone||''});
  });
 }
 const headers=Object.keys(canonicalRows[0]||{});
 const csv=toCsv(headers,canonicalRows.map(r=>headers.map(h=>r[h]||'')));
 // Read only explicitly provided external emails. Preview the exact list for
 // human approval; no auth.user creation or email operation in this path.
 const provided=[...new Set(canonicalRows.flatMap(r=>[r.email,r.guardian_email]).filter(Boolean))].sort();
 const known=new Set<string>();
 if(provided.length&&!errors.length){
  const admin=(await createAdminClient()) as any;
  for(let i=0;i<provided.length;i+=40){
   const found=await admin.from('profiles').select('email').in('email',provided.slice(i,i+40));
   if(found.error)throw Error('Could not verify provided email accounts.');
   for(const r of found.data||[])if(r.email)known.add(String(r.email).toLowerCase());
  }
 }
 const invites=errors.length?[]:provided.filter(e=>!known.has(e));
 const hash=importBodyHash(p.kind,p.org,p.mode,csv,year,defaultSection,invites);
 return {errors,rows:canonicalRows,csv,year,defaultSection,hash,invites};
}
export async function mobileInstitutionImport(req:Request){
 try{
  const size=Number(req.headers.get('content-length')||0);if(size>150000)return mobileJson({error:'Request is too large.'},413);
  const p=request.safeParse(await req.json().catch(()=>null));if(!p.success)return mobileJson({error:'Invalid import file.'},400);
  const v=p.data,a=await managementContext(v.kind,v.org,'import');if(!a)return mobileJson({error:'Current institution administrator access required.'},403);
  const verified=await preview(v,a);
  if(v.action==='preview'){
   return mobileJson({valid:verified.errors.length===0,count:verified.rows.length,errors:verified.errors.slice(0,100),preview:verified.rows.slice(0,10).map(r=>({name:text(r.full_name),identifier:text(r.admission_number||r.registration_number||r.employee_code),role:r.role||'student',emailType:r.email?'provided / existing email':'institution login'})),inviteRecipients:verified.invites,proof:verified.errors.length?null:makeImportProof(a.user.id,verified.hash)});
  }
  if(v.confirmed!==true||verified.errors.length||!verifyImportProof(v.proof||'',a.user.id,verified.hash))return mobileJson({error:'The file or institution changed. Review again.',errors:verified.errors.slice(0,100)},409);
  const f=new FormData();f.set('csv',verified.csv);f.set('academic_year_id',verified.year);f.set('section_id',verified.defaultSection);f.set('nativeImportProof',v.proof!);f.set('nativeInviteRecipients',JSON.stringify(verified.invites));
  // Existing importer retains individual row failure handling; always reconcile
  // outcome before retrying since auth invitations are not a DB transaction.
  const r=v.kind==='school'?(v.mode==='students'?await importSchoolStudents(INITIAL_SCHOOL_IMPORT_STATE,f,v.org):await importSchoolStaff(INITIAL_SCHOOL_IMPORT_STATE,f,v.org)):(v.mode==='students'?await importCollegeStudents(INITIAL_COLLEGE_IMPORT_STATE,f,v.org):await importCollegeStaff(INITIAL_COLLEGE_IMPORT_STATE,f,v.org));
  if(!await managementContext(v.kind,v.org,'import'))return mobileJson({error:'Institution access changed. Review import status with an authorized owner.'},403);
  return mobileJson({success:r.success,created:r.created,updated:r.updated,failed:r.failed,message:text(r.message,500),errors:r.errors.map(e=>({row:e.row,error:text(e.error,180)})),credentials:r.credentials});
 }catch(e){return mobileJson({error:e instanceof Error?text(e.message,200):'Import unavailable.'},400);}
}
