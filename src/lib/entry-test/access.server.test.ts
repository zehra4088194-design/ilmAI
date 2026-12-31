// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
const rpc=vi.hoisted(()=>vi.fn());
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc})}));
import {entryPortalAccess} from './access.server';
beforeEach(()=>{vi.resetAllMocks();});
describe('authoritative Entry portal eligibility',()=>{
 it('uses exact authenticated owner for boolean server eligibility',async()=>{
  rpc.mockResolvedValue({data:true,error:null});expect(await entryPortalAccess('verified-owner')).toBe('eligible');
  expect(rpc).toHaveBeenCalledWith('entry_test_eligible_student',{p_owner:'verified-owner'});
  rpc.mockResolvedValue({data:false,error:null});expect(await entryPortalAccess('verified-owner')).toBe('denied');
 });
 it('fails closed on missing schema, nonboolean or transport failure',async()=>{
  rpc.mockResolvedValue({data:null,error:{code:'PGRST202'}});expect(await entryPortalAccess('verified-owner')).toBe('unavailable');
  rpc.mockResolvedValue({data:'true',error:null});expect(await entryPortalAccess('verified-owner')).toBe('unavailable');
  rpc.mockRejectedValue(new Error('fixture'));expect(await entryPortalAccess('verified-owner')).toBe('unavailable');
 });
});
