// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from 'vitest';
import { officialGuardianContacts,officialMembershipPhones,institutionDeliveryContacts } from './institution-contacts';
import { getMyProfile } from '@/lib/supabase/my-profile';
const f=vi.hoisted(()=>({createAdmin:vi.fn(),adminFrom:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createAdminClient:f.createAdmin}));
function q(data:any,error:any=null) {
 const t:any={select:vi.fn(()=>t),eq:vi.fn(()=>t),in:vi.fn(()=>t),then:(resolve:any)=>Promise.resolve({data,error}).then(resolve)};
 return t;
}
const ctx=(role:string,permissions:string[],status='active') => ({
 organization:{id:'org'},membership:{organization_id:'org',member_role:role,status},permissions
}) as any;
const links=[{student_id:'current',guardian_id:'guardian'},{student_id:'former',guardian_id:'former-guardian'}];
function client(phones:any[]=[],phoneError:any=null){
 return {
   from:vi.fn((table:string)=>table==='profiles'?q([{id:'guardian',full_name:'Guardian'}]):q([{student_id:'current'}])),
   rpc:vi.fn().mockResolvedValue({data:phones,error:phoneError}),
 };
}
beforeEach(()=>{
 vi.resetAllMocks();
 f.createAdmin.mockResolvedValue({from:f.adminFrom});
 f.adminFrom.mockImplementation(()=>q([{id:'guardian',full_name:'Guardian',phone:'synthetic',email:'secret@invalid'}]));
});
describe('strict request-authenticated phone projection',()=>{
 it('a broad administrative page permission alone never gives guardian phone',async()=>{
  const db=client();
  const result=await officialGuardianContacts(db as any,'school',ctx('admin',['attendance.manage']),'attendance',links);
  expect(result.get('guardian')).toEqual({id:'guardian',full_name:'Guardian',phone:null});
  expect(result.has('former-guardian')).toBe(false);
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith('get_institution_personal_phones',{p_context:'school',p_organization_id:'org',p_targets:['guardian']});
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('principal phone only comes from the request-bound authorized RPC, not service role',async()=>{
  const db=client([{id:'guardian',full_name:'Guardian',phone:'synthetic'}]);
  const result=await officialGuardianContacts(db as any,'school',ctx('owner',['attendance.manage']),'attendance',links);
  expect(result.get('guardian')).toEqual({id:'guardian',full_name:'Guardian',phone:'synthetic'});
  expect(result.has('former-guardian')).toBe(false);
  expect(db.from).toHaveBeenCalledWith('school_enrollments');
  expect(db.from.mock.results[0].value.eq).toHaveBeenCalledWith('organization_id','org');
  expect(db.from.mock.results[0].value.eq).toHaveBeenCalledWith('status','active');
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('teacher cannot retrieve guardian phone through fallback or broad attendance flag',async()=>{
  const db=client();
  expect(await officialGuardianContacts(db as any,'school',ctx('teacher',['attendance.manage']),'attendance',links)).toEqual(new Map());
  expect(db.rpc).not.toHaveBeenCalled();
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('teacher roster uses the RPC result only for actual scoped student ids',async()=>{
  const db=client([{id:'student',full_name:'Assigned',phone:'student-phone'},{id:'foreign',full_name:'Foreign',phone:'foreign-phone'}]);
  const result=await officialMembershipPhones(db as any,'school',ctx('teacher',['people.read']),[{profile_id:'student',status:'active'},{profile_id:'former',status:'left'}]);
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith('get_institution_personal_phones',{p_context:'school',p_organization_id:'org',p_targets:['student']});
  expect(result.get('student')?.phone).toBe('student-phone');
  expect(result.has('foreign')).toBe(false);
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('fail closed on missing migration or RPC error while preserving scoped names',async()=>{
  const db=client([], {message:'Unavailable'});
  const result=await officialMembershipPhones(db as any,'college',ctx('owner',['people.manage']),[{profile_id:'guardian',status:'active'}]);
  expect(result.get('guardian')).toEqual({id:'guardian',full_name:'Guardian',phone:null});
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('denies inactive organization context before any lookup',async()=>{
  const db=client();
  expect(await officialMembershipPhones(db as any,'school',ctx('owner',['people.manage'],'suspended'),[{profile_id:'guardian',status:'active'}])).toEqual(new Map());
  expect(db.rpc).not.toHaveBeenCalled();
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('service-only operational delivery resolves deduped recipient IDs',async()=>{
  const result=await institutionDeliveryContacts(['guardian','guardian']);
  expect(f.adminFrom.mock.results[0].value.in).toHaveBeenCalledWith('id',['guardian']);
  expect(result.get('guardian')).toEqual({profile_id:'guardian',email:'secret@invalid',phone:'synthetic'});
 });
 it('self profile RPC has no target argument and discards mismatched identities',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{id:'self',phone:'mine'},error:null});
  expect(await getMyProfile({rpc} as any,'self')).toEqual({id:'self',phone:'mine'});
  expect(rpc).toHaveBeenCalledExactlyOnceWith('get_my_profile');
  expect(await getMyProfile({rpc} as any,'other')).toBeNull();
 });
});
