import 'server-only';
import {walletDb} from './client';
import type {CreditBalances} from './types';
import {validCredit,type UsageGauge} from './usage-display-model';
export async function walletUsageGauge(userId:string, balance:CreditBalances|null):Promise<UsageGauge>{
 const total=validCredit(balance?.available),gross=validCredit(balance?.walletBalance),reserved=validCredit(balance?.walletReserved);
 const walletAvailable=gross!==null&&reserved!==null?(balance?.frozen?0:Math.max(0,gross-reserved)):null;
 const base:UsageGauge={basis:'unknown',total,remaining:null,capacity:null,walletAvailable,frozen:!!balance?.frozen,periodEnd:balance?.periodEnd||null};
 if(!balance||balance.frozen||total===null||!balance.planId||!balance.periodStart||!balance.periodEnd)return base;
 const remaining=validCredit(balance.planBalance),held=validCredit(balance.planReserved);
 if(remaining===null||held===null||!Number.isFinite(Date.parse(balance.periodStart))||!Number.isFinite(Date.parse(balance.periodEnd))||Date.parse(balance.periodStart)>Date.now()||Date.parse(balance.periodEnd)<=Date.now())return base;
 try{
  // Exact bucket actually granted by the payment/manual-grant path, not today's catalogue price or a guessed cap.
  const r=await walletDb().from('plan_credit_buckets').select('credits_granted,credits_remaining,credits_reserved')
   .eq('user_id',userId).eq('plan_id',balance.planId).eq('period_start',balance.periodStart).eq('period_end',balance.periodEnd).eq('status','active').maybeSingle();
  if(r.error||!r.data)return base;
  const capacity=validCredit(r.data.credits_granted);
  // Do not combine stale or raced snapshots to generate a plausible but false fraction.
  if(capacity===null||capacity<=0||validCredit(r.data.credits_remaining)!==remaining||validCredit(r.data.credits_reserved)!==held||walletAvailable===null)return base;
  const net=Math.max(0,remaining-held);
  if(net+walletAvailable!==total)return base;
  return {...base,basis:'plan',capacity,remaining:net};
 }catch{return base;}
}
