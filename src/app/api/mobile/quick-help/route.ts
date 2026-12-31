import { NextRequest } from 'next/server';
import { z } from 'zod';
import { POST as studyChat } from '@/app/api/ai/chat/route';
import { authenticateMobile, inMobileContext, mobileJson } from '@/lib/supabase/mobile-context';
import { getStudentCompletionState } from '@/lib/supabase/student-profile-completion';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=90;
const inputSchema=z.object({
  message:z.string().trim().min(1).max(4000),
  history:z.array(z.object({role:z.enum(['user','assistant']),content:z.string().max(12000)}).strict()).max(6),
  pageKey:z.literal('dashboard'),
}).strict();
export async function POST(request:NextRequest){
 try{
  if(request.headers.has('cookie'))return mobileJson({error:'Mobile bearer session required'},401);
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return mobileJson({error:'JSON required'},415);
  if(request.headers.get('sec-fetch-site')==='cross-site')return mobileJson({error:'Invalid origin'},403);
  const ctx=await authenticateMobile(request);
  if(!ctx||ctx.user.is_anonymous)return mobileJson({error:'Login required'},401);
  const setup=await getStudentCompletionState(ctx.client,ctx.user.id);
  if(setup.status!=='complete')return mobileJson({error:'Complete your Study profile first.'},setup.status==='required'?403:503);
  const {data:profile,error}=await ctx.client.from('profiles').select('role,is_profile_complete').eq('id',ctx.user.id).single();
  if(error||!profile||!['student','teacher'].includes(profile.role)||(profile.role==='student'&&!profile.is_profile_complete))return mobileJson({error:'Quick Help is not available for this profile.'},403);
  const length=Number(request.headers.get('content-length'));
  if(!Number.isSafeInteger(length)||length<1||length>65536)return mobileJson({error:'Request too large'},413);
  const text=await request.text();if(new TextEncoder().encode(text).length>65536)return mobileJson({error:'Request too large'},413);
  let raw:unknown;try{raw=JSON.parse(text);}catch{return mobileJson({error:'Invalid JSON'},400);}
  const parsed=inputSchema.safeParse(raw);if(!parsed.success)return mobileJson({error:'Invalid conversation'},400);
  const safe=new NextRequest(request.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    message:parsed.data.message,history:parsed.data.history,source:'side_chat',pageLabel:'Dashboard',
  })});
  const response=await inMobileContext(ctx,()=>studyChat(safe));
  const headers=new Headers(response.headers);headers.set('Cache-Control','private, no-store');
  return new Response(response.body,{status:response.status,headers});
 }catch{return mobileJson({error:'Quick Help unavailable'},503);}
}
