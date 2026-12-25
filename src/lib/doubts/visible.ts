import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getVisiblePostAuthorCards,postAuthorCard } from '@/lib/profiles/post-authors';

export async function getVisibleDoubts(supabase: SupabaseClient, signedIn: boolean, subjectId?: string|null) {
  let query = supabase.from('doubts').select('id,student_id,subject_id,title,body,image_url,is_resolved,created_at,doubt_replies(id,teacher_id,body,is_accepted,is_peer_reply,flagged,created_at)').order('created_at',{ascending:false}).limit(30);
  if (subjectId) query=query.eq('subject_id',subjectId);
  const {data,error}=await query;
  if (error) throw error;
  const rows=data || [];
  const ids=rows.flatMap((d:any)=>[d.student_id,...(d.doubt_replies || []).map((r:any)=>r.teacher_id)]);
  const cards=await getVisiblePostAuthorCards(ids,signedIn);
  return rows.map((d:any)=>{
    const {student_id,doubt_replies,...doubt}=d;
    const {full_name,avatar_url}=postAuthorCard(cards,student_id,'Student');
    return {...doubt,...(signedIn?{student_id}:{}),profiles:{full_name,avatar_url},doubt_replies:(doubt_replies || []).map((r:any)=>{
      const {teacher_id,...reply}=r;
      return {...reply,...(signedIn?{teacher_id}:{}),profiles:postAuthorCard(cards,teacher_id,r.is_peer_reply?'Student':'Teacher')};
    })};
  });
}
