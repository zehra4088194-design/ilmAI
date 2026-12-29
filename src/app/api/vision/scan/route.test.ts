// @vitest-environment node
import {beforeEach,it,expect,vi} from 'vitest';
import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({upload:vi.fn(),insert:vi.fn(),update:vi.fn(),ocr:vi.fn(),chat:vi.fn(),credits:vi.fn(),preflight:vi.fn()}));
vi.mock('@/lib/wallet/metering-context',()=>({meteredRoute:(_name:string,handler:unknown)=>handler}));
vi.mock('@/lib/wallet/text-metering',()=>({assertUnitMeteringReady:m.preflight}));
vi.mock('@/lib/ai/gateway',()=>({gatewayChat:m.chat,MARKDOWN_ANSWER_FORMAT_INSTRUCTION:''}));
vi.mock('@/lib/ocr',()=>({performOcr:m.ocr,validateOcrFile:()=>({valid:true})}));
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
 vi.clearAllMocks();
 m.upload.mockResolvedValue({error:null});m.insert.mockResolvedValue({error:null});
 m.update.mockResolvedValue({error:null});m.ocr.mockResolvedValue({text:'Photosynthesis converts light energy.',provider:'local'});
 m.credits.mockResolvedValue({remaining:9});m.preflight.mockResolvedValue(undefined);
});
function request(extractOnly=true){
 const body=new FormData();body.set('file',new File(['image'],'page.png',{type:'image/png'}));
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
