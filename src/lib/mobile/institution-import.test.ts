// @vitest-environment node
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
const org='00000000-0000-4000-8000-000000000001',owner='00000000-0000-4000-8000-000000000002';
const s=vi.hoisted(()=>({allowed:true,known:['existing@example.invalid'],importer:vi.fn(async(..._args:any[])=>({success:true,created:1,updated:1,failed:0,message:'Done',errors:[],credentials:[]}))}));
vi.mock('./institution-management',()=>({managementContext:async()=>s.allowed?{kind:'school',user:{id:owner},c:{membership:{member_role:'owner'}},auth:{from:()=>{const q:any={select:()=>q,eq:()=>q,in:async()=>({data:[],error:null})};return q;}}}:null}));
vi.mock('@/lib/supabase/server',()=>({createAdminClient:async()=>({from:()=>{const q:any={select:()=>q,in:async(_k:string,emails:string[])=>({data:s.known.filter(e=>emails.includes(e)).map(email=>({email})),error:null})};return q;}})}));
vi.mock('@/lib/school-erp/import-actions',()=>({importSchoolStudents:s.importer,importSchoolStaff:s.importer}));
vi.mock('@/lib/college-erp/import-actions',()=>({importCollegeStudents:s.importer,importCollegeStaff:s.importer}));
import {mobileInstitutionImport,strictCsv,validateImportRows} from './institution-import';
import {importBodyHash,makeImportProof,verifyImportProof} from './institution-import-proof';
const base={kind:'school',org,mode:'staff',csv:'full_name,email,role,employee_code\nExisting,existing@example.invalid,teacher,E1\nNew,new@example.invalid,staff,E2'};
const call=(body:any)=>mobileInstitutionImport(new Request('https://study.invalid/api/mobile/institution-import',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
beforeEach(()=>{vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY','disposable-test-signing-key');s.allowed=true;s.known=['existing@example.invalid'];s.importer.mockClear();});
afterEach(()=>vi.unstubAllEnvs());
describe('native bulk preview and exact invite proof',()=>{
 it('rejects malformed CSV, unknown headers, duplicate rows and overbroad admin role',()=>{
  for(const raw of ['full_name,email\n"Bad,a@example.invalid','full_name,email,extra\nA,a@example.invalid,b','full_name,email\nA,a@example.invalid,extra'])expect(()=>strictCsv(raw,'staff')).toThrow();
  expect(validateImportRows([{full_name:'A',employee_code:'E1',role:'admin'},{full_name:'B',employee_code:'E1',role:'staff'}],'staff','admin').length).toBeGreaterThanOrEqual(2);
 });
 it('preview lists exact new external recipients and never invokes the importer',async()=>{
  const r=await call({...base,action:'preview'}),j=await r.json();
  expect(j.valid).toBe(true);expect(j.inviteRecipients).toEqual(['new@example.invalid']);expect(s.importer).not.toHaveBeenCalled();
 });
 it('requires same account, file, confirmation and exact recipients before writes',async()=>{
  const p=await (await call({...base,action:'preview'})).json();
  expect((await call({...base,action:'commit',proof:p.proof})).status).toBe(409);
  expect((await call({...base,csv:base.csv.replace('new@example.invalid','changed@example.invalid'),action:'commit',proof:p.proof,confirmed:true})).status).toBe(409);
  s.known=[];expect((await call({...base,action:'commit',proof:p.proof,confirmed:true})).status).toBe(409);
  expect(s.importer).not.toHaveBeenCalled();
  s.known=['existing@example.invalid'];
  expect((await call({...base,action:'commit',proof:p.proof,confirmed:true})).status).toBe(200);
  const form=s.importer.mock.calls[0]![1] as unknown as FormData;expect(form.get('nativeInviteRecipients')).toBe(JSON.stringify(['new@example.invalid']));expect(form.get('nativeImportProof')).toBe(p.proof);
  expect(s.importer.mock.calls[0]![2]).toBe(org);
 });
 it('inactive/foreign institution denies before any inviter and token cannot cross owner',async()=>{
  s.allowed=false;expect((await call({...base,action:'preview'})).status).toBe(403);expect(s.importer).not.toHaveBeenCalled();
  const hash=importBodyHash('school',org,'staff','csv','','',['a@example.invalid']);
  const proof=makeImportProof(owner,hash,100);expect(verifyImportProof(proof,owner,hash,100)).toBe(true);expect(verifyImportProof(proof,org,hash,100)).toBe(false);expect(verifyImportProof(proof,owner,hash,400000)).toBe(false);
 });
});
