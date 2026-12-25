// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  profile: vi.fn(), generate: vi.fn(), quota: vi.fn(), aiQuota: vi.fn(), charge: vi.fn(), wallet: vi.fn(), gateway: vi.fn(), history: vi.fn(),
}));
vi.mock('@/lib/syllabus/legacy-access', () => ({ legacyQuestionAccessAllowed: async () => true }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({
  auth:{ getUser: async () => ({ data:{ user:{id:'student'} } }) },
  from:()=>({ select:()=>({ eq:()=>({single:mocks.profile}) }) }),
}) }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({from:()=>({insert:mocks.history})}) }));
vi.mock('@/lib/wallet/metering-context', () => ({ withWalletActor: mocks.wallet }));
vi.mock('@/lib/ai/gateway', () => ({ gatewayChat: mocks.gateway }));
vi.mock('@/lib/platform-settings/server', () => ({ resolveAiRoutingProvider: async()=> 'groq' }));
vi.mock('@/lib/rate-limit', () => ({ checkQuizLimit:mocks.quota, checkAiMessageLimit:mocks.aiQuota, consumeAiCredits:mocks.charge }));
vi.mock('@/lib/tests/source-full-test', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/tests/source-full-test')>(),
  generateSourceFullTest: mocks.generate,
}));
import { POST } from './route';
import { StudentChapterScopeError } from '@/lib/tests/student-chapter-scope';

const req = (extra: Record<string, unknown> = {}) => new NextRequest('http://localhost/api/ai/full-test',{
  method:'POST',body:JSON.stringify({subjectId:'math',chapterId:null,mcqCount:1,shortCount:1,longCount:0,...extra}),
});
const paper = {title:'Verified Maths',totalMarks:3,timeAllowed:15,mcqs:[{q:'Question',opts:['A','B','C','D'],correct:0,exp:'Source'}],shortQs:[{q:'Written',marks:2,keyPoints:[],modelAnswer:'Verified'}],longQs:[],source:'verified-question-bank'};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.profile.mockResolvedValue({data:{subscription_tier:'FREE',board:'BISE_LHR',grade_level:'GRADE_12'},error:null});
  mocks.generate.mockResolvedValue(paper);
  mocks.quota.mockResolvedValue({success:true});
  mocks.history.mockResolvedValue({error:null});
});
describe('learner school full test route', () => {
 it('uses the stored learner profile and verified source bank, never AI credits/provider, even with crafted client class',async()=>{
   const res=await POST(req({className:'A Level',boardName:'Wrong board',provider:'anything'}));
   expect(res.status).toBe(200);
   expect(await res.json()).toMatchObject({data:paper,providerUsed:'verified-question-bank'});
   expect(mocks.generate).toHaveBeenCalledWith('math',null,expect.objectContaining({grade_level:'GRADE_12',board:'BISE_LHR'}),{mcq:1,short:1,long:0});
   expect(mocks.quota).toHaveBeenCalledWith('student','FREE');
   expect(mocks.history).toHaveBeenCalledOnce();
   expect(mocks.charge).not.toHaveBeenCalled(); expect(mocks.wallet).not.toHaveBeenCalled(); expect(mocks.gateway).not.toHaveBeenCalled();
 });
 it('does not charge or consume test allowance when source questions are missing or input is invalid',async()=>{
   mocks.generate.mockRejectedValueOnce(new StudentChapterScopeError('Not enough source questions',409));
   expect((await POST(req())).status).toBe(409);
   expect((await POST(req({mcqCount:-1}))).status).toBe(400);
   expect(mocks.quota).not.toHaveBeenCalled(); expect(mocks.history).not.toHaveBeenCalled(); expect(mocks.gateway).not.toHaveBeenCalled();
 });
 it('honors the daily plan test allowance rather than silently inventing a replacement test',async()=>{
   mocks.quota.mockResolvedValueOnce({success:false});
   expect((await POST(req())).status).toBe(429);
   expect(mocks.history).not.toHaveBeenCalled();
   expect(mocks.gateway).not.toHaveBeenCalled();
 });
});
