'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
type Prompt={id:string;title:string;prompt:string};
const rubric=[['Content and task fulfilment','Address all requested aspects with relevant examples.'],['Organisation and coherence','Use a central argument, logical paragraphs and a conclusion.'],['Reasoning and support','Support claims with reasoning or examples and avoid invented statistics.'],['Language control','Use accurate grammar, appropriate register, spelling and punctuation.']];
export function FASTEssayReader(){
 const [items,setItems]=useState<Prompt[]>([]),[id,setId]=useState(''),[draft,setDraft]=useState(''),[error,setError]=useState(''),[loaded,setLoaded]=useState(false);
 const [scores,setScores]=useState<number[]>([0,0,0,0]);
 useEffect(()=>{const c=new AbortController();fetch('/api/fast/essays',{cache:'no-store',signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(!c.signal.aborted){setItems(d.items);setId(d.items[0]?.id??'');setLoaded(true);}}).catch(e=>{if(!c.signal.aborted){setError(e.message);setLoaded(true);}});return()=>c.abort();},[]);
 const selected=items.find(p=>p.id===id);
 return <main className="max-w-4xl mx-auto space-y-5"><header className="rounded-xl border bg-card p-5 space-y-2"><Link className="text-primary underline" href="/entry-test/fast">Back to FAST preparation</Link><h1 className="text-2xl font-bold">FAST business essay practice</h1><p>FAST publishes a 15% essay-writing weight for the business admission track. These original prompts and suggested rubric are separate from all MCQ counts and marks. Official time, length and grading instructions are not asserted.</p></header>
 {error?<p role="alert">{error}</p>:!loaded?<p>Loading reviewed prompts…</p>:!items.length?<p>No approved essay prompts yet.</p>:<section className="rounded-xl border bg-card p-5 space-y-4">
 <label className="block font-semibold">Prompt<select className="w-full rounded border bg-background p-2" value={id} onChange={e=>{if(draft.trim()&&!window.confirm('Changing the prompt clears this unsaved draft. Continue?'))return;setId(e.target.value);setDraft('');setScores([0,0,0,0]);}}>{items.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
 <p className="font-medium whitespace-pre-wrap">{selected?.prompt}</p><label className="block font-semibold">Private practice draft<textarea className="w-full min-h-64 rounded border bg-background p-3" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={20000}/></label>
 <p className="text-sm text-muted-foreground">{draft.trim()?draft.trim().split(/\s+/).length:0} words · This draft stays on this screen and is not sent or scored automatically.</p>
 <button type="button" className="rounded border px-3 py-2" onClick={()=>{const blob=new Blob([selected?.title+'\n'+selected?.prompt+'\n\n'+draft],{type:'text/plain'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='fast-essay-practice.txt';a.click();URL.revokeObjectURL(url);}} disabled={!draft.trim()}>Save draft as text</button>
 <h2 className="font-bold">Suggested self-review (not official): {scores.reduce((a,b)=>a+b,0)}/20</h2>{rubric.map(([name,criteria],i)=><label key={name} className="flex gap-3 items-center border-b py-2"><span className="flex-1"><strong>{name}</strong><br/>{criteria}</span><select aria-label={name} className="rounded border bg-background p-2" value={scores[i]} onChange={e=>setScores(s=>s.map((n,j)=>i===j?Number(e.target.value):n))}>{[0,1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>)}
 </section>}</main>;
}
