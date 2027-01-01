import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { syllabusRequiredMessage } from '@/lib/syllabus/policy';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import {z} from 'zod';
export const runtime = 'nodejs';
const error=(message:string,status:number)=>NextResponse.json({status:'error',error:message},{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
 if (!(await legacyQuestionAccessAllowed())) return error(syllabusRequiredMessage,409);
 const {id}=await params;if(!z.string().uuid().safeParse(id).success)return error('Invalid competition.',400);
 // Old native clients expect local answer keys and cannot safely participate in this new contract.
 if(req.nextUrl.searchParams.get('verified')!=='1')return error('Update your application to play verified competitions.',409);
 const auth=await createClient(),{data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user||user.is_anonymous)return error('Login required.',401);
 const db=createServiceClient() as any;
 const {data,error:rpcError}=await db.rpc('competition_verified_start',{p_actor:user.id,p_id:id});
 if(rpcError||!data)return error(rpcError?.code==='42501'?'This verified competition is not available to your account.':rpcError?.code==='P0001'?'This attempt is closed.':'Verified round is unavailable. Historical competitions are not certified.',rpcError?.code==='42501'?403:409);
 return NextResponse.json({status:'success',data},{headers:{'Cache-Control':'private, no-store'}});
}
