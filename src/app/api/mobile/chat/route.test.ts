// @vitest-environment node
import {NextRequest} from 'next/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const id='00000000-0000-4000-8000-000000000001';
const state=vi.hoisted(()=>({allowed:true,sent:[] as unknown[],filters:[] as any[]}));
vi.mock('@/lib/supabase/mobile-context',()=>({authenticateMobile:async()=>({user:{id:'owner',is_anonymous:false},client:{from:(table:string)=>{
 const q:any={select:()=>q,eq:(key:string,value:unknown)=>{if(table==='subjects')state.filters.push([key,value]);return q},contains:(key:string,value:unknown)=>{state.filters.push([key,value]);return q},single:async()=>({data:{role:'student',is_profile_complete:true,ai_onboarding_complete:true,board:'BISE_LHR',grade_level:'GRADE_9',education_level:'school',sponsored_institution_name:null},error:null}),maybeSingle:async()=>({data:state.allowed?{id,name:'Physics'}:null,error:null})};return q;
 }}}),inMobileContext:async(_c:unknown,run:()=>Promise<Response>)=>run(),mobileJson:(x:unknown,status=200)=>Response.json(x,{status})}));
vi.mock('@/lib/auth/resolveMembershipRedirect',()=>({resolveMembershipRedirect:async()=>({institutionType:null})}));
vi.mock('@/lib/supabase/student-profile-completion',()=>({getStudentCompletionState:async()=>({status:'complete'})}));
vi.mock('@/app/api/ai/chat/route',()=>({POST:async(req:Request)=>{state.sent.push(await req.json());return new Response('answer',{headers:{'Content-Type':'text/plain'}})}}));
import {POST} from './route';
const req=(body:unknown)=>new NextRequest('https://study.invalid/api/mobile/chat',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify(body)});
beforeEach(()=>{state.allowed=true;state.sent=[];state.filters=[]});
describe('Exact native Tutor subject scope',()=>{
 it('keeps no-subject chat unchanged and cannot select metering source',async()=>{expect((await POST(req({message:'Hi',history:[],source:'side_chat'}))).status).toBe(200);expect(state.sent).toEqual([{message:'Hi',history:[],source:'ai_tutor'}]);expect(state.filters).toEqual([]);});
 it('only active grade/board subject delegates verified ID and name',async()=>{expect((await POST(req({message:'Help',history:[],subjectId:id,subject:'Forged'}))).status).toBe(200);expect(state.filters).toEqual([['id',id],['is_active',true],['grade_levels',['GRADE_9']],['boards',['BISE_LHR']]]);expect(state.sent).toEqual([{message:'Help',history:[],source:'ai_tutor',subjectId:id,subject:'Physics'}]);});
 it('rejects inaccessible or invalid subject with no provider call',async()=>{state.allowed=false;expect((await POST(req({message:'Help',history:[],subjectId:id}))).status).toBe(403);expect((await POST(req({message:'Help',history:[],subjectId:'bad'}))).status).toBe(400);expect(state.sent).toEqual([]);});
});
