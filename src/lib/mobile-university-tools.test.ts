// @vitest-environment node
import {NextRequest} from 'next/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({role:'student',education:'university',seen:[] as unknown[]}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(data:unknown,status=200)=>Response.json(data,{status})}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}},error:null})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{role:state.role,education_level:state.education},error:null})})})})})}));
vi.mock('@/app/api/ai/citation/route',()=>({POST:async(r:Request)=>{state.seen.push(await r.json());return Response.json({ok:true})}}));
vi.mock('@/app/api/ai/career-docs/route',()=>({POST:async()=>Response.json({ok:true})}));
vi.mock('@/app/api/ai/pdf-summarizer/route',()=>({POST:async()=>Response.json({ok:true})}));
vi.mock('@/app/api/ai/pharmapulse/route',()=>({POST:async()=>Response.json({ok:true})}));
import {mobileUniversityTool} from './mobile-university-tools';
const req=(body:unknown)=>new NextRequest('https://study.invalid/api/mobile/action/university-citation',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}});
beforeEach(()=>{state.role='student';state.education='university';state.seen=[]});
describe('Scoped university tools',()=>{
 it('validates exact citation input and delegates only permitted fields',async()=>{expect((await mobileUniversityTool(req({input:'DOI',style:'IEEE'}),'citation')).status).toBe(200);expect(state.seen).toEqual([{input:'DOI',style:'IEEE'}]);expect((await mobileUniversityTool(req({input:'DOI',style:'IEEE',provider:'evil'}),'citation')).status).toBe(400);});
 it('rejects non-university, staff, and patient-mode requests',async()=>{state.education='school';expect((await mobileUniversityTool(req({input:'DOI',style:'IEEE'}),'citation')).status).toBe(403);state.education='university';state.role='teacher';expect((await mobileUniversityTool(req({input:'DOI',style:'IEEE'}),'citation')).status).toBe(403);state.role='student';expect((await mobileUniversityTool(req({action:'drug',query:'sample',mode:'patient'}),'pharma')).status).toBe(400);});
});
