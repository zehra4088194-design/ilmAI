'use client';
import { useEffect,useRef,useState } from 'react';
import { CheckCircle2,Loader2 } from 'lucide-react';
import { readCookieConsent } from '@/lib/utils/cookieConsent';
import type { AdPlacement } from '@/lib/ads/constants';
type Banner={id:string;title:string;imageUrl:string;clickHref:string};
const DURATION=3000;
async function gate(body:unknown){
 const response=await fetch('/api/teacher/tests/ad-gate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Promotion unavailable');return data;
}
export function AdGateSequence({onComplete}: {slot:AdPlacement;onComplete:(token:string)=>void}){
 const [banners,setBanners]=useState<Banner[]>([]);
 const [token,setToken]=useState('');
 const [step,setStep]=useState(0);
 const [ready,setReady]=useState(false);
 const [elapsed,setElapsed]=useState(0);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const complete=useRef(onComplete);complete.current=onComplete;
 const current=banners[step];
 async function start(){
  setBusy(true);setError('');setBanners([]);setToken('');setStep(0);setReady(false);setElapsed(0);
  try{const data=await gate({action:'start'});setBanners(data.banners);setToken(data.token);}
  catch(e){setError(e instanceof Error?e.message:'Promotion unavailable');}
  finally{setBusy(false);}
 }
 useEffect(()=>{
  if(!ready||!current||busy||elapsed>=DURATION)return;
  let last=performance.now();
  const timer=window.setInterval(()=>{const now=performance.now();const delta=Math.min(200,now-last);last=now;if(document.visibilityState==='visible'&&document.hasFocus())setElapsed(v=>Math.min(DURATION,v+delta));},100);
  return()=>window.clearInterval(timer);
 },[ready,current,busy,elapsed>=DURATION]);
 async function advance(){
  if(!current||!ready||elapsed<DURATION||busy)return;
  setBusy(true);setError('');
  try{const data=await gate({action:'advance',token,adId:current.id});if(data.complete){complete.current(data.token);return;}setToken(data.token);setStep(v=>v+1);setReady(false);setElapsed(0);}
  catch(e){setError(e instanceof Error?e.message:'Promotion unavailable');setBanners([]);}
  finally{setBusy(false);}
 }
 return <div className="space-y-3 rounded-xl border p-4 print:hidden">
  <p className="font-semibold text-sm">Free paper: view 2 ilmAI.store promotions</p><p className="text-xs text-muted-foreground">Three seconds each. No ad click or purchase required. Keep this tab visible.</p>
  {error&&<p role="alert" className="text-sm text-muted-foreground">{error}</p>}
  {!current?<button type="button" disabled={busy} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>void start()}>{busy?<Loader2 className="h-4 w-4 animate-spin"/>:'Start / retry promotions'}</button>:<>
   <p className="text-xs">Promotion {step+1} of 2 · {Math.max(0,Math.ceil((DURATION-elapsed)/1000))}s</p>
   <div className="mx-auto max-w-[280px] overflow-hidden rounded-lg border p-2">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img key={current.id} src={current.imageUrl} alt={current.title} className="mx-auto h-36 max-w-full object-contain" onLoad={()=>setReady(true)} onError={()=>{setError('Image unavailable. Please retry.');setBanners([]);}}/>
    <p className="text-center text-xs">{current.title}</p>
    {readCookieConsent()?.marketing&&<a className="block text-center text-xs underline" href={current.clickHref} target="_blank" rel="noopener noreferrer">View product (optional)</a>}
   </div>
   <button type="button" disabled={!ready||elapsed<DURATION||busy} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50" onClick={()=>void advance()}>{busy?'Checking…':step===1?'Unlock editable paper':'Next promotion'}</button>
  </>}
 </div>;
}
export function AdGateComplete(){return <div className="flex items-center gap-2 rounded-lg border p-3 text-sm"><CheckCircle2 className="h-4 w-4"/>Two promotions completed — generate your free editable paper.</div>;}
