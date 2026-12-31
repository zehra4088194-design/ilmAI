import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { GatewayError } from '@/lib/ai/gateway';
import { chargeTextUsage, type ProviderUsage } from '@/lib/ai/provider-usage';
import { walletDb } from './client';
import { ensureWallet } from './balance';
import { currentWalletActor } from './metering-context';
import { reserveGeneration, settleGeneration, releaseGeneration } from './charge';
import { DOCUMENT_OCR_EXISTING_KEY, documentOcrKeyBindingSchema, type DocumentOcrKeyBinding } from './document-ocr-key';
export const DOCUMENT_OCR_KEY='study_gemini_document_ocr_metering';
export const DOCUMENT_OCR_MODEL='gemini-3.5-flash-lite';
export const MAX_DOCUMENT_PROMPT_TOKENS=4096;
export const MAX_DOCUMENT_OUTPUT_TOKENS=2048;
export type DocumentOcrResult={text:string;summary?:string;providerUsed:string;modelUsed:string;usage:unknown};
const count=z.number().int().nonnegative().safe();
const tariff=z.object({model:z.literal(DOCUMENT_OCR_MODEL),inputUsdPerMillion:z.number().positive().finite().max(100),outputUsdPerMillion:z.number().positive().finite().max(100),maxHoldCredits:z.number().int().positive().max(1000)}).strict();
const policy=z.object({creditsPerUsd:z.number().int().positive().max(1_000_000),minCreditsPerMsg:count.max(1000),multiplier:z.number().positive().max(20)});
const usageSchema=z.object({promptTokenCount:count.positive().max(MAX_DOCUMENT_PROMPT_TOKENS),candidatesTokenCount:count.positive(),thoughtsTokenCount:count.optional().default(0),totalTokenCount:count.positive(),cachedContentTokenCount:z.literal(0).optional(),toolUsePromptTokenCount:z.literal(0).optional()});
export function validateDocumentUsage(result:DocumentOcrResult):ProviderUsage{
 const data=usageSchema.safeParse(result.usage);
 if(result.providerUsed!=='gemini-flash-lite'||result.modelUsed!==DOCUMENT_OCR_MODEL||!data.success||typeof result.text!=='string'||!/[\p{L}\p{N}]/u.test(result.text)||result.text.length>16000||/\[illegible\]|\[unclear\]/i.test(result.text))throw new GatewayError('Unverified document OCR response',502);
 const u=data.data,output=u.candidatesTokenCount+u.thoughtsTokenCount;
 if(output>MAX_DOCUMENT_OUTPUT_TOKENS||u.promptTokenCount+output!==u.totalTokenCount)throw new GatewayError('Unverified document OCR token totals',502);
 return {promptTokens:u.promptTokenCount,completionTokens:output,totalTokens:u.totalTokenCount,costUsd:null,raw:u};
}
export async function prepareDocumentOcr(userId:string){
 const actor=currentWalletActor();
 if(!actor||actor.userId!==userId||actor.feature!=='vision_scan')throw new GatewayError('Document OCR wallet unavailable',503);
 const {data,error}=await walletDb().from('settings').select('key,value').in('key',[DOCUMENT_OCR_KEY,DOCUMENT_OCR_EXISTING_KEY,'credits_per_usd','min_credits_per_msg','standard_model_multiplier']);
 if(error)throw new GatewayError('Document OCR billing unavailable',503);
 const settings=new Map<string,unknown>((data??[]).map((r:{key:string;value:unknown})=>[r.key,r.value]));
 const config=tariff.safeParse(settings.get(DOCUMENT_OCR_KEY));
 const binding=documentOcrKeyBindingSchema.safeParse(settings.get(DOCUMENT_OCR_EXISTING_KEY));
 const rates=policy.safeParse({creditsPerUsd:settings.get('credits_per_usd'),minCreditsPerMsg:settings.get('min_credits_per_msg'),multiplier:settings.get('standard_model_multiplier')});
 if(!config.success||!rates.success||!binding.success)throw new GatewayError('Document OCR billing not configured',503);
 const hold=chargeTextUsage({promptTokens:MAX_DOCUMENT_PROMPT_TOKENS,completionTokens:MAX_DOCUMENT_OUTPUT_TOKENS,totalTokens:MAX_DOCUMENT_PROMPT_TOKENS+MAX_DOCUMENT_OUTPUT_TOKENS,costUsd:null,raw:{}},rates.data,config.data).credits;
 if(hold>config.data.maxHoldCredits)throw new GatewayError('Document OCR reservation cap too low',503);
 const balances=await ensureWallet(userId);if(balances.frozen||balances.available<hold)throw new GatewayError('Not enough available AI credits for this scan',402);
 return {config:config.data,rates:rates.data,hold,binding:binding.data};
}
export async function meteredDocumentOcr(userId:string,run:(binding:DocumentOcrKeyBinding)=>Promise<DocumentOcrResult>){
 const actor=currentWalletActor(),{config,rates,hold,binding}=await prepareDocumentOcr(userId),id=randomUUID();
 const reservation=await reserveGeneration({id,userId,key:`study-document-ocr:${id}`,kind:'vision_scan',credits:hold}).catch(error=>{if(error instanceof Error&&error.message.includes('insufficient_credits'))throw new GatewayError('Not enough available AI credits',402);throw error});
 if(reservation.duplicate||reservation.id!==id||reservation.status!=='reserved')throw new GatewayError('Invalid document reservation',503);
 let settling=false;
 try{
  const result=await run(binding),usage=validateDocumentUsage(result),charge=chargeTextUsage(usage,rates,config);
  if(charge.credits>hold)throw new GatewayError('Document OCR reservation exceeded',502);
  const args={id,userId,charge:charge.credits,usage:{model:DOCUMENT_OCR_MODEL,provider:'gemini',prompt_tokens:usage.promptTokens,completion_tokens:usage.completionTokens,cost_usd:charge.costUsd,provider_usage:usage.raw,usage_details:{pricingBasis:'approved_document_ocr_token_tariff',totalTokens:usage.totalTokens},model_tier:'document_ocr',credit_multiplier:rates.multiplier}};
  settling=true;try{await settleGeneration(args)}catch{await settleGeneration(args)}
  actor!.chargedCredits+=charge.credits;return {result,creditCost:charge.credits};
 }catch(error){if(!settling)await releaseGeneration(id,userId).catch(()=>console.error('[document-ocr] reservation release failed',{id}));throw error}
}
