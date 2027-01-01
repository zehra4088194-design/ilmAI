// @vitest-environment node
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
const org='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002',user='00000000-0000-4000-8000-000000000003';
const s=vi.hoisted(()=>({allow:true,permission:true,published:true,recipient:'guardian@example.invalid',active:true,marks:80,pdf:vi.fn(async()=>Buffer.from('%PDF-fixture')),send:vi.fn(async(..._a:any[])=>({}))}));
vi.mock('@/lib/supabase/mobile-context',()=>({authenticateMobile:async()=>({user:{id:user}}),inMobileContext:async(_m:any,f:any)=>f(),mobileJson:(d:any,status=200)=>Response.json(d,{status})}));
vi.mock('@/lib/mobile/institution-management',()=>({managementContext:async(_kind:string,requested:string)=>s.allow&&requested===org?{kind:'school',user:{id:user},c:{organization:{name:'Synthetic School'}},auth:{from:(table:string)=>{const q:any={select:()=>q,eq:()=>q,not:()=>q,order:async()=>({data:[{guardian_id:'parent-id',profiles:{email:s.recipient}}]}),limit:async()=>({data:s.active?[{id:'active'}]:[]}),maybeSingle:async()=>({data:table==='school_report_cards'&&s.published?{id,student_id:'student',published_at:'2027-01-01',summary:{subjects:[]},percentage:s.marks,profiles:{full_name:'Fixture Student'},school_exams:{name:'Fixture Exam'}}:null})};return q;}}}:null}));
vi.mock('@/lib/school-erp/access',()=>({hasSchoolPermission:()=>s.permission}));
vi.mock('@/lib/school-erp/report-card-pdf',()=>({generateReportCardPdf:s.pdf}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:async()=>({success:true})}));
vi.mock('@/lib/email/send',()=>({isEmailConfigured:()=>true,sendEmail:s.send}));
import {GET,POST} from './route';
const get=(mode:string,requested=org)=>GET(new Request('https://study.invalid/api/mobile/institution-report-card?org='+requested+'&id='+id+'&mode='+mode));
const post=(p:any)=>POST(new Request('https://study.invalid/api/mobile/institution-report-card',{method:'POST',body:JSON.stringify(p)}));
beforeEach(()=>{vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','disposable-report-test-key');Object.assign(s,{allow:true,permission:true,published:true,recipient:'guardian@example.invalid',active:true,marks:80});s.pdf.mockClear();s.send.mockClear();});
afterEach(()=>vi.unstubAllEnvs());
describe('published report card native exact scope and explicit guardian email',()=>{
 it('rejects foreign org or unpublished card without rendering or sending',async()=>{expect((await get('pdf',id)).status).toBe(404);s.published=false;expect((await get('pdf')).status).toBe(404);expect(s.pdf).not.toHaveBeenCalled();expect(s.send).not.toHaveBeenCalled();});
 it('private published PDF does not invoke email',async()=>{const r=await get('pdf');expect(r.status).toBe(200);expect(r.headers.get('cache-control')).toBe('private, no-store');expect(await r.text()).toBe('%PDF-fixture');expect(s.send).not.toHaveBeenCalled();});
 it('preview no send; reject no confirm, edited recipient, changed card or inactive guardian',async()=>{const p=await (await get('email-preview')).json();expect(p.recipient).toBe(s.recipient);expect(s.send).not.toHaveBeenCalled();const b={org,id,recipient:p.recipient,proof:p.proof,confirmed:true};expect((await post({...b,confirmed:false})).status).toBe(400);expect((await post({...b,recipient:'changed@example.invalid'})).status).toBe(409);s.marks=90;expect((await post(b)).status).toBe(409);s.marks=80;s.active=false;expect((await post(b)).status).toBe(409);expect(s.send).not.toHaveBeenCalled();s.active=true;s.permission=false;expect((await get('email-preview')).status).toBe(404);});
 it('mock-only exact preview-confirm invokes one scoped attachment email',async()=>{const p=await (await get('email-preview')).json();expect((await post({org,id,recipient:p.recipient,proof:p.proof,confirmed:true})).status).toBe(200);expect(s.send).toHaveBeenCalledTimes(1);expect(s.send).toHaveBeenCalledWith(expect.objectContaining({to:p.recipient,subject:p.subject,text:p.text,attachments:[expect.objectContaining({filename:p.attachment,content:Buffer.from('%PDF-fixture')})]}));});
});
