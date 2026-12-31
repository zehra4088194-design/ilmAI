// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const f=vi.hoisted(()=>({auth:vi.fn(),from:vi.fn(),settings:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:f.auth},from:f.from})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:f.settings})}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(d:unknown,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'private, no-store'}})}));
import {mobileParentProgress} from './mobile-parent-progress';

const linkId='10000000-0000-4000-8000-000000000001', parentId='20000000-0000-4000-8000-000000000002', childId='30000000-0000-4000-8000-000000000003';
const subjectId='40000000-0000-4000-8000-000000000004';
const relation={id:linkId,parent_id:parentId,student_id:childId,status:'approved'};
const child={id:childId,role:'student',full_name:'Learner',grade_level:'GRADE_9',board:'PUNJAB',subscription_tier:'PRO'};
function req(extra=''){return new NextRequest('https://study.invalid/api/mobile/action/family-progress?linkId='+linkId+extra);}
let role='parent', link:any, learner:any, settingsValue:any, reads:Array<{table:string,filters:Record<string,unknown>,columns:string}>, tables:Record<string,any>, linkCalls:number, revokeAt:number;
function query(table:string){
  const filters:Record<string,unknown>={};let columns='';
  const resolve=()=>{
    reads.push({table,filters:{...filters},columns});
    if(table==='profiles')return {data:filters.id===parentId?{id:parentId,role}:learner,error:null};
    if(table==='parent_student_links')return {data:++linkCalls>=revokeAt?null:link,error:null};
    if(table==='platform_settings')return {data:{value:settingsValue},error:null};
    return tables[table]||{data:[],error:null};
  };
  const q={select:(c:string)=>{columns=c;return q;},eq:(k:string,v:unknown)=>{filters[k]=v;return q;},in:(k:string,v:unknown)=>{filters[k]=v;return q;},gte:(k:string,v:unknown)=>{filters['gte:'+k]=v;return q;},lte:(k:string,v:unknown)=>{filters['lte:'+k]=v;return q;},order:()=>q,limit:(n:number)=>{filters.limit=n;return q;},maybeSingle:async()=>resolve(),then:(yes:(v:unknown)=>unknown)=>Promise.resolve(resolve()).then(yes)};
  return q;
}
beforeEach(()=>{
  vi.clearAllMocks();role='parent';link={...relation};learner={...child};reads=[];linkCalls=0;revokeAt=999;
  settingsValue={subscriptionPlans:{PRO:{access:{parentDashboard:true,parentReports:true}},FREE:{access:{parentDashboard:false,parentReports:false}}}};
  tables={
    quiz_sessions:{data:[{subject_id:subjectId,score:75,correct_count:3,incorrect_count:1,skipped_count:0}],count:201,error:null},
    study_sessions:{data:[{subject_id:subjectId,date:new Date().toISOString().slice(0,10),duration:3600,private_note:'Do not reveal'}],error:null},
    routine_tests:{data:[{status:'completed',score:80},{status:'upcoming',score:null},{status:'missed',score:null}],error:null},
    student_weekly_snapshots:{data:[{week_start:'2026-12-01',study_minutes:60,quizzes_completed:1,average_score:75,xp_earned:5}],error:null},
    subjects:{data:[{id:subjectId,name:'Physics'}],error:null},
    parent_weekly_reports:{data:[{week_start_date:'2026-12-01',summary:{study_minutes:60,quizzes_completed:1,xp_earned:5,student_id:childId,private_note:'Do not reveal'}}],error:null},
  };
  f.auth.mockResolvedValue({data:{user:{id:parentId,is_anonymous:false}},error:null});f.from.mockImplementation(query);f.settings.mockImplementation(query);
});
describe('native linked-parent progress',()=>{
  it('returns only aggregate completed quiz counters, scoped weekly records and exact privileged projections',async()=>{
    const r=await mobileParentProgress(req());expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toContain('no-store');
    const body=await r.json();expect(body.quizSummary).toEqual({recentCount:1,correct:3,incorrect:1,skipped:0,totalCompleted:201,limit:100});expect(body).not.toHaveProperty('quizzes');expect(body.reports).toEqual([{week_start_date:'2026-12-01',study_minutes:60,quizzes_completed:1,xp_earned:5}]);expect(JSON.stringify(body)).not.toContain(childId);
    expect(f.settings.mock.calls).toEqual([['platform_settings'],['quiz_sessions'],['study_sessions']]);expect(f.from.mock.calls).not.toContainEqual(['quiz_sessions']);
    expect(reads.filter(x=>x.table==='parent_student_links')).toHaveLength(3);
    expect(reads.find(x=>x.table==='quiz_sessions')).toMatchObject({filters:{user_id:childId,status:'COMPLETED',limit:100},columns:'subject_id,score,correct_count,incorrect_count,skipped_count'});
    expect(reads.find(x=>x.table==='parent_weekly_reports')?.filters).toEqual({parent_id:parentId,student_id:childId,limit:8});
    expect(body.analytics).toMatchObject({averageScore:75,accuracy:75,studyMinutes:60,studyRecords:1,studyTruncated:false,quizLimit:100,studyLimit:500,studyWindowDays:90,subjects:[{name:'Physics',quizCount:1,averageScore:75,accuracy:75,studyMinutes:60}],routineSummary:{scheduled:3,completed:1,pending:1,missed:1,other:0,averageScore:80,limit:100,truncated:false}});
    expect(JSON.stringify(body)).not.toContain(subjectId);
    expect(JSON.stringify(body)).not.toContain('Do not reveal');
    expect(reads.find(x=>x.table==='study_sessions')).toMatchObject({filters:{user_id:childId,limit:501},columns:'subject_id,date,duration'});
    expect(reads.find(x=>x.table==='routine_tests')).toMatchObject({filters:{student_id:childId,limit:101},columns:'status,score'});
    expect(f.from.mock.calls).not.toContainEqual(['study_sessions']);
    expect(f.settings.mock.calls).not.toContainEqual(['routine_tests']);
    expect(reads.every(x=>!x.columns.includes('*')&&!/phone|answer|email|password/.test(x.columns))).toBe(true);
  });
  it('rejects guests, unauthenticated sessions, other roles and caller-supplied child IDs',async()=>{
    expect((await mobileParentProgress(req('&studentId='+childId))).status).toBe(400);
    f.auth.mockResolvedValue({data:{user:{id:parentId,is_anonymous:true}}});expect((await mobileParentProgress(req())).status).toBe(401);
    f.auth.mockResolvedValue({data:{user:{id:parentId,is_anonymous:false}}});role='teacher';expect((await mobileParentProgress(req())).status).toBe(403);
    expect(f.settings).not.toHaveBeenCalled();expect(reads.some(x=>x.table==='quiz_sessions'||x.table==='study_sessions')).toBe(false);
  });
  it('rejects pending or foreign family links before reading child or plan',async()=>{
    link={...relation,status:'pending'};expect((await mobileParentProgress(req())).status).toBe(403);
    link={...relation,parent_id:childId};expect((await mobileParentProgress(req())).status).toBe(403);
    link=null;expect((await mobileParentProgress(req())).status).toBe(403);
    expect(reads.some(x=>x.table==='profiles'&&x.filters.id===childId)).toBe(false);expect(f.settings).not.toHaveBeenCalled();
  });
  it('does not read progress if the linked student plan is locked',async()=>{
    learner={...child,subscription_tier:'FREE'};const r=await mobileParentProgress(req());
    expect(await r.json()).toEqual({locked:true,reportsAvailable:false});expect(reads.some(x=>x.table==='quiz_sessions')).toBe(false);
    learner={...child,subscription_expires_at:'2000-01-01T00:00:00Z'};const expired=await mobileParentProgress(req());expect((await expired.json()).locked).toBe(true);
  });
  it('fails closed on missing plan settings or failed progress query',async()=>{
    settingsValue={};expect((await mobileParentProgress(req())).status).toBe(503);
    expect(reads.some(x=>x.table==='quiz_sessions')).toBe(false);
    settingsValue={subscriptionPlans:{PRO:{access:{parentDashboard:true,parentReports:true}}}};
    tables.quiz_sessions={data:null,error:{message:'db unavailable'}};expect((await mobileParentProgress(req())).status).toBe(503);
  });
  it('fails closed on failed study, routine, or catalog reads',async()=>{
    for(const table of ['study_sessions','routine_tests','subjects']){
      const saved=tables[table];tables[table]={data:null,error:{message:'private error'}};
      const r=await mobileParentProgress(req());expect(r.status).toBe(503);expect(await r.json()).not.toHaveProperty('analytics');tables[table]=saved;
    }
  });
  it('withholds reports when only progress is enabled, and withholds all data after link revocation',async()=>{
    settingsValue.subscriptionPlans.PRO.access.parentReports=false;
    const r=await mobileParentProgress(req());expect((await r.json()).reports).toEqual([]);
    expect(reads.some(x=>x.table==='parent_weekly_reports')).toBe(false);
    linkCalls=0;revokeAt=3;const revoked=await mobileParentProgress(req());expect(revoked.status).toBe(403);expect(await revoked.json()).not.toHaveProperty('quizSummary');
    linkCalls=0;revokeAt=2;reads=[];const earlier=await mobileParentProgress(req());expect(earlier.status).toBe(403);expect(reads.some(x=>x.table==='quiz_sessions')).toBe(false);
  });
});

