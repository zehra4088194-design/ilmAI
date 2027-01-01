import {resolveInstitutionPricing,type PlatformSettings} from '@/lib/platform-settings/shared';
import {institutionScope} from './grant-policy';

export function resolveInstitutionScopePricing(settings:PlatformSettings,kind:'school'|'college',cycle:'monthly'|'annual',count:number,plan:{billing_scope?:unknown;monthly_price_usd?:unknown}|null){
 const scope=institutionScope(plan?.billing_scope);
 if(scope==='institution_wide'){
   const q=resolveInstitutionPricing(settings,kind,cycle,count);
   return {...q,scope,available:q.usd>0&&count>0};
 }
 // The management fee is the institution's explicitly configured USD plan price.
 // There is no student charge and no automatically invented annual discount.
 const n=plan?.monthly_price_usd;
 const monthly=typeof n==='number'?n:typeof n==='string'&&/^\d+(\.\d+)?$/.test(n)?Number(n):NaN;
 const usd=Number.isFinite(monthly)&&monthly>0?Math.round(monthly*(cycle==='annual'?12:1)*100)/100:0;
 return {scope,usd,pkr:Math.round(usd*Math.max(1,settings.exchangeRate.usdToPkr)),volumeDiscountApplied:false,available:usd>0};
}
