'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Button} from '@/components/ui/button';
import type {InstitutionScope} from '@/lib/institution-payments/grant-policy';
type Config={code:'PRO'|'ELITE'|'CUSTOM';freeStudentAllowance:number;configuredStudentUsd:number|null};
type Plan={organizationName:string;scope:InstitutionScope;planCode:string;billingStatus:string;managementMonthlyUsd:number|null;options:Config[]};
export function InstitutionPlanSetup({institutionType,organizationId}:{institutionType:'school'|'college';organizationId:string}){
 const [plan,setPlan]=useState<Plan|null>(null),[scope,setScope]=useState<InstitutionScope>('management');
 const [code,setCode]=useState<Config['code']>('PRO'),[confirmed,setConfirmed]=useState(false);
 const [saving,setSaving]=useState(false),[message,setMessage]=useState(''),[done,setDone]=useState(false);
 const home=institutionType==='school'?'/school-admin':'/college-admin';
 useEffect(()=>{
  let active=true;
  fetch('/api/institution-plan-setup?'+new URLSearchParams({institutionType,organizationId}),{cache:'no-store'}).then(async r=>{
   if(!r.ok)throw new Error('Plan unavailable. Refresh and retry.');
   return r.json();
  }).then((p:Plan)=>{if(active){setPlan(p);setScope(p.scope);setCode(p.options.find(c=>c.code===p.planCode)?.code||p.options[0]?.code||'PRO');}})
   .catch(e=>{if(active)setMessage(e.message);});
  return ()=>{active=false};
 },[institutionType,organizationId]);
 async function save(){
  if(!plan||saving)return;
  setSaving(true);setMessage('');
  try{
   const body={institutionType,organizationId,scope,...(scope==='management'?{confirmManagement:confirmed}:{planCode:code})};
   const response=await fetch('/api/institution-plan-setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Could not save plan.');
   setMessage(result.status==='pending_review'?'Student AI request sent for approval. Existing plan access is unchanged.':'Plan selection saved. Linked students keep their personal plans unless student AI is included.');
   setDone(true);
  }catch(e){setMessage(e instanceof Error?e.message:'Plan unavailable.');}finally{setSaving(false);}
 }
 return <main className="mx-auto max-w-2xl space-y-5">
  <Link href={home} className="text-primary text-sm">← Back to management</Link>
  <h1 className="text-3xl font-bold">Choose your institution plan</h1>
  {plan&&<p className="text-muted-foreground">{plan.organizationName} · {plan.billingStatus}</p>}
  {!plan?<p>{message||'Loading plan options…'}</p>:<>
   <fieldset className="space-y-3" disabled={saving||done}>
    <legend className="font-semibold">What do you need?</legend>
    <label className="block rounded-xl border p-4 cursor-pointer"><input type="radio" checked={scope==='management'} onChange={()=>{setScope('management');setConfirmed(false);}} name="scope"/> <strong>Management only</strong>
     <p>Manage students, staff, attendance, fees, results and cards. Linked students stay on Free or their own purchased plans. No institution-provided student AI or credits.</p>
     <p className="mt-2 text-sm">{plan.managementMonthlyUsd!==null?`$${plan.managementMonthlyUsd.toFixed(2)}/month configured management fee`:'Management price requires admin configuration.'}</p>
    </label>
    <label className="block rounded-xl border p-4 cursor-pointer"><input type="radio" checked={scope==='institution_wide'} onChange={()=>{setScope('institution_wide');setConfirmed(false);}} name="scope"/> <strong>Management + student AI</strong>
     <p>All management features, plus an approved student AI package for the institution. A new paid upgrade requires approval before access changes.</p>
    </label>
   </fieldset>
   {scope==='institution_wide'&&<fieldset disabled={saving||done} className="space-y-3">
    <legend className="font-semibold">Student AI package</legend>
    {plan.options.map(c=><label className="block rounded-xl border p-3" key={c.code}><input type="radio" name="student-plan" checked={code===c.code} onChange={()=>setCode(c.code)}/> {c.code} — {c.configuredStudentUsd!==null?`configured student rate $${c.configuredStudentUsd.toFixed(2)}`:'price confirmed by administration; not a free AI grant'}</label>)}
    {!plan.options.length&&<p>No student AI package configured.</p>}
   </fieldset>}
   {scope==='management'&&plan.scope==='institution_wide'&&<label className="block rounded-xl border p-3"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Remove this institution&apos;s included student AI access. Personally purchased student plans are not removed.</label>}
   <div role="status" className="text-sm">{message}</div>
   {done?<Button asChild><Link href={home}>Continue to management</Link></Button>:<Button disabled={saving||(scope==='management'&&plan.scope==='institution_wide'&&!confirmed)||(scope==='institution_wide'&&!plan.options.some(o=>o.code===code))} onClick={save}>{saving?'Saving…':scope==='institution_wide'?'Continue / request student AI':'Save management only'}</Button>}
  </>}
 </main>;
}
