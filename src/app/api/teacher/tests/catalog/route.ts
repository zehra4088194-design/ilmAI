import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isTeacherAuthorized } from '@/lib/teacher/authorization';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { fullChapterCatalog } from '@/lib/tests/chapter-question-bank';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const supabase=await createClient(); const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:'Login required.'},{status:401});
 if(!await isTeacherAuthorized(supabase,user.id))return NextResponse.json({error:'Teacher access required.'},{status:403});
 if(!await legacyQuestionAccessAllowed())return NextResponse.json({error:'Full syllabus question bank is disabled.'},{status:409});
 const params=z.object({subjectId:z.string().uuid(),gradeLevel:z.string().min(1).max(30),bookId:z.string().uuid().optional()}).safeParse(Object.fromEntries(req.nextUrl.searchParams));
 if(!params.success)return NextResponse.json({error:'Invalid class, subject or book.'},{status:400});
 try{return NextResponse.json(await fullChapterCatalog(params.data.subjectId,params.data.gradeLevel,params.data.bookId));}
 catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to load full syllabus chapters'},{status:400});}
}
