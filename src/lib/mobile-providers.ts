import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {checkDailyLimit} from '@/lib/rate-limit';
import {checkStorageAccess} from '@/lib/storage/r2';
import {isEmailConfigured,sendEmail} from '@/lib/email/send';
import {z} from 'zod';

export async function sendSupport(req: Request) {
  const {data:{user}} = await (await createClient()).auth.getUser();
  if (!user?.email || !user.email_confirmed_at) return mobileJson({error:'Verify your email first.'},403);
  const input = z.object({message:z.string().trim().min(20).max(4000)}).strict().safeParse(await req.json().catch(()=>null));
  if (!input.success) return mobileJson({error:'Enter 20 to 4000 characters.'},400);
  if (!isEmailConfigured()) return mobileJson({error:'Support email unavailable.'},503);
  const quota = await checkDailyLimit(user.id,'erp_mutation:mobile-support',5);
  if (!quota.success) return mobileJson({error:'Daily support limit reached.'},429);
  const text = input.data.message;
  await sendEmail({to:process.env.CONTACT_EMAIL || 'support@ilmai.study',replyTo:user.email,
    subject:'ilmAI Android support',text,
    html:'<pre>'+text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</pre>'});
  return mobileJson({ok:true});
}

async function probe(url:string,key:string,inspect:(items:Record<string,unknown>[])=>string) {
  try {
    const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+key}});
    if (!response.ok) return 'Unverified · HTTP '+response.status;
    const result=await response.json();
    return Array.isArray(result.data)?inspect(result.data):'Unexpected response';
  } catch { return 'Connection failed'; }
}

// Admin-only read checks. Never create a transaction, send mail or return provider data.
export async function checkProviders(){
  const key=process.env.PADDLE_API_KEY;
  const sandbox=key?.includes('_sdbx');
  const ids=Object.entries(process.env).filter(([k])=>k.startsWith('PADDLE_PRODUCT_ID_')||k==='PADDLE_INSTITUTION_PRODUCT_ID'||k==='PADDLE_SUPPORT_PRODUCT_ID')
    .map(([,v])=>v).filter(Boolean);
  const domain=process.env.EMAIL_FROM?.split('@').pop()?.replace(/>.*/,'').trim().toLowerCase();
  const [storage,paddle,resend]=await Promise.all([
    checkStorageAccess(),
    key?probe('https://'+(sandbox?'sandbox-':'')+'api.paddle.com/products?per_page=100',key,items=>{
      const active=ids.filter(id=>items.some(p=>p.id===id&&p.status==='active')).length;
      return (sandbox?'Sandbox':'Live')+' · '+active+'/'+ids.length+' configured products active on first page';
    }):'Missing API key',
    isEmailConfigured()?probe('https://api.resend.com/domains',process.env.RESEND_API_KEY!,items=>
      items.some(d=>d.name===domain&&d.status==='verified')?'Sender domain verified':'Sender domain not verified on first page'):'Missing sender or key'
  ]);
  return {...storage,paddle,resend,webhook:process.env.PADDLE_WEBHOOK_SECRET?'Secret configured · delivery untested':'Missing secret'};
}
