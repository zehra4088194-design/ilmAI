'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
type Prompt={id:string;kind:'argument'|'narrative';language:'en'|'ur';title:string;prompt:string};
const kinds=['argument','narrative'] as const;
const chooseThree=(rows:Prompt[])=>[...rows].sort(()=>Math.random()-.5).slice(0,3);
export function USATEssayReader(){
 const [items,setItems]=useState<Prompt[]>([]),[lang,setLang]=useState<'en'|'ur'>('en'),[selected,setSelected]=useState<Record<string,string>>({}),[drafts,setDrafts]=useState<Record<string,string>>({}),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[deadline,setDeadline]=useState<number|null>(null),[remaining,setRemaining]=useState(2400);
 const [choices,setChoices]=useState<Record<string,Prompt[]>>({});
 useEffect(()=>{const c=new AbortController();fetch('/api/usat/essays',{cache:'no-store',signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(!c.signal.aborted){setItems(d.items);setLoaded(true);}}).catch(e=>{if(!c.signal.aborted){setError(e.message);setLoaded(true);}});return()=>c.abort();},[]);
 useEffect(()=>{if(!deadline)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000)));tick();const i=setInterval(tick,1000);return()=>clearInterval(i)},[deadline]);
 function start(timed:boolean){const next=Object.fromEntries(kinds.map(k=>[k,chooseThree(items.filter(p=>p.kind===k&&p.language===lang))]));if(kinds.some(k=>next[k].length<3))return;setChoices(next);setSelected({});setDrafts({});setRemaining(2400);setDeadline(timed?Date.now()+2400000:null);}
 const active=kinds.some(k=>choices[k]?.length),finished=deadline!==null&&remaining===0;
 return <main className="max-w-4xl mx-auto space-y-5">
 <header className="rounded-xl border bg-card p-5 space-y-2"><Link className="text-primary underline" href="/entry-test/usat">Back to USAT preparation</Link><h1 className="text-2xl font-bold">USAT Part II · Essay preparation</h1><p>Official: 40 minutes, 25 marks: choose one argument prompt from three (15 marks), and one narrative prompt from three (10 marks). Write in English or Urdu. These independent original practice prompts are never counted in the MCQ result; drafts stay on this screen and are not auto-graded.</p></header>
 {error?<p role="alert">{error}</p>:!loaded?<p>Loading reviewed prompts…</p>:<section className="rounded-xl border bg-card p-5 space-y-4">
 {!active?<><label>Language <select value={lang} onChange={e=>setLang(e.target.value as 'en'|'ur')}><option value="en">English</option><option value="ur">Urdu</option></select></label><div className="flex gap-2"><button className="rounded border p-2" disabled={kinds.some(k=>items.filter(p=>p.kind===k&&p.language===lang).length<3)} onClick={()=>start(true)}>Start 40-minute practice</button><button className="rounded border p-2" disabled={kinds.some(k=>items.filter(p=>p.kind===k&&p.language===lang).length<3)} onClick={()=>start(false)}>Untimed practice</button></div>{kinds.some(k=>items.filter(p=>p.kind===k&&p.language===lang).length<3)&&<p>Not enough reviewed prompts for this language yet.</p>}</>:<>
 {deadline!==null&&<p role="status">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')} remaining {finished&&'– practice timer finished'}</p>}
 {kinds.map(k=><div key={k} className="space-y-2 border-t pt-4"><h2 className="font-bold">{k==='argument'?'Argument essay (15 marks)':'Narrative essay (10 marks)'}</h2>{choices[k].map(p=><label key={p.id} dir={lang==='ur'?'rtl':'ltr'} className="block border p-2 rounded"><input type="radio" name={k} checked={selected[k]===p.id} disabled={finished} onChange={()=>{if(drafts[k]?.trim()&&!window.confirm('Change prompt and clear this draft?'))return;setSelected(s=>({...s,[k]:p.id}));setDrafts(s=>({...s,[k]:''}));}}/><strong>{p.title}</strong><p>{p.prompt}</p></label>)}{selected[k]&&<textarea dir={lang==='ur'?'rtl':'ltr'} aria-label={k+' essay draft'} disabled={finished} value={drafts[k]??''} onChange={e=>setDrafts(s=>({...s,[k]:e.target.value}))} className="w-full min-h-56 border rounded p-3" maxLength={20000}/>}</div>)}
 <h2 className="font-bold">Suggested review (not official)</h2><p>Check task fulfilment, logical organization, reasoning or narrative detail, and accurate language. Compare your argument and narrative drafts with the 15- and 10-mark targets separately.</p>
 <button className="rounded border p-2" disabled={!Object.values(drafts).some(s=>s.trim())} onClick={()=>{const blob=new Blob([kinds.map(k=>k+'\n'+(drafts[k]??'')).join('\n\n')],{type:'text/plain'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='usat-essays.txt';a.click();URL.revokeObjectURL(url);}}>Save drafts as text</button>
 </>}
 </section>}</main>;
}
