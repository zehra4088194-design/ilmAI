// @vitest-environment node
import {beforeEach,it,expect,vi} from 'vitest';
import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({upload:vi.fn(),insert:vi.fn(),update:vi.fn(),ocr:vi.fn(),chat:vi.fn(),credits:vi.fn(),preflight:vi.fn(),documentPreflight:vi.fn(),meterDocument:vi.fn(),documentOcr:vi.fn()}));
vi.mock('@/lib/wallet/metering-context',()=>({meteredRoute:(_name:string,handler:unknown)=>handler}));
vi.mock('@/lib/wallet/text-metering',()=>({assertUnitMeteringReady:m.preflight}));
vi.mock('@/lib/ai/gateway',()=>({gatewayChat:m.chat,MARKDOWN_ANSWER_FORMAT_INSTRUCTION:''}));
vi.mock('@/lib/wallet/document-ocr-metering',()=>({prepareDocumentOcr:m.documentPreflight,meteredDocumentOcr:m.meterDocument}));
vi.mock('@/lib/ocr',()=>({performOcr:m.ocr,performMeteredDocumentOcr:m.documentOcr,validateOcrFile:()=>({valid:true})}));
vi.mock('@/lib/platform-settings/server',()=>({resolveAiRoutingProvider:async()=> 'gemini'}));
vi.mock('@/lib/rate-limit',()=>({checkOcrCredits:async()=>({success:true}),consumeOcrCredits:m.credits,getConfiguredLimitExceededMessage:async()=>''}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({
 auth:{getUser:async()=>({data:{user:{id:'teacher'}}})},
 storage:{from:()=>({upload:m.upload})},
 from:()=>({select:()=>({eq:()=>({single:async()=>({data:{subscription_tier:'PRO'}})})}),insert:m.insert,
 update:()=>({eq:m.update})})
})}));
import {POST} from './route';
beforeEach(()=>{
 vi.clearAllMocks();vi.stubEnv('GEMINI_DOCUMENT_OCR_ENABLED','true');vi.stubEnv('GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED','true');vi.stubEnv('GEMINI_DOCUMENT_OCR_ALLOWED_SCANS','handwritten:en,diagram:en,math:en');
 m.upload.mockResolvedValue({error:null});m.insert.mockResolvedValue({error:null});
 m.update.mockResolvedValue({error:null});m.ocr.mockResolvedValue({text:'Photosynthesis converts light energy.',provider:'local'});
 m.credits.mockResolvedValue({remaining:9});m.preflight.mockResolvedValue(false);
 m.documentPreflight.mockResolvedValue({});m.documentOcr.mockResolvedValue({text:'Verified visual text',summary:'Explained'});m.meterDocument.mockImplementation(async (_user:string,run:()=>Promise<any>)=>({result:await run(),creditCost:6}));
});
function request(extractOnly=true,scanType='textbook_page',consent=true){
 const body=new FormData();body.set('file',new File(['image'],'page.png',{type:'image/png'}));
 body.set('scan_type',scanType);if(consent)body.set('cloud_ocr_consent','true');
 if(extractOnly) body.set('purpose','test_source');
 return new NextRequest('https://example.test/api/vision/scan',{method:'POST',body});
}
it('returns textbook text without requiring an explanation provider',async()=>{
 const response=await POST(request());
 expect(response.status).toBe(200);
 expect((await response.json()).data.ocr_text).toContain('Photosynthesis');
 expect(m.chat).not.toHaveBeenCalled();
 expect(m.credits).toHaveBeenCalledTimes(1);
});
it('identifies storage failures without exposing backend error details',async()=>{
 m.upload.mockResolvedValue({error:{message:'private configuration details'}});
 const response=await POST(request()),result=await response.json();
 expect(response.status).toBe(503);expect(result.code).toBe('SCAN_STORAGE');
 expect(result.reference).toBeTruthy();
 expect(JSON.stringify(result)).not.toContain('private configuration details');
 expect(m.ocr).not.toHaveBeenCalled();expect(m.credits).not.toHaveBeenCalled();
});
it('rejects empty extraction before generating or charging scan credits',async()=>{
 m.ocr.mockResolvedValue({text:' ',provider:'local'});
 const response=await POST(request());
 expect(response.status).toBe(422);
 expect(m.chat).not.toHaveBeenCalled();expect(m.credits).not.toHaveBeenCalled();
});

