import { describe,expect,it,vi } from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/wallet/client',()=>({walletRpc:vi.fn()}));
import { reconcileOnlinePrice } from './online-google-price-sync';
const cash=(currencyCode:string,units:string,nanos=0)=>({currencyCode,units,nanos});
const job={plan_id:'student-pro-monthly',desired_usd:5.99,revision:1,lease_token:'fake'};
function fixture(state='ACTIVE', mismatch=false) {
 const original={packageName:'online.ilmai.app',productId:'online_student_pro',basePlans:[
   {basePlanId:'monthly',state,autoRenewingBasePlanType:{billingPeriodDuration:'P1M'},regionalConfigs:[{regionCode:'PK',newSubscriberAvailability:true,price:cash('PKR','1000')},{regionCode:'US',newSubscriberAvailability:true,price:cash('USD','5',990000000)}]},
   {basePlanId:'annual',state:'DRAFT',autoRenewingBasePlanType:{billingPeriodDuration:'P1Y'},regionalConfigs:[{regionCode:'PK',newSubscriberAvailability:false,price:cash('PKR','9000')}]}
 ]};
 let current=structuredClone(original);
 const request=vi.fn(async (path:string,init?:RequestInit)=>{
  if(path==='/pricing:convertRegionPrices') return {regionVersion:{version:'2025/01'},convertedRegionPrices:{
    PK:{regionCode:'PK',price:cash('PKR','1700')},US:{regionCode:'US',price:cash('USD','6',990000000)}
  }};
  if(init?.method==='PATCH') {
    const patched=JSON.parse(String(init.body)); expect(patched.basePlans[1]).not.toHaveProperty('state'); expect(patched.basePlans[1].regionalConfigs).toEqual(original.basePlans[1].regionalConfigs);
    if(!mismatch) current={...original,basePlans:patched.basePlans.map((p:object,i:number)=>({...p,state:original.basePlans[i].state}))};
  }
  return current;
 });
 return { request:request as any,mock:request };
}
describe('Online Play USD sync',()=>{
 it('converts and verifies actual prices, preserves sibling plan and availability',async()=>{
  const {request,mock}=fixture();
  expect(await reconcileOnlinePrice(job,request)).toEqual({status:'synced',prices:[{country:'PK',currency:'PKR',amount:1700},{country:'US',currency:'USD',amount:5.99}]});
  expect(mock.mock.calls[1][1]?.body).toContain('"nanos":990000000');
  expect(mock.mock.calls[2][0]).toContain('allowMissing=false');
  expect(mock.mock.calls.map((c)=>c[0])).not.toContain('/activate');
 });
 it('never approves a draft plan',async()=>{const {request}=fixture('DRAFT');expect(await reconcileOnlinePrice(job,request)).toEqual({status:'draft',prices:[]});});
 it('fails closed when readback does not match',async()=>{const {request}=fixture('ACTIVE',true);await expect(reconcileOnlinePrice(job,request)).rejects.toThrow('store_price_readback_mismatch');});
 it('rejects unknown app scope before any API call',async()=>{const {request,mock}=fixture();await expect(reconcileOnlinePrice({...job,plan_id:'online-pro-monthly'},request)).rejects.toThrow('invalid_online_plan');expect(mock).not.toHaveBeenCalled();});
});
