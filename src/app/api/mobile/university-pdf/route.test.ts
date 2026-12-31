// @vitest-environment node
import {NextRequest} from 'next/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({role:'student',education:'university',complete:true,seen:[] as unknown[]}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(data:unknown,status=200)=>Response.json(data,{status}),authenticateMobile:async()=>({user:{id:'owner',is_anonymous:false},client:{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:state.role,education_level:state.education},error:null})})})})}}),inMobileContext:async(_c:unknown,run:()=>Promise<Response>)=>run()}));
vi.mock('@/lib/supabase/student-profile-completion',()=>({getStudentCompletionState:async()=>({status:state.complete?'complete':'required'})}));
vi.mock('@/app/api/ai/pdf-summarizer/route',()=>({POST:async(req:Request)=>{const form=await req.formData();const f=form.get('file');state.seen.push(f instanceof File?{name:f.name,type:f.type,content:await f.text()}:null);return Response.json({ok:true})}}));
import {POST} from './route';
function req(content='%PDF-1.7 test',consent=true,extra:Record<string,string>={}){const form=new FormData();form.set('file',new File([content],'private-name.pdf',{type:'application/pdf'}));if(consent)form.set('consent','true');return new NextRequest('https://study.invalid/api/mobile/university-pdf',{method:'POST',body:form,headers:{Authorization:'Bearer owner','Content-Length':'1024',...extra}});}
beforeEach(()=>{state.role='student';state.education='university';state.complete=true;state.seen=[]});
describe('Native PDF uploader validates consent, role and file format',()=>{
 it('delegates only consented actual PDF with safe filename',async()=>{expect((await POST(req())).status).toBe(200);expect(state.seen).toEqual([{name:'study-document.pdf',type:'application/pdf',content:'%PDF-1.7 test'}]);});
 it('rejects missing consent, invalid magic, role, cookie, excessive size',async()=>{expect((await POST(req('%PDF-1.7',false))).status).toBe(400);expect((await POST(req('<html>'))).status).toBe(415);expect((await POST(req('%PDF-1.7',true,{cookie:'a=1'}))).status).toBe(401);expect((await POST(req('%PDF-1.7',true,{'Content-Length':'30000000'}))).status).toBe(413);state.education='school';expect((await POST(req())).status).toBe(403);expect(state.seen).toEqual([]);});
});
