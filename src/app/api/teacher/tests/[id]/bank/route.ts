import { NextRequest,NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isTeacherAuthorized } from '@/lib/teacher/authorization';
import { loadOwnedCanonicalPaper,paperBankPool } from '@/lib/teacher/paper-bank';
import { z } from 'zod';
export const runtime='nodejs';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const auth=await createClient();const {data:{user}}=await auth.auth.getUser();
 if(!user)return json({error:'Login required.'},401);
 if(!await isTeacherAuthorized(auth,user.id))return json({error:'Teacher access required.'},403);
 try{
 const {id}=await params;const parsed=z.string().uuid().safeParse(id);if(!parsed.success)return json({error:'Invalid paper.'},400);
 const p=req.nextUrl.searchParams;
 const type=z.enum(['mcq','short','long','numerical']).default('mcq').parse(p.get('type')??undefined);
 const search=(p.get('q')??'').trim().slice(0,120).toLocaleLowerCase();
 const page=z.coerce.number().int().min(0).max(10000).parse(p.get('page')??'0');
 const source=await loadOwnedCanonicalPaper(user.id,id);
 const pool=(await paperBankPool(source)).filter(q=>q.question_type===type&&(!search||q.question_text.toLocaleLowerCase().includes(search)));
 return json({questions:pool.slice(page*25,page*25+25),total:pool.length,page});
 }catch(e){return json({error:e instanceof Error?e.message:'Question bank unavailable.'},409);}
}
