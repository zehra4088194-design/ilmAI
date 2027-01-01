// @vitest-environment node
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {NextRequest} from 'next/server';
const uid='00000000-0000-4000-8000-000000000001',cid='00000000-0000-4000-8000-000000000002',attempt='00000000-0000-4000-8000-000000000003';
const state=vi.hoisted(()=>({user:true,service:vi.fn(async()=>({data:{verified:true},error:null})),cert:vi.fn(async()=>({data:null,error:null}))}));
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:async()=>true}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:state.user?{id:uid}:null},error:null})},from:()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{role:'student'},error:null})};return q;},rpc:state.cert})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc:state.service})}));
vi.mock('@/lib/gamification/checkAchievements',()=>({checkAndAwardAchievements:async()=>null}));
vi.mock('@/lib/competitions/certificate',()=>({generateCompetitionCertificatePdf:async()=>new Uint8Array([37,80,68,70,45])}));
import {POST as start} from './start/route';
import {POST as complete} from './complete/route';
import {GET as certificate} from './certificate/route';
import {validateFinalCertificate} from '@/lib/mobile-competition-final-certificate';
const params={params:Promise.resolve({id:cid})};
const req=(path:string,body?:unknown)=>new NextRequest('https://study.invalid'+path,{method:body===undefined?'GET':'POST',...(body===undefined?{}:{headers:{'content-type':'application/json'},body:JSON.stringify(body)})});
beforeEach(()=>{state.user=true;state.service.mockReset();state.service.mockResolvedValue({data:{verified:true},error:null});state.cert.mockReset();state.cert.mockResolvedValue({data:null,error:null});});
describe('verified official competition routes',()=>{
 it('old clients cannot fetch a question key or start a verified attempt',async()=>{expect((await start(req('/start',{}),params)).status).toBe(409);expect(state.service).not.toHaveBeenCalled();});
 it('authenticated start uses only actor and competition UUID',async()=>{expect((await start(req('/start?verified=1',{}),params)).status).toBe(200);expect(state.service).toHaveBeenCalledWith('competition_verified_start',{p_actor:uid,p_id:cid});});
 it('client-supplied score/time is rejected; exact choice map submitted to server',async()=>{expect((await complete(req('/complete',{score:100,correctCount:10,timeSpent:0}),params)).status).toBe(400);expect(state.service).not.toHaveBeenCalled();const r=await complete(req('/complete',{attemptId:attempt,answers:{x:'a'}}),params);expect(r.status).toBe(200);expect(state.service).toHaveBeenCalledWith('competition_verified_complete',{p_actor:uid,p_id:cid,p_attempt:attempt,p_answers:{x:'a'}});});
 it('historical or unfinalized certificate does not generate a PDF',async()=>{const r=await certificate(req('/certificate'),params);expect(r.status).toBe(409);expect(state.cert).toHaveBeenCalledWith('competition_certificate_finalized_for_me',{p_competition_id:cid});});
 it('strict certificate proof binds owner, rank, score, and final timestamps',()=>{
  const proof={version:'verified-competition-final-v1',competitionId:cid,ownerId:uid,studentName:'A Student',competitionTitle:'Daily Challenge',competitionType:'daily',startsAt:'2026-01-01T00:00:00Z',endsAt:'2026-01-01T00:10:00Z',completedAt:'2026-01-01T00:05:00Z',finalizedAt:'2026-01-01T00:11:00Z',rank:1,participants:2,percentile:50,score:80,maxScore:100,proof:'server_scored_and_frozen'};
  expect(validateFinalCertificate(proof,uid,cid,Date.parse('2026-01-01T00:12:00Z'))).not.toBeNull();
  for(const q of [{...proof,ownerId:cid},{...proof,rank:3},{...proof,score:110},{...proof,percentile:0},{...proof,finalizedAt:proof.completedAt}])expect(validateFinalCertificate(q,uid,cid,Date.parse('2026-01-01T00:12:00Z'))).toBeNull();
 });
});
