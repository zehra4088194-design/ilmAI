import 'server-only';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { mobileJson } from '@/lib/supabase/mobile-context';
import { getLiveSessionForViewer } from './access';
import { getLiveClassRoomServiceClient, isLiveClassConfigured } from './livekit';
import { createNotificationsIfEnabled } from '@/lib/notifications/preferences';
const uuid=z.string().uuid();
async function lookupActive(db:any,classId:string){
  return db.from('class_live_sessions').select('id,title,status').eq('class_id',classId)
    .eq('status','live').order('started_at',{ascending:false}).limit(1).maybeSingle();
}

export async function mobileLiveSession(req:NextRequest) {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return mobileJson({error:'Login required'},401);
  const db=supabase as any;
  if(req.method==='GET'){
    const classId=uuid.safeParse(req.nextUrl.searchParams.get('classId'));
    if(!classId.success)return mobileJson({error:'Invalid class'},400);
    const {data:klass,error}=await db.from('teacher_classes').select('id,teacher_id,name').eq('id',classId.data).maybeSingle();
    if(error||!klass)return mobileJson({error:'Class unavailable'},404);
    if(klass.teacher_id!==user.id){
      const {data:enrolled}=await db.from('class_enrollments').select('id').eq('class_id',klass.id).eq('student_id',user.id).maybeSingle();
      if(!enrolled)return mobileJson({error:'Class unavailable'},404);
    }
    const {data:session,error:lookupError}=await lookupActive(db,klass.id);
    if(lookupError)return mobileJson({error:'Live class status unavailable'},503);
    return mobileJson({session:session?{id:session.id,title:session.title,status:session.status}:null,
      canStart:klass.teacher_id===user.id&&isLiveClassConfigured()&&process.env.STUDY_NATIVE_LIVE_STARTS_ENABLED==='true'});
  }
  const parsed=z.discriminatedUnion('action',[
    z.object({action:z.literal('start'),classId:uuid,title:z.string().trim().min(1).max(200)}),
    z.object({action:z.literal('end'),sessionId:uuid})
  ]).safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return mobileJson({error:'Invalid live class action'},400);
  const action=parsed.data;
  if(action.action==='start'){
    const {data:klass}=await db.from('teacher_classes').select('id,teacher_id,name').eq('id',action.classId).eq('teacher_id',user.id).maybeSingle();
    if(!klass)return mobileJson({error:'Only this class teacher can start a live room'},403);
    if(!isLiveClassConfigured())return mobileJson({error:'Live class service is not configured'},503);
    const {data:current,error:lookupError}=await lookupActive(db,klass.id);
    if(lookupError)return mobileJson({error:'Live class status unavailable'},503);
    if(current)return mobileJson({sessionId:current.id});
    // Explicit release gate: this native create path requires the reviewed
    // partial UNIQUE index on live sessions. Existing rooms remain joinable.
    if(process.env.STUDY_NATIVE_LIVE_STARTS_ENABLED!=='true')
      return mobileJson({error:'Native live class creation is temporarily unavailable. The administrator must verify the single-active-session constraint first.'},503);
    const {data:session,error}=await db.from('class_live_sessions').insert({
      class_id:klass.id,title:action.title,livekit_room_name:'class-'+randomUUID(),created_by:user.id,status:'live'
    }).select('id').single();
    if(error?.code==='23505'){
      const {data:existing,error:conflictLookup}=await lookupActive(db,klass.id);
      if(!conflictLookup&&existing)return mobileJson({sessionId:existing.id});
    }
    if(error||!session)return mobileJson({error:'Unable to start class'},503);
    const {data:members}=await db.from('class_enrollments').select('student_id').eq('class_id',klass.id);
    if(members?.length)try{
      await createNotificationsIfEnabled(await createAdminClient(),'studyReminders',members.map((row:{student_id:string})=>({
        user_id:row.student_id,type:'SYSTEM' as const,title:klass.name+' is live now',message:action.title,link:'/live-class/'+session.id
      })));
    }catch{/* Room exists. Notification failure must not start a duplicate. */}
    return mobileJson({sessionId:session.id});
  }
  const context=await getLiveSessionForViewer(supabase,action.sessionId,user.id);
  if(!context||context.role!=='teacher')return mobileJson({error:'Only the class teacher can end a live room'},403);
  const {error}=await db.from('class_live_sessions').update({status:'ended',ended_at:new Date().toISOString()}).eq('id',action.sessionId).eq('status','live');
  if(error)return mobileJson({error:'Unable to end class'},503);
  try{
    await getLiveClassRoomServiceClient().deleteRoom(context.session.livekit_room_name);
    return mobileJson({ended:true,mediaClosed:true});
  }catch{return mobileJson({ended:true,mediaClosed:false});}
}

export async function mobileLiveState(req:NextRequest) {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return mobileJson({error:'Login required'},401);
  const sessionId=uuid.safeParse(req.nextUrl.searchParams.get('sessionId'));
  if(!sessionId.success)return mobileJson({error:'Invalid session'},400);
  const context=await getLiveSessionForViewer(supabase,sessionId.data,user.id);
  if(!context)return mobileJson({error:'Class unavailable'},403);
  const db=supabase as any;
  const [chat,hands]=await Promise.all([
    db.from('class_live_chat_messages').select('id,sender_id,sender_role,message,created_at').eq('session_id',sessionId.data).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(200),
    db.from('class_live_hand_raises').select('student_id,status').eq('session_id',sessionId.data).in('status',['raised','granted']),
  ]);
  if(chat.error||hands.error)return mobileJson({error:'Class updates unavailable'},503);
  const messages=[...(chat.data||[])].reverse();
  const rows=hands.data||[];
  const ids=[...new Set<string>([...messages.map((m:any)=>m.sender_id),...rows.map((h:any)=>h.student_id)])];
  const {data:people}=ids.length?await (await createAdminClient()).from('profiles').select('id,full_name').in('id',ids):{data:[]};
  const names=new Map((people||[]).map(p=>[p.id,p.full_name]));
  return mobileJson({status:context.session.status,teacherIdentity:context.teacherIdentity,role:context.role,
    messages:messages.map(m=>({...m,sender_name:names.get(m.sender_id)||'Participant'})),
    hands:rows.map((h:any)=>({...h,name:names.get(h.student_id)||'Student'}))});
}
