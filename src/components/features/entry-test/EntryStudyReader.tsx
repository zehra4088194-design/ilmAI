'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {BookOpen,ChevronLeft,ChevronRight,CheckCircle2,RefreshCw} from 'lucide-react';
import {ECAT_SUBJECTS,SUBJECT_LABELS as ECAT_LABELS} from '@/lib/entry-test/official';
import {MDCAT_SUBJECTS,SUBJECT_LABELS as MDCAT_LABELS} from '@/lib/mdcat/official';
import {NAT_SUBJECTS,SUBJECT_LABELS as NAT_LABELS} from '@/lib/nat/official';
import {EntryText} from './EntryText';
type Exam='ecat'|'mdcat'|'nat';
type Topic={id:string;subject:string;label:string;grade:number;count:number};
type Catalogue={topics:Topic[];englishPassageGroups:number};
type Question={id:string;stem:string;options:string[];correctIndex:number;explanation:string;chapter:string;grade:number};
type PageData={part:number;parts:number;total:number;passage:string|null;questions:Question[]};
const button='rounded-lg border bg-background px-3 py-2 text-sm font-semibold disabled:opacity-40';
const field='w-full rounded-lg border bg-background px-3 py-2';
const passageId='__english_passages__';
async function get<T>(exam:Exam,params:Record<string,string>,signal:AbortSignal):Promise<T>{
 const res=await fetch('/api/entry-test/study?'+new URLSearchParams({exam,...params}),{cache:'no-store',signal});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Unable to load study material.');return data;
}
export function EntryStudyReader({exam}:{exam:Exam}){
 const subjects:readonly string[]=exam==='ecat'?ECAT_SUBJECTS:exam==='nat'?NAT_SUBJECTS:MDCAT_SUBJECTS;
 const labels:Record<string,string>=exam==='ecat'?ECAT_LABELS:exam==='nat'?NAT_LABELS:MDCAT_LABELS;
 const [catalogue,setCatalogue]=useState<Catalogue|null>(null);
 const [subject,setSubject]=useState<string>(subjects[0]!);
 const [topic,setTopic]=useState('');
 const [part,setPart]=useState(1);
 const [page,setPage]=useState<PageData|null>(null);
 const [loading,setLoading]=useState(false);
 const [catalogueError,setCatalogueError]=useState('');
 const [pageError,setPageError]=useState('');
 const [retry,setRetry]=useState(0);
 const [catalogueRetry,setCatalogueRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setCatalogueError('');
  void get<Catalogue>(exam,{action:'catalogue'},controller.signal).then(d=>{if(!controller.signal.aborted)setCatalogue(d);}).catch(e=>{if(!controller.signal.aborted)setCatalogueError(e instanceof Error?e.message:'Could not load chapters.');});
  return()=>controller.abort();
 },[exam,catalogueRetry]);
 useEffect(()=>{
  if(!topic)return;
  const controller=new AbortController();setLoading(true);setPage(null);setPageError('');
  const params:Record<string,string>={action:'part',subject,part:String(part),kind:topic===passageId?'passage':'chapter'};
  if(topic!==passageId)params.topic=topic;
  void get<PageData>(exam,params,controller.signal).then(d=>{if(!controller.signal.aborted)setPage(d);}).catch(e=>{if(!controller.signal.aborted)setPageError(e instanceof Error?e.message:'Could not load this part.');}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[exam,subject,topic,part,retry]);
 function choosePart(next:number){setPage(null);setPageError('');setLoading(true);setPart(next);}
 const topics=catalogue?.topics.filter(t=>t.subject===subject)||[];
 const hasPassages=exam!=='mdcat'&&subject==='english'&&(catalogue?.englishPassageGroups||0)>0;
 const pages=page?.parts||0;
 const partNumbers=Array.from({length:Math.min(5,pages)},(_,i)=>Math.max(1,Math.min(part-2,pages-4))+i);
 const Navigation=()=>pages>1?<nav className="flex flex-wrap gap-2 items-center" aria-label="Study parts">
  <button type="button" className={button} disabled={part<=1} onClick={()=>choosePart(part-1)}><ChevronLeft className="h-4 w-4 inline"/> Previous</button>
  {partNumbers.map(n=><button key={n} type="button" className={button} disabled={n===part} aria-current={n===part?'page':undefined} onClick={()=>choosePart(n)}>Part {n}</button>)}
  {pages>5&&<label className="text-sm flex gap-2 items-center">Go to part <select className="rounded border bg-background p-2" value={part} onChange={e=>choosePart(Number(e.target.value))}>{Array.from({length:pages},(_,i)=><option value={i+1} key={i+1}>{i+1}</option>)}</select></label>}
  <button type="button" className={button} disabled={part>=pages} onClick={()=>choosePart(part+1)}>Next <ChevronRight className="h-4 w-4 inline"/></button>
 </nav>:null;
 return <main className="max-w-5xl mx-auto space-y-5">
  <header className="rounded-2xl border bg-card p-6 space-y-3"><div className="flex items-center gap-2 text-primary font-semibold"><BookOpen className="h-5 w-5"/> Entry Test Study Notes</div><h1 className="text-3xl font-bold">{exam==='nat'?'NAT-I':exam.toUpperCase()} MCQ preparation</h1><p className="text-muted-foreground">Read chapter-wise MCQs, correct answers and explanations in numbered parts. Reading never starts a test or changes your performance record.</p><nav className="flex flex-wrap gap-2" aria-label="Entry exam"><Link className={button} aria-current={exam==='ecat'?'page':undefined} href="/entry-test/study?exam=ecat">ECAT notes</Link><Link className={button} aria-current={exam==='mdcat'?'page':undefined} href="/entry-test/study?exam=mdcat">MDCAT notes</Link><Link className={button} aria-current={exam==='nat'?'page':undefined} href="/entry-test/study?exam=nat">NAT-I notes</Link><Link className={button} href={exam==='ecat'?'/entry-test':exam==='nat'?'/entry-test/nat':'/entry-test/mdcat'}>Back to practice & mocks</Link></nav></header>
  {catalogueError?<div role="alert" className="rounded-lg border p-4">{catalogueError} <button className={button} onClick={()=>setCatalogueRetry(n=>n+1)}>Retry</button></div>:!catalogue?<p role="status">Loading chapters…</p>:<section className="rounded-xl border bg-card p-4 grid md:grid-cols-2 gap-4">
   <label className="text-sm font-semibold space-y-1">Subject<select className={field} value={subject} onChange={e=>{setSubject(e.target.value);setTopic('');setPart(1);setPage(null);setPageError('');setLoading(false);}}>{subjects.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label>
   <label className="text-sm font-semibold space-y-1">Chapter / topic<select className={field} value={topic} onChange={e=>{setTopic(e.target.value);setPart(1);setPage(null);setPageError('');setLoading(!!e.target.value);}}><option value="">Choose a chapter</option>{hasPassages&&<option value={passageId}>English comprehension passages ({catalogue.englishPassageGroups} parts)</option>}{topics.map(t=><option key={t.id} value={t.id}>Grade {t.grade} · {t.label} ({t.count})</option>)}</select></label>
   {!topics.length&&!hasPassages&&<p className="text-sm text-muted-foreground md:col-span-2">No reviewed questions are available for this subject yet.</p>}
  </section>}
  {topic&&loading&&<p role="status">Loading Part {part}…</p>}
  {topic&&pageError&&<div role="alert" className="rounded-xl border p-4">{pageError} <button className={button} onClick={()=>setRetry(n=>n+1)}><RefreshCw className="h-4 w-4 inline"/> Retry</button>{part>1&&<button className={button} onClick={()=>choosePart(1)}>Back to Part 1</button>}</div>}
  {topic&&page&&<section aria-label={'Part '+page.part} className="space-y-4">
   <div className="rounded-xl border bg-card p-4 space-y-3"><h2 className="text-xl font-bold">Part {page.part}{page.parts?' of '+page.parts:''}</h2><p className="text-sm text-muted-foreground">{page.questions.length} MCQs in this part · {page.total} stored questions</p><Navigation/></div>
   {page.passage&&<article className="rounded-xl border bg-card p-5 space-y-3"><h3 className="font-bold">Read the comprehension passage</h3><p className="whitespace-pre-wrap leading-relaxed break-words">{page.passage}</p></article>}
   {!page.questions.length&&<p className="text-muted-foreground">No readable questions are available in this part.</p>}
   {page.questions.map((q,i)=><article key={q.id} className="rounded-xl border bg-card p-4 sm:p-5 space-y-3"><p className="text-xs text-muted-foreground">Question {(page.part-1)*(page.passage?(exam==='nat'?5:10):20)+i+1} · Grade {q.grade} · {q.chapter}</p><h3 className="whitespace-pre-wrap break-words font-semibold"><EntryText text={q.stem}/></h3><ul className="space-y-2">{q.options.map((option,n)=><li key={n} className={'rounded-lg border p-3 flex gap-2 items-start break-words '+(n===q.correctIndex?'border-emerald-500 bg-emerald-500/10':'')}><span className="font-semibold shrink-0">{String.fromCharCode(65+n)}.</span><span className="min-w-0"><EntryText text={option}/></span>{n===q.correctIndex&&<span className="ml-auto text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0"><CheckCircle2 className="h-4 w-4 inline"/> Correct</span>}</li>)}</ul><div className="rounded-lg bg-muted/40 p-3 space-y-2"><p className="font-semibold">Correct answer: {String.fromCharCode(65+q.correctIndex)}. <EntryText text={q.options[q.correctIndex]||''}/></p><p className="text-sm whitespace-pre-wrap break-words"><strong>Explanation: </strong>{q.explanation?<EntryText text={q.explanation}/>: 'No detailed explanation is supplied for this verified source question.'}</p></div></article>)}
   <Navigation/>
  </section>}
 </main>;
}