it('rejects a missing independently configured OCR tariff before saving any photo',async()=>{
 m.preflight.mockRejectedValueOnce({status:503,message:'private config'});
 const response=await POST(request());const result=await response.json();
 expect(response.status).toBe(503);expect(result.code).toBe('SCAN_BILLING');
 expect(JSON.stringify(result)).not.toContain('private config');expect(m.upload).not.toHaveBeenCalled();
 expect(m.insert).not.toHaveBeenCalled();expect(m.ocr).not.toHaveBeenCalled();
});
it('rejects insufficient OCR balance before persisting a photo',async()=>{
 m.preflight.mockRejectedValueOnce({status:402});
 const response=await POST(request());expect(response.status).toBe(402);
 expect(m.upload).not.toHaveBeenCalled();expect(m.insert).not.toHaveBeenCalled();
});

it('keeps paid extraction usable when explanation generation fails',async()=>{
 m.chat.mockRejectedValueOnce(new Error('private provider failure'));
 const response=await POST(request(false)),result=await response.json();
 expect(response.status).toBe(200);expect(result.data).toMatchObject({ocr_text:'Photosynthesis converts light energy.',ai_explanation:'',explanation_status:'unavailable'});
 expect(m.update).toHaveBeenCalled();expect(m.credits).toHaveBeenCalledTimes(1);
 expect(JSON.stringify(result)).not.toContain('private provider failure');
});

it('uses only local printed OCR with Groq text explanation when opted in',async()=>{
 m.preflight.mockResolvedValueOnce(true);
 m.ocr.mockResolvedValueOnce({text:'A system is a set of parts.',provider:'self-hosted-tesseract'});
 m.chat.mockResolvedValueOnce({text:'A system has cooperating components.'});
 const result=await POST(request(false));
 expect(result.status).toBe(200);
 expect(m.preflight).toHaveBeenCalledWith('ocrPage',1,true);
 expect(m.ocr).toHaveBeenCalledWith(expect.objectContaining({localPrintedOnly:true,mode:'printed'}));
 expect(m.chat).toHaveBeenCalledWith(expect.objectContaining({provider:'groq',allowProviderFallback:false}));
});
it('does not forward identified identity document text to Groq', async()=>{
 m.preflight.mockResolvedValueOnce(true);
 m.ocr.mockResolvedValueOnce({text:'National identity card sample',provider:'self-hosted-tesseract'});
 const result=await POST(request(false));
 expect(result.status).toBe(200);
 expect((await result.json()).data.explanation_status).toBe('unavailable');
 expect(m.chat).not.toHaveBeenCalled();
});

it.each(['handwritten','diagram','math'])('routes %s only through independently metered visual OCR',async(type)=>{
 const response=await POST(request(false,type));expect(response.status).toBe(200);
 expect((await response.json()).data).toMatchObject({ocr_text:'Verified visual text',ai_explanation:'Explained',credit_cost:6,scan_type:type,history_available:true});
 expect(m.documentOcr).toHaveBeenCalledWith(expect.objectContaining({documentType:type,language:'en',includeSummary:true}));
 expect(m.preflight).not.toHaveBeenCalled();expect(m.ocr).not.toHaveBeenCalled();expect(m.chat).not.toHaveBeenCalled();
});
it('fails visual scans before storing or invoking providers without approved billing',async()=>{
 m.documentPreflight.mockRejectedValueOnce({status:503});
 const response=await POST(request(false,'handwritten'));expect(response.status).toBe(503);expect((await response.json()).code).toBe('SCAN_DOCUMENT_BILLING');
 expect(m.upload).not.toHaveBeenCalled();expect(m.meterDocument).not.toHaveBeenCalled();expect(m.ocr).not.toHaveBeenCalled();
});
it('unclear visual scan does not persist image or charge legacy allowance',async()=>{
 m.meterDocument.mockRejectedValueOnce({status:422});
 const response=await POST(request(false,'handwritten'));expect(response.status).toBe(422);expect(m.upload).not.toHaveBeenCalled();expect(m.credits).not.toHaveBeenCalled();
});
it('delivers a settled result even if scan history storage and balance read fail',async()=>{
 m.upload.mockResolvedValueOnce({error:{message:'storage failure'}});m.credits.mockRejectedValueOnce(new Error('balance unavailable'));
 const response=await POST(request(false,'handwritten'));expect(response.status).toBe(200);
 expect((await response.json()).data).toMatchObject({id:null,history_available:false,ocr_text:'Verified visual text',credit_cost:6});
});
it.each(['chemistry','biology'])('keeps %s in existing printed mode',async(type)=>{
 m.preflight.mockResolvedValueOnce(true);const response=await POST(request(true,type));expect(response.status).toBe(200);
 expect(m.ocr).toHaveBeenCalledWith(expect.objectContaining({localPrintedOnly:true,mode:'printed'}));expect(m.documentOcr).not.toHaveBeenCalled();
});

