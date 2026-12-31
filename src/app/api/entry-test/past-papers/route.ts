import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { entryPortalAccess } from '@/lib/entry-test/access.server';
import { pastPaperSchema } from '@/lib/entry-test/past-papers';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
const errorResponse=(error:string,status:number)=>NextResponse.json({error},{status,headers});
const unavailable=()=>errorResponse('Past papers are temporarily unavailable. Please try again shortly.',503);
const fields='exam,body,year,version,source_group,question_count,expected_count,distinct_group_count,pages,paper_url,key_url,key_status,source_type,syllabus,verification_note';
export async function GET(req:NextRequest){
  try{
    const auth=await createClient();
    const {data:{user},error}=await auth.auth.getUser();
    if(error||!user)return errorResponse('Login required.',401);
    const access=await entryPortalAccess(user.id);
    if(access==='unavailable')return unavailable();
    if(access!=='eligible')return errorResponse('Past papers are available to student profiles only.',403);
    const exam=z.enum(['mdcat','ecat','nat']).safeParse(req.nextUrl.searchParams.get('exam')||'mdcat');
    if(!exam.success)return errorResponse('Invalid examination.',400);
    const result=await createServiceClient().from('entry_past_papers').select(fields)
      .eq('exam',exam.data).order('year',{ascending:false}).order('body').order('version').limit(250);
    const validated=z.array(pastPaperSchema).max(250).safeParse(result.data);
    if(result.error||!validated.success||validated.data.some(r=>r.exam!==exam.data))return unavailable();
    return NextResponse.json({papers:validated.data},{headers});
  }catch{return unavailable();}
}
