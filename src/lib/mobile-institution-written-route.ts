import 'server-only';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {createNotificationsIfEnabled} from '@/lib/notifications/preferences';
import {parseNativeWrittenAssignment,submitNativeWrittenAssignment} from './mobile-institution-written';

export async function mobileWrittenAssignment(req:NextRequest){
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
 let body:unknown;try{body=await req.json();}catch{return mobileJson({error:'Invalid request.'},400);}
 const input=parseNativeWrittenAssignment(body);
 if(!input)return mobileJson({error:'Choose your assignment and enter up to 20,000 characters.'},400);
 const result=await submitNativeWrittenAssignment(auth,user.id,input);
 // Only send the existing in-app notification after the single successful insertion.
 // Notification failure must never cause the student to retry an already committed submission.
 if(result.status===200&&result.teacherId){
  try{await createNotificationsIfEnabled(createServiceClient(),'studyReminders',[{
   user_id:result.teacherId,type:'SYSTEM',title:'Assignment submitted',
   message:`${result.title} has a new submission.`,
   link:result.kind==='school'?'/school-admin/academics':'/college-admin/academics',
  }]);}catch{console.warn('[native-written-assignment] notification failed after successful submission');}
 }
 return mobileJson(result.body,result.status);
}
