// @vitest-environment node
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {gaugeFraction,gaugeDetails,legacyUsageGauge} from './usage-display-model';
const mock=vi.hoisted(()=>({row:{credits_granted:12000,credits_remaining:8000,credits_reserved:200} as any,error:null as any,filters:[] as any[]}));
vi.mock('./client',()=>({walletDb:()=>({from:(table:string)=>{mock.filters.push(['table',table]);const q:any={select:()=>q,eq:(k:string,v:any)=>{mock.filters.push([k,v]);return q;},maybeSingle:async()=>({data:mock.row,error:mock.error})};return q;}})}));
import {walletUsageGauge} from './usage-display';
const start='2020-01-01T00:00:00.000Z',end='2090-01-01T00:00:00.000Z';
const paid={walletBalance:250,walletReserved:50,planBalance:8000,planReserved:200,planId:'paid-plan',periodStart:start,periodEnd:end,frozen:false,available:8000};
beforeEach(()=>{mock.row={credits_granted:12000,credits_remaining:8000,credits_reserved:200};mock.error=null;mock.filters=[];});
describe('read-only usage gauge',()=>{
 it('matches exact active owner and period, net plan remaining over actual grant, separate wallet',async()=>{
 const g=await walletUsageGauge('owner',paid);expect(g).toMatchObject({basis:'plan',total:8000,remaining:7800,capacity:12000,walletAvailable:200});expect(gaugeFraction(g)).toBe(.65);expect(gaugeDetails(g)).toContain('Additional wallet credits: 200');expect(mock.filters).toEqual([['table','plan_credit_buckets'],['user_id','owner'],['plan_id','paid-plan'],['period_start',start],['period_end',end],['status','active']]);
 });
 it('wallet-only, mismatched, error, zero grant, frozen and expired cannot fabricate a ratio',async()=>{
 expect(gaugeFraction(await walletUsageGauge('owner',{...paid,planId:null}))).toBeNull();expect(mock.filters).toHaveLength(0);
 mock.row.credits_remaining=7999;expect(gaugeFraction(await walletUsageGauge('owner',paid))).toBeNull();
 mock.row.credits_remaining=8000;mock.row.credits_granted=0;expect(gaugeFraction(await walletUsageGauge('owner',paid))).toBeNull();
 mock.error={message:'db offline'};expect(gaugeFraction(await walletUsageGauge('owner',paid))).toBeNull();
 expect(gaugeFraction(await walletUsageGauge('owner',{...paid,frozen:true,available:0}))).toBeNull();
 expect(gaugeFraction(await walletUsageGauge('owner',{...paid,periodEnd:'2021-01-01T00:00:00Z'}))).toBeNull();
 });
 it('over-cap preserves exact amount while clamping only visual ring; legacy period can use real allowance',async()=>{
 mock.row={credits_granted:100,credits_remaining:8000,credits_reserved:200};const g=await walletUsageGauge('owner',paid);expect(g.remaining).toBe(7800);expect(gaugeFraction(g)).toBe(1);expect(gaugeFraction(legacyUsageGauge(3,10,0))).toBe(.3);expect(gaugeFraction(legacyUsageGauge(3,0,0))).toBeNull();
 });
});
