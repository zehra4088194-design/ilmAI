// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({user:{id:'owner'} as {id:string}|null,destination:'/dashboard',resolve:vi.fn(),redirect:vi.fn()}));
vi.mock('next/navigation',()=>({redirect:(href:string)=>{m.redirect(href);throw Error('redirect '+href);}}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.user}})}})}));
vi.mock('@/lib/auth/resolveMembershipRedirect',()=>({resolveMembershipRedirect:m.resolve}));
import Page from './page';
beforeEach(()=>{vi.clearAllMocks();m.user={id:'owner'};m.resolve.mockImplementation(async()=>({destination:m.destination}));});
describe('Student return uses existing routing',()=>{
 it.each(['/dashboard','/kids'])('returns to %s without mutating any profile',async destination=>{
   m.destination=destination;await expect(Page()).rejects.toThrow('redirect '+destination);
   expect(m.resolve).toHaveBeenCalledWith(expect.anything(),'owner','/dashboard');expect(m.redirect).toHaveBeenCalledWith(destination);
 });
 it('anonymous return signs in first',async()=>{m.user=null;await expect(Page()).rejects.toThrow('redirect /login');expect(m.resolve).not.toHaveBeenCalled();});
});
