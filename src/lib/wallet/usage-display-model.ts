/** Presentation only. This never determines whether an AI action is authorized. */
export type UsageGauge = {
  basis: 'plan' | 'legacy' | 'unknown';
  total: number | null;
  remaining: number | null;
  capacity: number | null;
  walletAvailable: number | null;
  frozen: boolean;
  periodEnd: string | null;
};
export const validCredit = (v: unknown): number | null => {
  if (typeof v !== 'number' && !(typeof v === 'string' && /^\d+$/.test(v))) return null;
  const n=Number(v);return Number.isSafeInteger(n)&&n>=0?n:null;
};
export function gaugeFraction(g: UsageGauge): number | null {
  if (g.frozen || g.basis==='unknown' || g.capacity===null || g.capacity<=0 || g.remaining===null) return null;
  return Math.max(0,Math.min(1,g.remaining/g.capacity));
}
export function legacyUsageGauge(remaining:unknown,limit:unknown,reset:unknown):UsageGauge{
  const total=validCredit(remaining),capacity=validCredit(limit);
  const end=typeof reset==='number'&&Number.isFinite(reset)&&reset>0&&reset<8640000000000000?new Date(reset).toISOString():null;
  return {basis:total!==null&&capacity!==null&&capacity>0?'legacy':'unknown',total,remaining:total,capacity:capacity&&capacity>0?capacity:null,walletAvailable:null,frozen:false,periodEnd:end};
}
export function gaugeDetails(g: UsageGauge): string {
  if(g.frozen)return 'AI credits frozen. Contact support or view billing details.';
  if(g.total===null)return 'AI credit balance unavailable. Check again later.';
  const parts=[g.total.toLocaleString()+' AI credits available.'];
  if(g.basis==='plan'&&g.remaining!==null&&g.capacity!==null){
    parts.push('Current plan: '+g.remaining.toLocaleString()+' of '+g.capacity.toLocaleString()+' granted credits available.');
    if(g.walletAvailable!==null&&g.walletAvailable>0)parts.push('Additional wallet credits: '+g.walletAvailable.toLocaleString()+'.');
  }else if(g.basis==='legacy'&&g.capacity!==null)parts.push('Current usage period: '+g.remaining?.toLocaleString()+' of '+g.capacity.toLocaleString()+'.');
  else parts.push('No verified fixed allowance for this balance; usage percentage unavailable.');
  if(g.periodEnd&&Number.isFinite(Date.parse(g.periodEnd)))parts.push('Current period ends '+new Date(g.periodEnd).toLocaleString()+'.');
  return parts.join(' ');
}
