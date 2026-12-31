// @vitest-environment node
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import sharp from 'sharp';
const m=vi.hoisted(()=>({budget:vi.fn()}));
vi.mock('@/lib/rate-limit',()=>({checkProviderDailyLimit:m.budget}));
vi.mock('@/lib/ai/gateway',()=>({GatewayError:class extends Error{constructor(message:string,public status:number){super(message)}}}));
const readFixture={text:'F = ma',summary:'Newton second law',providerUsed:'gemini-flash-lite',modelUsed:'gemini-3.5-flash-lite',usage:{promptTokenCount:900,candidatesTokenCount:100,thoughtsTokenCount:20,totalTokenCount:1020}};
let testImage:Buffer;
beforeEach(async()=>{
 vi.resetModules();vi.clearAllMocks();
 vi.stubEnv('AI_GATEWAY_URL','http://private-gateway:8787');vi.stubEnv('AI_GATEWAY_SECRET','fixture-secret');vi.stubEnv('GEMINI_DOCUMENT_OCR_ENABLED','true');vi.stubEnv('GEMINI_DOCUMENT_OCR_STUDENT_PERMISSION_VERIFIED','true');
 m.budget.mockResolvedValue({success:true});testImage=await sharp({create:{width:1700,height:1600,channels:3,background:'white'}}).png().toBuffer();
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()});
const binding={keyNumber:2,keySha256:'a'.repeat(64)};
const options=()=>({imageBuffer:testImage,binding,documentType:'handwritten' as const,language:'en' as const,includeSummary:true});
it('actual adapter re-encodes a synthetic image as bounded JPEG and calls only dedicated gateway route',async()=>{
 const fetchMock=vi.fn().mockImplementation(async(_url:string,init:RequestInit)=>{
  const b=JSON.parse(String(init.body)),metadata=await sharp(Buffer.from(b.imageBase64,'base64')).metadata();
  expect(metadata.format).toBe('jpeg');expect(metadata.width).toBeLessThanOrEqual(1536);expect(metadata.height).toBeLessThanOrEqual(1536);expect(metadata.exif).toBeUndefined();
  expect(init.headers).toMatchObject({Authorization:'Bearer fixture-secret'});expect(init.redirect).toBe('error');expect(b).toMatchObject({documentType:'handwritten',language:'en',includeSummary:true,mimeType:'image/jpeg',binding});
  return Response.json(readFixture);
 });
 vi.stubGlobal('fetch',fetchMock);
 const {performMeteredDocumentOcr}=await import('./index');
 expect(await performMeteredDocumentOcr(options())).toEqual(readFixture);
 expect(m.budget).toHaveBeenCalledExactlyOnceWith('gemini');expect(fetchMock).toHaveBeenCalledExactlyOnceWith('http://private-gateway:8787/document-scan-metered',expect.anything());
});
it('fails closed before quota or gateway when permission verification is off',async()=>{
 vi.stubEnv('GEMINI_DOCUMENT_OCR_STUDENT_PERMISSION_VERIFIED','false');const fetchMock=vi.fn();vi.stubGlobal('fetch',fetchMock);
 const {performMeteredDocumentOcr}=await import('./index');await expect(performMeteredDocumentOcr(options())).rejects.toMatchObject({status:503});
 expect(fetchMock).not.toHaveBeenCalled();expect(m.budget).not.toHaveBeenCalled();
});
it('does not call the gateway for invalid image or exhausted budget',async()=>{
 const fetchMock=vi.fn();vi.stubGlobal('fetch',fetchMock);
 const {performMeteredDocumentOcr}=await import('./index');await expect(performMeteredDocumentOcr({...options(),imageBuffer:Buffer.from('invalid')})).rejects.toMatchObject({status:400});
 expect(m.budget).not.toHaveBeenCalled();m.budget.mockResolvedValueOnce({success:false});await expect(performMeteredDocumentOcr(options())).rejects.toMatchObject({status:429});expect(fetchMock).not.toHaveBeenCalled();
});
it('never retries provider errors or falls through to old document scan',async()=>{
 const fetchMock=vi.fn().mockResolvedValue(new Response('error',{status:502}));vi.stubGlobal('fetch',fetchMock);
 const {performMeteredDocumentOcr}=await import('./index');await expect(performMeteredDocumentOcr(options())).rejects.toMatchObject({status:503});expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('keeps provider 429 without trying another configured key',async()=>{const f=vi.fn().mockResolvedValue(new Response('quota',{status:429}));vi.stubGlobal('fetch',f);const {performMeteredDocumentOcr}=await import('./index');await expect(performMeteredDocumentOcr(options())).rejects.toMatchObject({status:429});expect(f).toHaveBeenCalledTimes(1)});
