'use client';
import {useState} from 'react';

/** Admin layout and both API methods perform authenticated server checks. No student input or API key. */
export default function DocumentOcrSmokePage(){
 const [slot,setSlot]=useState('1');
 const [info,setInfo]=useState<{binding?:{keyNumber:number;keySha256:string};approved?:boolean;attempted?:boolean;result?:unknown}|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [confirmed,setConfirmed]=useState(false);
 async function inspect(){
  setBusy(true);setError('');setConfirmed(false);
  try{const r=await fetch('/api/admin/gemini-document-smoke?keyNumber='+encodeURIComponent(slot),{cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error);setInfo(j)}catch(e){setInfo(null);setError(e instanceof Error?e.message:'Inspection unavailable')}finally{setBusy(false)}
 }
 async function run(){
  if(!confirmed||!info?.approved||info?.attempted) return;
  setBusy(true);setError('');setConfirmed(false);
  try{const r=await fetch('/api/admin/gemini-document-smoke',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:'RUN FIXED SYNTHETIC OCR ONCE'})});const j=await r.json();setInfo({...info,attempted:true,result:j});if(!r.ok)setError(j.error||'Do not retry; reconcile attempt state.')}catch{setInfo({...info,attempted:true});setError('Response unknown. Do not retry; reconcile attempt state.')}finally{setBusy(false)}
 }
 return <section className="max-w-2xl space-y-4 p-4"><h1 className="text-2xl font-bold">Private Gemini OCR synthetic smoke</h1>
 <p className="text-sm text-muted-foreground">Adult operator only. One fixed artificial F=ma image; no student photos, uploaded files, raw keys, wallet billing or student permission activation. Project authorization, quota and free-only or bounded paid status must be verified before the separate one-shot approval is recorded.</p>
 <label className="flex items-center gap-2">Existing Gemini pool number <select className="border rounded p-2 bg-background" value={slot} onChange={e=>{setSlot(e.target.value);setInfo(null);setConfirmed(false)}}>{Array.from({length:10},(_,i)=><option key={i+1}>{i+1}</option>)}</select><button className="border rounded p-2" disabled={busy} onClick={inspect}>Inspect existing key fingerprint</button></label>
 {info?.binding&&<p className="text-xs break-all">Slot {info.binding.keyNumber} · nonsecret SHA256 {info.binding.keySha256}</p>}
 {info&&<p>{info.attempted?'One-shot already claimed; do not retry.':info.approved?'Adult operator approval recorded. The authorized slot is used, not a browser selection.':'No valid adult operator project/quota/spend approval. No provider call allowed.'}</p>}
 {info?.approved&&!info?.attempted&&<><label className="flex items-center gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Run the one approved fixed synthetic test once; a failed request may still incur provider cost.</label><button disabled={busy||!confirmed} onClick={run} className="border rounded p-2">Run one synthetic test</button></>}
 {error&&<p role="alert">{error}</p>}{info?.result!==undefined&&<pre className="text-xs overflow-auto whitespace-pre-wrap">{JSON.stringify(info.result,null,2)}</pre>}
 </section>
}
