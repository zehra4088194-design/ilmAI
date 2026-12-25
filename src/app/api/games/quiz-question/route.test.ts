// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const f=vi.hoisted(()=>({tables:{} as Record<string,any[]>,mapped:new Set<string>(),flags:true,pages:0}));
vi.mock('@/lib/syllabus/legacy-access',()=>({legacyQuestionAccessAllowed:async()=>f.flags}));
vi.mock('@/lib/curriculum/current-edition-server',()=>({currentPunjabChapterIds:async()=>f.mapped}));
vi.mock('@/lib/platform-settings/server',()=>({getPlatformSettings:async()=>({})}));
vi.mock('@/lib/platform-settings/shared',()=>({getPlanFromSettings:()=>({access:{games:true}})}));
function query(table:string){
 let rows=[...(f.tables[table]||[])];
 const q:any={select:()=>q,eq:(k:string,v:unknown)=>{rows=rows.filter(r=>r[k]===v);return q},is:()=>q,in:(k:string,v:any[])=>{rows=rows.filter(r=>v.includes(r[k]));return q},contains:(k:string,v:any[])=>{rows=rows.filter(r=>v.every(x=>r[k]?.includes(x)));return q},not:()=>q,order:()=>q,range:(a:number,b:number)=>{f.pages++;return Promise.resolve({data:rows.slice(a,b+1),error:null})},maybeSingle:async()=>({data:rows[0],error:null}),then:(resolve:any,reject:any)=>Promise.resolve({data:rows,error:null}).then(resolve,reject)};return q;
}
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'user'}}})},from:query})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:query})}));
import { GET } from './route';
beforeEach(()=>{f.flags=true;f.pages=0;f.mapped=new Set(['neutral','shared']);f.tables={
 profiles:[{id:'user',board:'BISE_RWP',grade_level:'GRADE_9',subscription_tier:'PRO'}],
 subjects:[{id:'bio',boards:['BISE_RWP'],grade_levels:['GRADE_9'],is_active:true,is_optional:false}],
 chapters:[{id:'neutral',subject_id:'bio',boards:[],grade_levels:['GRADE_9'],is_active:true},{id:'shared',subject_id:'bio',boards:['BISE_LHR'],grade_levels:['GRADE_9'],is_active:true},{id:'old',subject_id:'bio',boards:['BISE_RWP'],grade_levels:['GRADE_9'],is_active:true}],
 questions:[...Array.from({length:510},(_,i)=>({id:'valid'+i,subject_id:'bio',chapter_id:i===509?'neutral':'shared',text:'Question '+i,options:['Co','CO','C','O'],correct_answer:1,is_verified:true,type:'MCQ'})),{id:'old',subject_id:'bio',chapter_id:'old',text:'Old edition',options:['one','two','three','four'],correct_answer:0,is_verified:true,type:'MCQ'}]
}});
describe('game quiz canonical current scope',()=>{
 it('includes neutral/current shared Punjab chapters, pages beyond 500, and respects formula case',async()=>{
  const random=vi.spyOn(Math,'random').mockReturnValue(.999999);
  try{const res=await GET(new NextRequest('http://localhost/api/games/quiz-question'));expect(res.status).toBe(200);expect((await res.json()).question.id).toBe('valid509');expect(f.pages).toBeGreaterThanOrEqual(2);}finally{random.mockRestore();}
 });
 it('keeps full bank disabled when legacy access is off',async()=>{f.flags=false;expect((await GET(new NextRequest('http://localhost/api/games/quiz-question'))).status).toBe(409)});
});
