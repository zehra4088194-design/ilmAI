import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createHmac } from 'node:crypto';
import { requireAdminUser } from '@/lib/admin/auth';
import { walletDb } from '@/lib/wallet/client';
import { documentOcrKeyBindingSchema } from '@/lib/wallet/document-ocr-key';
import { checkProviderDailyLimit } from '@/lib/rate-limit';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=180;
const APPROVAL_KEY='study_gemini_document_ocr_synthetic_smoke_authorization';
const ATTEMPT_KEY='study_gemini_document_ocr_synthetic_smoke_attempt_20261231';
const APPROVAL_ID='20261231-fixed-f-ma-one-shot';
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const approvalSchema=z.object({
 approvalId:z.literal(APPROVAL_ID),adminUserId:z.string().uuid(),projectId:z.string().regex(/^[a-z][a-z0-9-]{4,29}$/),binding:documentOcrKeyBindingSchema,
 adultOperatorVerified:z.literal(true),projectAuthorized:z.literal(true),quotaVerified:z.literal(true),noPriorAttempt:z.literal(true),
 billingMode:z.enum(['free_only','paid_bounded']),maxAuthorizedUsd:z.number().finite().min(0).max(.00635),expiresAt:z.string().datetime(),
}).strict().refine(v=>v.billingMode==='free_only'?v.maxAuthorizedUsd===0:v.maxAuthorizedUsd>=.0025088);
const confirmation=z.object({confirm:z.literal('RUN FIXED SYNTHETIC OCR ONCE')}).strict();
async function readRecords(){
 const db=walletDb(),{data,error}=await db.from('settings').select('key,value').in('key',[APPROVAL_KEY,ATTEMPT_KEY]);
 if(error)throw new Error('Smoke authorization unavailable');
 const values=new Map<string,unknown>((data??[]).map((row:{key:string;value:unknown})=>[row.key,row.value]));
 return{db,approval:approvalSchema.safeParse(values.get(APPROVAL_KEY)),attempt:values.has(ATTEMPT_KEY)};
}
function authorized(approval:ReturnType<typeof approvalSchema.safeParse>,adminId:string){
 if(!approval.success||approval.data.adminUserId!==adminId)return false;
 const expire=Date.parse(approval.data.expiresAt),now=Date.now();
 return expire>now&&expire<=now+60*60*1000;
}
async function gateway(path:string,body:unknown,timeoutMs:number){
 const base=process.env.AI_GATEWAY_URL||'http://127.0.0.1:8787',secret=process.env.AI_GATEWAY_SECRET;
 if(!secret)throw new Error('Gateway unavailable');
 return fetch(base+path,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:`Bearer ${secret}`},body:JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)});
}
export async function GET(req:NextRequest){
 try{
  const admin=await requireAdminUser();if(!admin)return reply({error:'Forbidden'},403);
  const records=await readRecords();
  const slot=req.nextUrl.searchParams.get('keyNumber');
  if(slot!==null){
   if(!/^(?:[1-9]|10)$/.test(slot))return reply({error:'Invalid key number'},400);
   const r=await gateway('/document-scan-existing-key-info',{keyNumber:Number(slot)},3000);
   if(!r.ok)return reply({error:'Existing key slot unavailable'},r.status===404?404:503);
   const binding=documentOcrKeyBindingSchema.safeParse(await r.json());
   if(!binding.success)return reply({error:'Key information unavailable'},503);
   return reply({binding:binding.data,approved:authorized(records.approval,admin.id)&&records.approval.success&&records.approval.data.binding.keyNumber===binding.data.keyNumber&&records.approval.data.binding.keySha256===binding.data.keySha256,attempted:records.attempt});
  }
  return reply({approved:authorized(records.approval,admin.id),attempted:records.attempt});
 }catch{return reply({error:'Synthetic authorization unavailable'},503)}
}
export async function POST(req:NextRequest){
 try{
  // Browser-only same-origin admin action; do not accept multipart/photos or a key from the request.
  if(req.headers.get('sec-fetch-site')!=='same-origin'||!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return reply({error:'Same-origin JSON required'},403);
  const admin=await requireAdminUser();if(!admin)return reply({error:'Forbidden'},403);
  if(Number(req.headers.get('content-length')||0)>256)return reply({error:'Invalid confirmation'},400);
  const reader=req.body?.getReader();if(!reader)return reply({error:'Invalid confirmation'},400);
  let bytes=0,raw='';const decoder=new TextDecoder('utf-8',{fatal:true});
  for(;;){const part=await reader.read();if(part.done){raw+=decoder.decode();break}bytes+=part.value.length;if(bytes>256){await reader.cancel();return reply({error:'Invalid confirmation'},400)}raw+=decoder.decode(part.value,{stream:true})}
  let body:unknown;try{body=JSON.parse(raw)}catch{return reply({error:'Invalid confirmation'},400)}
  if(!confirmation.safeParse(body).success)return reply({error:'Explicit one-shot confirmation required'},400);
  const records=await readRecords();
  if(records.attempt)return reply({error:'Test already attempted; do not retry'},409);
  if(!authorized(records.approval,admin.id)||!records.approval.success)return reply({error:'Specific adult operator project, quota and spend approval missing or expired'},503);
  const auth=records.approval.data;
  const keyResponse=await gateway('/document-scan-existing-key-info',{keyNumber:auth.binding.keyNumber},3000);
  const key=keyResponse.ok?documentOcrKeyBindingSchema.safeParse(await keyResponse.json()):null;
  if(!key?.success||key.data.keySha256!==auth.binding.keySha256)return reply({error:'Approved existing credential changed or unavailable'},503);
  // wallet.settings key is unique. Insert, never upsert: concurrent requests cannot both claim.
  const attempt={state:'claimed_do_not_retry',approvalId:APPROVAL_ID,claimedAt:new Date().toISOString(),keyNumber:auth.binding.keyNumber,adminUserId:auth.adminUserId,projectId:auth.projectId};
  const claim=await records.db.from('settings').insert({key:ATTEMPT_KEY,value:attempt});
  if(claim.error)return reply({error:'Unable to claim single attempt; do not retry until reconciled'},409);
  let receipt:Record<string,unknown>;
  try{
   const quota=await checkProviderDailyLimit('gemini');
   if(!quota.success)receipt={outcome:'QUOTA_EXHAUSTED_NO_PROVIDER_CALL',actualStudyCreditsCharged:0};
   else{
    const secret=process.env.AI_GATEWAY_SECRET;if(!secret)throw new Error('Gateway unavailable');
    // Existing internal gateway secret signs the exact already-claimed request. Never sign a browser-provided key or photo.
    const claimMessage=JSON.stringify([auth.approvalId,auth.binding.keyNumber,auth.binding.keySha256,auth.billingMode,auth.maxAuthorizedUsd,auth.expiresAt,attempt.claimedAt]);
    const claimProof=createHmac('sha256',secret).update(claimMessage).digest('hex');
    const response=await gateway('/document-scan-synthetic-fixed',{approvalId:auth.approvalId,binding:auth.binding,adultOperatorVerified:true,projectAuthorized:true,quotaVerified:true,noPriorAttempt:true,billingMode:auth.billingMode,maxAuthorizedUsd:auth.maxAuthorizedUsd,expiresAt:auth.expiresAt,claimedAt:attempt.claimedAt,claimProof},120_000);
    const data=await response.json();
    // Gateway returns only a synthetic receipt; whitelist fields rather than forwarding unknown provider content.
    const receiptSchema=z.object({outcome:z.enum(['SYNTHETIC_COMPATIBILITY_PASS','SYNTHETIC_RESULT_UNVERIFIED_DO_NOT_RETRY','PROVIDER_OR_RECEIPT_FAILURE_DO_NOT_RETRY']),modelUsed:z.literal('gemini-3.5-flash-lite').optional(),usage:z.object({promptTokenCount:z.number().int().min(1).max(4096),candidatesTokenCount:z.number().int().min(1).max(512),thoughtsTokenCount:z.number().int().min(0).max(512),totalTokenCount:z.number().int().min(1).max(4608)}).optional(),standardPaidReferenceUsd:z.number().min(0).max(.00635).optional(),expectedProviderUsd:z.number().min(0).max(.00635).optional(),actualStudyCreditsCharged:z.literal(0),transcription:z.literal('F=ma').optional(),httpStatus:z.number().int().optional()}).strict();
    const validated=receiptSchema.safeParse(data);
    receipt=validated.success?validated.data:{outcome:'PROVIDER_RECEIPT_UNVERIFIED_DO_NOT_RETRY',actualStudyCreditsCharged:0};
   }
  }catch{receipt={outcome:'NETWORK_OR_RESPONSE_UNVERIFIED_DO_NOT_RETRY',actualStudyCreditsCharged:0}}
  // Failure might still cost provider money. The durable unique claim remains regardless of this update.
  let historySaved=false;
  try{const result=await records.db.from('settings').update({value:{...attempt,...receipt,completedAt:new Date().toISOString()}}).eq('key',ATTEMPT_KEY);historySaved=!result.error}catch{/* claim remains */}
  return reply({receipt,historySaved,notice:'Do not retry. Reconcile provider billing; unavailable usage is not evidence of zero provider cost.'});
 }catch{return reply({error:'Synthetic test unavailable; check attempt state before any follow-up'},503)}
}
