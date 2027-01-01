// @vitest-environment node
import {beforeEach,describe,it,expect,vi} from 'vitest';
const s=vi.hoisted(()=>({authorized:true,balance:vi.fn(async()=>({available:8000,frozen:false})),gauge:vi.fn(async(..._args:any[])=>({basis:'plan',total:8000,remaining:7800,capacity:12000,walletAvailable:200,frozen:false,periodEnd:null}))}));
vi.mock('@/lib/supabase/mobile-context',()=>({authenticateMobile:async()=>s.authorized?{user:{id:'verified-owner'}}:null,mobileJson:(d:any,status=200)=>Response.json(d,{status})}));
vi.mock('@/lib/wallet/balance',()=>({getCreditBalances:s.balance}));
vi.mock('@/lib/wallet/charge',()=>({shouldUseWallet:async()=>true}));
vi.mock('@/lib/wallet/client',()=>({publicDb:()=>({}),walletDb:()=>({})}));
vi.mock('@/lib/teacher/authorization',()=>({isTeacherAuthorized:async()=>false}));
vi.mock('@/lib/wallet/usage-display',()=>({walletUsageGauge:s.gauge}));
import {GET} from './route';
beforeEach(()=>{s.authorized=true;s.balance.mockClear();s.gauge.mockClear();});
describe('native wallet gauge is optional, read-only and account scoped',()=>{
 it('ordinary balance still returns old exact shape with no additional gauge read',async()=>{const j=await (await GET(new Request('https://study.invalid/api/mobile/wallet'))).json();expect(j).toEqual({id:'verified-owner',available:8000,frozen:false});expect(s.gauge).not.toHaveBeenCalled();});
 it('explicit gauge preference matches authenticated account and keeps authoritative available',async()=>{const j=await (await GET(new Request('https://study.invalid/api/mobile/wallet?gauge=1'))).json();expect(j.available).toBe(8000);expect(j.usageGauge.capacity).toBe(12000);expect(s.gauge).toHaveBeenCalledWith('verified-owner',{available:8000,frozen:false});});
 it('unverified or cookie request cannot read balance or gauge',async()=>{s.authorized=false;expect((await GET(new Request('https://study.invalid/api/mobile/wallet?gauge=1'))).status).toBe(401);s.authorized=true;expect((await GET(new Request('https://study.invalid/api/mobile/wallet?gauge=1',{headers:{cookie:'fixture'}}))).status).toBe(401);expect(s.balance).not.toHaveBeenCalled();expect(s.gauge).not.toHaveBeenCalled();});
});