it('disabled local OCR does not even check document billing or upload a photo',async()=>{vi.stubEnv('GEMINI_DOCUMENT_OCR_ENABLED','false');const r=await POST(request(false,'handwritten'));expect(r.status).toBe(503);expect(m.documentPreflight).not.toHaveBeenCalled();expect(m.upload).not.toHaveBeenCalled()});

it('operator free-pool confirmation gate blocks billing and storage',async()=>{vi.stubEnv('GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED','false');vi.stubEnv('GEMINI_DOCUMENT_OCR_STUDENT_PERMISSION_VERIFIED','true');const r=await POST(request(false,'handwritten'));expect(r.status).toBe(503);expect(m.documentPreflight).not.toHaveBeenCalled();expect(m.upload).not.toHaveBeenCalled()});
it('requires explicit image disclosure consent before billing, storage or provider',async()=>{const r=await POST(request(false,'handwritten',false));expect(r.status).toBe(400);expect((await r.json()).code).toBe('SCAN_CONSENT');expect(m.documentPreflight).not.toHaveBeenCalled();expect(m.documentOcr).not.toHaveBeenCalled();expect(m.upload).not.toHaveBeenCalled()});
it('rejects unverified scan type/language before billing, storage or image call',async()=>{vi.stubEnv('GEMINI_DOCUMENT_OCR_ALLOWED_SCANS','diagram:en');const r=await POST(request(false,'handwritten'));expect(r.status).toBe(503);expect((await r.json()).code).toBe('SCAN_DOCUMENT_UNSUPPORTED');expect(m.documentPreflight).not.toHaveBeenCalled()});

it('distinguishes a truncated model response from illegible handwriting without saving or charging',async()=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 try{
  m.meterDocument.mockRejectedValueOnce({status:503,details:{reason:'OUTPUT_LIMIT',raw:'do not disclose'}});
  const response=await POST(request(false,'handwritten')),result=await response.json();
  expect(response.status).toBe(503);expect(result.code).toBe('SCAN_DOCUMENT_OUTPUT_LIMIT');expect(result.error).toContain('smaller section');
  expect(warn).toHaveBeenCalledWith('Document OCR failed',{reference:result.reference,status:503,reason:'OUTPUT_LIMIT'});
  expect(m.upload).not.toHaveBeenCalled();expect(m.credits).not.toHaveBeenCalled();expect(JSON.stringify(result)).not.toContain('do not disclose');
 }finally{warn.mockRestore()}
});
it('logs provider HTTP status internally without passing the provider payload to students',async()=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
 try{
  m.meterDocument.mockRejectedValueOnce({status:503,details:{reason:'PROVIDER_HTTP_ERROR',providerStatus:403,raw:'do not disclose'}});
  const response=await POST(request(false,'handwritten')),result=await response.json();
  expect(response.status).toBe(503);expect(result.code).toBe('SCAN_DOCUMENT_OCR');
  expect(warn).toHaveBeenCalledWith('Document OCR failed',{reference:result.reference,status:503,reason:'PROVIDER_HTTP_ERROR',providerStatus:403});
  expect(result).not.toHaveProperty('providerStatus');expect(result.error).not.toContain('403');expect(JSON.stringify(result)).not.toContain('do not disclose');
  expect(m.upload).not.toHaveBeenCalled();expect(m.credits).not.toHaveBeenCalled();
 }finally{warn.mockRestore()}
});
