'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Button} from '@/components/ui/button';
type Choice={id:string;text:string};
type Question={id:string;text:string;options:Choice[]};
type Round={verified:true;session:{id:string;questions:Question[]};deadlineAt:string;competitionTitle:string};
export function VerifiedCompetitionPlayClient({id}:{id:string}){
 const router=useRouter(),[round,setRound]=useState<Round|null>(null),[answers,setAnswers]=useState<Record<string,string>>({}),[index,setIndex]=useState(0),[seconds,setSeconds]=useState(0),[error,setError]=useState(''),[sending,setSending]=useState(false);
 const current=useRef<Record<string,string>>({}),request=useRef(false),auto=useRef(false);
 const submit=useCallback(async(r:Round)=>{
  if(request.current)return;request.current=true;setSending(true);setError('');
  try{
   const res=await fetch('/api/competitions/'+id+'/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attemptId:r.session.id,answers:current.current})});
   const j=await res.json();if(!res.ok||j.status!=='success')throw Error(j.error||'Could not finish.');
   router.replace('/competitions/'+id);
  }catch(e){setError(e instanceof Error?e.message:'Could not submit.');request.current=false;setSending(false);}
 },[id,router]);
 useEffect(()=>{let ignore=false;fetch('/api/competitions/'+id+'/start?verified=1',{method:'POST',cache:'no-store'}).then(async res=>{const j=await res.json();if(!res.ok||!j.data?.verified)throw Error(j.error||'Verified competition unavailable.');if(!ignore)setRound(j.data);}).catch(e=>{if(!ignore)setError(e.message);});return()=>{ignore=true;};},[id]);
 useEffect(()=>{if(!round)return;const tick=()=>{const left=Math.max(0,Math.ceil((Date.parse(round.deadlineAt)-Date.now())/1000));setSeconds(left);if(left<=2&&left>0&&!auto.current&&!request.current){auto.current=true;void submit(round);}};tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);},[round,submit]);
 if(!round)return <div role="status" className="p-6">{error||'Preparing verified competition…'}</div>;
 const questions=round.session.questions,q=questions[index];
 if(!q)return <div role="alert">No verified question is available.</div>;
 return <section className="space-y-4 rounded-xl border p-5">
  <header className="flex items-center justify-between"><h1 className="font-semibold">{round.competitionTitle}</h1><span className="font-mono">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</span></header>
  <p className="text-xs text-muted-foreground">Question {index+1} of {questions.length}. Score calculated only by the server.</p>
  <p className="font-medium">{q.text}</p>
  {q.options.map(o=><label key={o.id} className="block rounded-lg border p-3"><input type="radio" name={q.id} checked={answers[q.id]===o.id} disabled={sending||seconds===0} onChange={()=>{current.current={...current.current,[q.id]:o.id};setAnswers(current.current);}}/> {o.text}</label>)}
  <div className="flex flex-wrap gap-2"><Button disabled={index===0||sending} onClick={()=>setIndex(i=>i-1)} variant="outline">Previous</Button><Button disabled={index===questions.length-1||sending} onClick={()=>setIndex(i=>i+1)} variant="outline">Next</Button><Button disabled={sending||seconds===0} onClick={()=>void submit(round)}>{sending?'Submitting…':'Finish and submit'}</Button></div>
  <p className="text-xs text-muted-foreground">{Object.keys(answers).length} answered. Submit before the server deadline.</p>
  {seconds===0&&<p className="text-red-500">Time ended. A late result cannot be certified.</p>}
  {error&&<p role="alert" className="text-red-500">{error}</p>}
 </section>;
}
