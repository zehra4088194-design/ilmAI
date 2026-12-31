import 'server-only';
import {z} from 'zod';
import {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolModule,hasSchoolPermission} from '@/lib/school-erp/access';
import {checkDailyLimit} from '@/lib/rate-limit';
const uuid=z.string().uuid();
const create=z.object({action:z.literal('create'),teacherId:uuid,startsAt:z.string().datetime({offset:true}),endsAt:z.string().datetime({offset:true}),meetingMode:z.enum(['online','in_person']),location:z.string().trim().max(200),maxParticipants:z.number().int().min(1).max(100),notes:z.string().max(1000)}).strict();
const close=z.object({action:z.literal('close'),id:uuid}).strict();
export async function mobilePtm(req:NextRequest){
 try{
  const org=uuid.safeParse(req.nextUrl.searchParams.get('org'));if(!org.success)return mobileJson({error:'Invalid institution.'},400);
  const db=await createClient();const {data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  const context=await getSchoolContext(db,user.id,org.data);
  if(!context||context.organization.id!==org.data||!hasSchoolModule(context,'ptm')||!hasSchoolPermission(context,'ptm.manage'))return mobileJson({error:'PTM management is unavailable for this membership.'},403);
  const role=context.membership.member_role;
  if(!['teacher','owner','admin'].includes(role))return mobileJson({error:'PTM management is not permitted.'},403);
  const admin=role==='owner'||role==='admin';
  // Exact same authenticated RLS client, not service role. All records scoped by tenant.
  let list=db.from('school_ptm_slots').select('id,teacher_id,starts_at,ends_at,meeting_mode,location,max_participants,notes,is_open').eq('organization_id',org.data);
  if(!admin)list=list.eq('teacher_id',user.id);
  if(req.method==='GET'){
   const {data:slots,error}=await list.order('starts_at',{ascending:false}).limit(100);
   if(error)return mobileJson({error:'Could not read PTM slots.'},503);
   let teacherQuery=db.from('school_memberships').select('profile_id').eq('organization_id',org.data).eq('status','active').in('member_role',['teacher','owner','admin']);
   if(!admin)teacherQuery=teacherQuery.eq('profile_id',user.id);
   const {data:teachers,error:teacherError}=await teacherQuery.limit(250);
   if(teacherError)return mobileJson({error:'Could not load teacher choices.'},503);
   const allowed=(teachers||[]).filter(t=>admin||t.profile_id===user.id);
   const ids=allowed.map(t=>t.profile_id);
   const names=ids.length?await db.from('profiles').select('id,full_name').in('id',ids):{data:[]};
   const byId=new Map((names.data||[]).map(p=>[p.id,p.full_name]));
   return mobileJson({slots:slots||[],teachers:allowed.map(t=>({profile_id:t.profile_id,full_name:byId.get(t.profile_id)||null})),owner:user.id});
  }
  const p=z.discriminatedUnion('action',[create,close]).safeParse(await req.json().catch(()=>null));
  if(!p.success)return mobileJson({error:'Invalid PTM action.'},400);
  const limit=await checkDailyLimit(user.id,'erp_mutation:mobile-ptm',500);
  if(!limit.success)return mobileJson({error:'Daily school update limit reached.'},429);
  if(p.data.action==='create'){
   const form=p.data;
   if((!admin&&form.teacherId!==user.id)||Date.parse(form.endsAt)<=Date.parse(form.startsAt)||Date.parse(form.startsAt)<=Date.now())return mobileJson({error:'Choose a future slot and authorized teacher.'},400);
   const {data:membership,error:memberError}=await db.from('school_memberships').select('profile_id').eq('organization_id',org.data).eq('profile_id',form.teacherId).eq('status','active').in('member_role',['teacher','owner','admin']).maybeSingle();
   if(memberError||!membership)return mobileJson({error:'Teacher is not active in this institution.'},403);
   const {data:slot,error:writeError}=await db.from('school_ptm_slots').insert({organization_id:org.data,teacher_id:form.teacherId,starts_at:form.startsAt,ends_at:form.endsAt,meeting_mode:form.meetingMode,location:form.location||null,max_participants:form.maxParticipants,notes:form.notes||null}).select('id').single();
   if(writeError||!slot)return mobileJson({error:'Could not save availability.'},503);
   const audit=await db.from('school_audit_logs').insert({organization_id:org.data,actor_user_id:user.id,action:'create',entity_type:'ptm_slot',entity_id:slot.id,metadata:{}});
   return mobileJson({ok:true,id:slot.id,auditRecorded:!audit.error});
  }
  let update=db.from('school_ptm_slots').update({is_open:false}).eq('organization_id',org.data).eq('id',p.data.id).eq('is_open',true);
  if(!admin)update=update.eq('teacher_id',user.id);
  const {data:record,error:writeError}=await update.select('id').maybeSingle();
  if(writeError||!record)return mobileJson({error:'Slot is unavailable or already closed.'},409);
  const audit=await db.from('school_audit_logs').insert({organization_id:org.data,actor_user_id:user.id,action:'close',entity_type:'ptm_slot',entity_id:record.id,metadata:{}});
  return mobileJson({ok:true,id:record.id,auditRecorded:!audit.error});
 }catch{return mobileJson({error:'PTM service unavailable.'},503);}
}
