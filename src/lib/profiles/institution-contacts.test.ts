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
beforeEach(()=>{
 vi.resetAllMocks();
 f.createAdmin.mockResolvedValue({from:f.adminFrom});
 f.adminFrom.mockImplementation(()=>q([{id:'guardian',full_name:'Guardian',phone:'synthetic',email:'secret@invalid'}]));
});
describe('official phone projections with raw profile phone revoked',()=>{
 it('ordinary teacher cannot read administrative guardian or staff phone even with old people/attendance permissions',async()=>{
  const client={from:vi.fn()};
  expect(await officialGuardianContacts(client as any,'school',ctx('teacher',['attendance.manage']),'attendance',links)).toEqual(new Map());
  expect(await officialMembershipPhones(ctx('teacher',['people.manage']),[{profile_id:'guardian',status:'active'}])).toEqual(new Map());
  expect(f.createAdmin).not.toHaveBeenCalled();
  expect(client.from).not.toHaveBeenCalled();
 });
 it('authorised attendance administrator receives only RLS-visible active enrollment guardian phone',async()=>{
  const client={from:vi.fn(()=>q([{student_id:'current'}]))};
  const result=await officialGuardianContacts(client as any,'school',ctx('admin',['attendance.manage']),'attendance',links);
  expect(client.from).toHaveBeenCalledWith('school_enrollments');
  const lookup=client.from.mock.results[0].value;
  expect(lookup.eq).toHaveBeenCalledWith('organization_id','org');
  expect(lookup.eq).toHaveBeenCalledWith('status','active');
  expect(f.adminFrom.mock.results[0].value.in).toHaveBeenCalledWith('id',['guardian']);
  expect(result.get('guardian')).toEqual({id:'guardian',full_name:'Guardian',phone:'synthetic'});
  expect(result.has('former-guardian')).toBe(false);
 });
 it('denies inactive institution context before privileged lookup',async()=>{
  expect(await officialMembershipPhones(ctx('admin',['people.manage'],'suspended'),[{profile_id:'guardian',status:'active'}])).toEqual(new Map());
  expect(f.createAdmin).not.toHaveBeenCalled();
 });
 it('staff directory returns phones only for current active source membership rows',async()=>{
  await officialMembershipPhones(ctx('owner',['people.manage']),[{profile_id:'guardian',status:'active'},{profile_id:'former',status:'left'}]);
  expect(f.adminFrom.mock.results[0].value.in).toHaveBeenCalledWith('id',['guardian']);
 });
 it('delivery resolves deduplicated source recipient IDs without exposing unrelated profile columns',async()=>{
  const result=await institutionDeliveryContacts(['guardian','guardian']);
  expect(f.adminFrom.mock.results[0].value.in).toHaveBeenCalledWith('id',['guardian']);
  expect(result.get('guardian')).toEqual({profile_id:'guardian',email:'secret@invalid',phone:'synthetic'});
 });
 it('self RPC has no target argument and discards mismatched identities',async()=>{
  const rpc=vi.fn().mockResolvedValue({data:{id:'self',phone:'mine'},error:null});
  expect(await getMyProfile({rpc} as any,'self')).toEqual({id:'self',phone:'mine'});
  expect(rpc).toHaveBeenCalledExactlyOnceWith('get_my_profile');
  expect(await getMyProfile({rpc} as any,'other')).toBeNull();
 });
});
