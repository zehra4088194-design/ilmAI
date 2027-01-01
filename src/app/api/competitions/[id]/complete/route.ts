import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import {z} from 'zod';
export const runtime='nodejs';
const error=(message:string,status:number)=>NextResponse.json({status:'error',error:message},{status,headers:{'Cache-Control':'private, no-store'}});
const bodySchema=z.object({attemptId:z.string().uuid(),answers:z.record(z.string().min(1).max(150),z.string().min(1).max(150))}).strict().refine(v=>Object.keys(v.answers).length<=100);
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!z.string().uuid().safeParse(id).success)return error('Invalid competition.',400);
 const auth=await createClient(),{data:{user},error:authError}=await auth.auth.getUser();if(authError||!user||user.is_anonymous)return error('Login required.',401);
 const p=bodySchema.safeParse(await req.json().catch(()=>null));if(!p.success)return error('Submit question choices, not a client-generated score. Older attempts cannot be certified.',400);
 const db=createServiceClient() as any;
 const {data,error:rpcError}=await db.rpc('competition_verified_complete',{p_actor:user.id,p_id:id,p_attempt:p.data.attemptId,p_answers:p.data.answers});
 if(rpcError||!data)return error(rpcError?.code==='42501'?'This attempt is not available to your account.':rpcError?.code==='P0001'?'Attempt closed or invalid answers.':'Verified completion unavailable.',rpcError?.code==='42501'?403:409);
 // Rewards and ranking were committed inside the scoring transaction. Achievement
 // checks are service-side follow-up only, never repeat the score or credit.
 if(!data.alreadyCompleted){try{const {checkAndAwardAchievements}=await import('@/lib/gamification/checkAchievements');await checkAndAwardAchievements(user.id,{source:'competition_complete'});}catch{/* score already committed; no retry reward */}}
 return NextResponse.json({status:'success',data},{headers:{'Cache-Control':'private,no-store'}});
}
