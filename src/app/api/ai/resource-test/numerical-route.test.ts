// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const f=vi.hoisted(()=>({bank:vi.fn(),fileLimit:vi.fn(),resource:vi.fn()}));
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:async()=>true}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'student'}}})}})}));
vi.mock('@/lib/wallet/metering-context',()=>({meteredRoute:(_name:string,handler:any)=>handler}));
vi.mock('@/lib/rate-limit',()=>({checkFileTestLimit:f.fileLimit,checkAiMessageLimit:vi.fn(),consumeAiCredits:vi.fn()}));
vi.mock('@/lib/resources/server',()=>({getProtectedResource:f.resource,fetchResourceContext:vi.fn()}));
vi.mock('@/lib/resources/saved-bank',async importOriginal=>{
 const actual=await importOriginal<typeof import('@/lib/resources/saved-bank')>();return {...actual,savedResourceBank:f.bank};
});
import {POST as analyze} from './analyze/route';
import {POST as generate} from './generate/route';
const q=(stem:string)=>({q:stem,marks:5,keyPoints:[],modelAnswer:'Verified answer',guide:''});
const req=(counts?:any)=>new NextRequest('http://localhost/api/ai/resource-test',{method:'POST',body:JSON.stringify({id:'resource',kind:'library',...(counts?{counts}:{})})});
beforeEach(()=>{f.bank.mockReset().mockResolvedValue({mcqs:[],shortQs:[],longQs:[q('A real long question')],numericalQs:[q('Saved numerical exercise A'),q('Saved numerical exercise B')]});f.fileLimit.mockReset().mockResolvedValue({success:true});f.resource.mockReset().mockResolvedValue({tier:'PRO',title:'Verified Resource',contentSection:'numericals'});});
describe('Library file test numericals',()=>{
 it('offers separate numerical counts and generates saved numerical-only tests with numerical labels',async()=>{
  const res=await analyze(req());expect(res.status).toBe(200);
  expect((await res.json()).data.available).toEqual({mcq:0,short:0,long:1,numerical:2});
  const g=await generate(req({mcq:0,short:0,long:0,numerical:2}));expect(g.status).toBe(200);
  const {data}=await g.json();expect(data.paper.longQs).toHaveLength(2);expect(data.paper.longQs.every((item:any)=>item.chapterQuestionType==='numerical')).toBe(true);
  expect(f.fileLimit).toHaveBeenCalledTimes(1);
 });
 it('does not count numericals as long or charge a quota for shortage; MCQ-only remains MCQ-only',async()=>{
  const g=await generate(req({mcq:0,short:0,long:2,numerical:0}));expect(g.status).toBe(409);expect((await g.json()).shortages.long).toBe(1);
  expect(f.fileLimit).not.toHaveBeenCalled();
  f.resource.mockResolvedValue({tier:'PRO',title:'MCQ file',contentSection:'mcq'});
  const res=await analyze(req());expect((await res.json()).data.available.numerical).toBe(0);
  expect((await generate(req({mcq:0,short:0,long:0,numerical:2}))).status).toBe(400);
 });
});
