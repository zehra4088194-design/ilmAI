import 'server-only';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {POST as citation} from '@/app/api/ai/citation/route';
import {POST as careerDocs} from '@/app/api/ai/career-docs/route';
import {POST as pdfSummary} from '@/app/api/ai/pdf-summarizer/route';
import {POST as pharma} from '@/app/api/ai/pharmapulse/route';
const text=(max:number)=>z.string().trim().max(max);
const schemas={
 citation:z.object({input:text(2000).min(1),style:z.enum(['APA 7th Edition','MLA 9th Edition','Harvard','IEEE','Chicago'])}).strict(),
 career:z.object({type:z.enum(['resume','cover_letter']),userData:z.object({name:text(120).min(1),contact:text(180),linkedin:text(180),university:text(180),degree:text(180).min(1),cgpa:text(50),skills:text(1000),projects:text(3000)}).strict(),jobDescription:text(4000)}).strict(),
 pdf:z.object({pdfText:text(60000).min(20)}).strict(),
 pharma:z.object({action:z.enum(['drug','mcq']),query:text(200).min(1),mode:z.literal('student')}).strict(),
};
type Kind=keyof typeof schemas;
export async function mobileUniversityTool(req:NextRequest,kind:Kind){
 try{
  const db=await createClient(),{data:{user},error}=await db.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  const {data:profile,error:profileError}=await db.from('profiles').select('role,education_level').eq('id',user.id).maybeSingle();
  if(profileError||profile?.role!=='student'||profile.education_level!=='university')return mobileJson({error:'A university student profile is required.'},403);
  const parsed=schemas[kind].safeParse(await req.json().catch(()=>null));if(!parsed.success)return mobileJson({error:'Invalid university tool request.'},400);
  const safe=new NextRequest(req.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(parsed.data)});
  const handlers={citation,career:careerDocs,pdf:pdfSummary,pharma};
  return handlers[kind](safe);
 }catch{return mobileJson({error:'University tool unavailable.'},503);}
}
