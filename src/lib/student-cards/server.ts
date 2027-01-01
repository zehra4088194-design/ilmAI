import 'server-only';
import {z} from 'zod';
import {createAdminClient,createClient} from '@/lib/supabase/server';
import {getSchoolContext,hasSchoolModule,hasSchoolPermission} from '@/lib/school-erp/access';
import {getCollegeContext,hasCollegeModule,hasCollegePermission} from '@/lib/college-erp/access';
import {getSchoolIdCardRoster} from '@/lib/school-erp/queries';
import {getCollegeIdCardRoster} from '@/lib/college-erp/queries';
import {checkDailyLimit} from '@/lib/rate-limit';
import {studentCardUrl,validCardToken,type CardKind} from './policy';

const kind=z.enum(['school','college']);
const uuid=z.string().uuid();
const scope=z.object({kind,org:uuid}).strict();
const mutation=scope.extend({action:z.enum(['issue','rotate','revoke']),enrollmentIds:z.array(uuid).min(1).max(50)}).strict()
  .refine(p=>new Set(p.enrollmentIds).size===p.enrollmentIds.length&&(p.action==='issue'||p.enrollmentIds.length===1));
const failure=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
const success=(body:unknown)=>Response.json(body,{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
export async function cardOwnerScope(k:CardKind,org:string){
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user||user.is_anonymous)return null;
 if(k==='school'){
   const context=await getSchoolContext(auth,user.id,org);
   if(!context||context.organization.id!==org||!['owner','admin'].includes(context.membership.member_role)
      ||!hasSchoolModule(context,'people')||!hasSchoolPermission(context,'people.manage'))return null;
   return {auth,user,context,kind:k as 'school'};
 }
 const context=await getCollegeContext(auth,user.id,org);
 if(!context||context.organization.id!==org||!['owner','admin'].includes(context.membership.member_role)
    ||!hasCollegeModule(context,'people')||!hasCollegePermission(context,'people.manage'))return null;
 return {auth,user,context,kind:k as 'college'};
}

export async function issueStudentCards(req:Request){
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return failure('JSON required.',415);
 const p=mutation.safeParse(await req.json().catch(()=>null));
 if(!p.success)return failure('Invalid student card request.',400);
 const {kind:k,org,action,enrollmentIds}=p.data;
 const access=await cardOwnerScope(k,org);
 if(!access)return failure('Authorized institution owner/admin required.',403);
 if(!(await checkDailyLimit(access.user.id,'erp_mutation:student-cards',150)).success)return failure('Daily card preparation limit reached.',429);
 const db=(await createAdminClient()) as any;
 // The RPC locks and rechecks current administrator membership and exact active enrollments.
 const {data,error}=await db.rpc(k+'_card_issue',{p_actor:access.user.id,p_org:org,p_enrollments:enrollmentIds,p_action:action});
 if(error)return failure('Card preparation unavailable.',503);
 if(!Array.isArray(data)||data.length!==enrollmentIds.length||data.some((c:any)=>!enrollmentIds.includes(c.enrollmentId)))return failure('Select currently enrolled students in your institution; issue a card before rotating.',404);
 if(!await cardOwnerScope(k,org))return failure('Institution access changed.',403);
 return success({cards:data.map((c:any)=>({enrollmentId:c.enrollmentId,active:c.active===true,qrUrl:c.active&&validCardToken(c.token)?studentCardUrl(k,c.token):null}))});
}

export async function cardRoster(req:Request){
 const url=new URL(req.url);
 const p=scope.extend({offset:z.coerce.number().int().min(0).max(100000)}).safeParse(Object.fromEntries(url.searchParams));
 if(!p.success||url.searchParams.size!==3)return failure('Invalid roster request.',400);
 const {kind:k,org,offset}=p.data;
 const access=await cardOwnerScope(k,org);if(!access)return failure('Institution administration required.',403);
 try{
   const {sections,students}=access.kind==='school'
     ?await getSchoolIdCardRoster(access.auth,access.context,{offset,limit:51})
     :await getCollegeIdCardRoster(access.auth,access.context,{offset,limit:51});
   if(!await cardOwnerScope(k,org))return failure('Institution access changed.',403);
   // Only fields needed to display/issue cards. No guardian contact or raw sensitive record.
   return success({students:students.slice(0,50).map(({enrollmentId,fullName,idNumber,classLabel})=>({enrollmentId,fullName,idNumber,classLabel})),
     sections,organizationName:access.context.organization.name,hasMore:students.length>50});
 }catch{return failure('Student roster unavailable.',503);}
}

type CardProfile={fullName:string;organizationName:string;institutionType:CardKind;idNumber:string;rollNumber:string|null;classLabel:string;academicYear:string;enrolledOn:string;status:string;phone?:string;record?:Record<string,string>|null};
export async function resolveStudentCard(k:unknown,token:unknown):Promise<{status:401|404|503}|{status:200,profile:CardProfile}>{
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user||user.is_anonymous)return {status:401};
 const parsed=kind.safeParse(k);
 if(!parsed.success||!validCardToken(token))return {status:404};
 const db=(await createAdminClient()) as any;
 const rpc=()=>db.rpc(parsed.data+'_card_resolve',{p_actor:user.id,p_token:token});
 const first=await rpc();
 if(first.error)return {status:503};
 if(!first.data?.studentId||!first.data?.organizationId)return {status:404};
 // Use the existing authenticated privacy oracle (never the service role) for phones.
 const phone=await (auth as any).rpc('get_institution_personal_phones',{
  p_context:parsed.data,p_organization_id:first.data.organizationId,p_targets:[first.data.studentId]});
 // Revalidate after the oracle read; never return stale locator/staff access or an old record.
 const last=await rpc();
 if(last.error)return {status:503};
 if(!last.data||last.data.studentId!==first.data.studentId||last.data.organizationId!==first.data.organizationId)return {status:404};
 const r=last.data;
 const p:CardProfile={fullName:r.fullName||'Student',organizationName:r.organizationName,institutionType:parsed.data,
  idNumber:r.idNumber,rollNumber:r.rollNumber,classLabel:r.classLabel,academicYear:r.academicYear,enrolledOn:r.enrolledOn,status:r.status,record:r.record||null};
 if(!phone.error){
  const row=(phone.data||[]).find((entry:any)=>entry.id===r.studentId);
  if(typeof row?.phone==='string'&&row.phone)p.phone=row.phone;
 }
 return {status:200,profile:p};
}
export async function studentCardProfile(req:Request){
 const url=new URL(req.url);
 if(url.searchParams.size!==2)return failure('Card unavailable.',404);
 const result=await resolveStudentCard(url.searchParams.get('kind'),url.searchParams.get('token'));
 return result.status===200?success({profile:result.profile}):failure(result.status===401?'Sign in to view the student card.':'Card unavailable.',result.status);
}
