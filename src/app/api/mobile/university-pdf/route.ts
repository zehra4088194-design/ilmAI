import {NextRequest} from 'next/server';
import {authenticateMobile,inMobileContext,mobileJson} from '@/lib/supabase/mobile-context';
import {getStudentCompletionState} from '@/lib/supabase/student-profile-completion';
import {POST as summarize} from '@/app/api/ai/pdf-summarizer/route';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=240;
const MAX_BYTES=20*1024*1024;
export async function POST(req:NextRequest){
 try{
  if(req.headers.has('cookie')||req.headers.get('sec-fetch-site')==='cross-site')return mobileJson({error:'Native bearer session required.'},401);
  if(!req.headers.get('content-type')?.startsWith('multipart/form-data'))return mobileJson({error:'Upload a PDF.'},415);
  const ctx=await authenticateMobile(req);
  if(!ctx||ctx.user.is_anonymous)return mobileJson({error:'Login required.'},401);
  const setup=await getStudentCompletionState(ctx.client,ctx.user.id);
  if(setup.status!=='complete')return mobileJson({error:'Complete your profile first.'},setup.status==='required'?403:503);
  const {data:profile,error}=await ctx.client.from('profiles').select('role,education_level').eq('id',ctx.user.id).maybeSingle();
  if(error||profile?.role!=='student'||profile.education_level!=='university')return mobileJson({error:'University student profile required.'},403);
  const length=Number(req.headers.get('content-length'));
  if(!Number.isSafeInteger(length)||length<1||length>MAX_BYTES+4096)return mobileJson({error:'PDF must be at most 20 MB.'},413);
  const form=await req.formData(),files=form.getAll('file');
  if(files.length!==1||form.get('consent')!=='true')return mobileJson({error:'Confirm the PDF upload.'},400);
  const file=files[0];
  if(!(file instanceof File)||file.type!=='application/pdf'||file.size<5||file.size>MAX_BYTES)return mobileJson({error:'Invalid PDF.'},415);
  if(await file.slice(0,5).text()!=='%PDF-')return mobileJson({error:'Invalid PDF format.'},415);
  const safeForm=new FormData();safeForm.set('file',file,'study-document.pdf');
  const safe=new NextRequest(req.url,{method:'POST',body:safeForm});
  const response=await inMobileContext(ctx,()=>summarize(safe));
  return new Response(response.body,{status:response.status,headers:{'Content-Type':response.headers.get('Content-Type')||'application/json','Cache-Control':'private, no-store'}});
 }catch{return mobileJson({error:'PDF summarizer unavailable.'},503);}
}
