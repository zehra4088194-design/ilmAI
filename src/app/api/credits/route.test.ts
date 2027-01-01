// @vitest-environment node
import {beforeEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({authenticated:true,wallet:true,gauge:vi.fn(async(..._args:any[])=>({basis:'plan',total:8000,remaining:7800,capacity:12000,walletAvailable:200,frozen:false,periodEnd:null})),status:vi.fn(async()=>({remaining:8000,limit:8000,reset:0,wallet:{planId:'actual'}} as any))}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:state.authenticated?{id:'verified-owner'}:null}})},from:()=>{const q:any={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{subscription_tier:'PRO'},error:null})};return q;}})}));
vi.mock('@/lib/rate-limit',()=>({getAiCreditStatus:state.status}));
vi.mock('@/lib/wallet/usage-display',()=>({walletUsageGauge:state.gauge}));
import {GET} from './route';
beforeEach(()=>{state.authenticated=true;state.gauge.mockClear();state.status.mockClear();state.status.mockResolvedValue({remaining:8000,limit:8000,reset:0,wallet:{planId:'actual'}});});
describe('credits route display extension',()=>{
 it('authenticated wallet uses verified grant gauge rather than existing limit=available',async()=>{const r=await GET(),j=await r.json();expect(j.data.remaining).toBe(8000);expect(j.data.limit).toBe(8000);expect(j.data.usageGauge.capacity).toBe(12000);expect(state.gauge).toHaveBeenCalledWith('verified-owner',{planId:'actual'});});
 it('legacy uses its real allowance; anonymous cannot reach wallet gauge',async()=>{state.status.mockResolvedValue({remaining:3,limit:10,reset:0});const j=await (await GET()).json();expect(j.data.usageGauge).toMatchObject({basis:'legacy',remaining:3,capacity:10});expect(state.gauge).not.toHaveBeenCalled();state.authenticated=false;expect((await GET()).status).toBe(401);expect(state.gauge).not.toHaveBeenCalled();});
});
