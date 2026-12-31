'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {entryPortalTab} from '@/lib/entry-test/portal-navigation';
import { EntryText } from './EntryText';
import { BookOpen, Clock3, GraduationCap, Target, CheckCircle2, BarChart3, RotateCcw, Sparkles, AlertCircle } from 'lucide-react';
import { NAT_BLUEPRINT, ENTRY_MAX_CUSTOM_MINUTES, NAT_COMBINATIONS, NAT_VARIANTS, getCombination, type NATVariant, type NATIAChoice, NAT_SOURCE, NAT_SUBJECTS, SUBJECT_LABELS, type EntryAttemptPublic, type EntryCatalogue, type NATSubject } from '@/lib/nat/official';
type History = Pick<EntryAttemptPublic,'id'|'mode'|'combination'|'subject'|'topic'|'started_at'|'completed_at'|'score'|'correct_count'|'incorrect_count'|'skipped_count'>;
type Metric = { subject:NATSubject; total:number; attempted:number; correct:number };
type ChapterMetric = Metric&{chapter:string;grade:11|12};
type Progress = {completed:number;mocks:number;correct:number;incorrect:number;skipped:number;elapsedSeconds:number;subjects:Metric[];chapters:ChapterMetric[];
  streams:{combination:string;completed:number;correct:number;attempted:number;best_score:number}[];
  recentMocks:{id:string;combination:string;completed_at:string;score:number;correct_count:number;incorrect_count:number;skipped_count:number;elapsed_seconds:number}[]};
type Data={catalogue:EntryCatalogue;attempt:EntryAttemptPublic|null;history:History[];progress:Progress};
const percentage=(a:number,b:number)=>b?Math.round(100*a/b):0;
const countAnswered=(a:EntryAttemptPublic)=>Object.keys(a.answers).length;
const labelAttempt=(a:Pick<EntryAttemptPublic,'mode'|'combination'|'subject'>)=>a.mode==='mock'?(NAT_COMBINATIONS.find(c=>c.id===a.combination)?.label || 'Full mock'):(a.subject?SUBJECT_LABELS[a.subject]:'Practice');
const fmtClock=(s:number)=>Math.floor(s/60).toString().padStart(2,'0')+':'+(s%60).toString().padStart(2,'0');
const field='w-full rounded-lg border bg-background px-3 py-2 text-sm';
const button='rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed';
const secondary='rounded-lg border bg-background px-4 py-2 text-sm font-semibold transition hover:bg-muted disabled:opacity-50';
async function request<T>(path:string,body?:unknown):Promise<T>{
  const response=await fetch('/api/nat'+path,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Unable to load entry-test preparation.');
  return data;
}
export function NATHub(){
  const [data,setData]=useState<Data|null>(null);
  const [attempt,setAttempt]=useState<EntryAttemptPublic|null>(null);
  const [variant,setVariant]=useState<NATVariant>('nat-ie');
  const [iaChoice,setIaChoice]=useState<NATIAChoice|''>('');
  const combination=variant==='nat-ia'?(iaChoice?'nat-ia-'+iaChoice:''):variant;
  const [mockTiming,setMockTiming]=useState<'official'|'custom'|'untimed'>('official');
  const [customMinutes,setCustomMinutes]=useState(String(NAT_BLUEPRINT.durationSeconds/60));
  const durationMinutes=mockTiming==='untimed'?null:mockTiming==='official'?NAT_BLUEPRINT.durationSeconds/60:Number(customMinutes);
  const validDuration=mockTiming!=='custom'||(customMinutes.trim()!==''&&durationMinutes!==null&&Number.isInteger(durationMinutes)&&durationMinutes>=1&&durationMinutes<=ENTRY_MAX_CUSTOM_MINUTES);
  const [subject,setSubject]=useState<NATSubject>('english');
  const [topic,setTopic]=useState('');
  const [practiceCount,setPracticeCount]=useState(10);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [initial,setInitial]=useState(true);
  const [questionIndex,setQuestionIndex]=useState(0);
  const currentAttempt=useRef<EntryAttemptPublic|null>(null);
  const actionInFlight=useRef(false);
  const questionHeading=useRef<HTMLHeadingElement>(null);
  const focusAfterAdvance=useRef(false);
  useEffect(()=>{
    if(focusAfterAdvance.current){
      focusAfterAdvance.current=false;
      questionHeading.current?.focus({preventScroll:true});
    }
  },[questionIndex]);
  const [onlyMistakes,setOnlyMistakes]=useState(false);
  const [confirmSubmit,setConfirmSubmit]=useState(false);
  const [now,setNow]=useState(Date.now());
  const [offset,setOffset]=useState(0);
  const router=useRouter();
  const searchParams=useSearchParams();
  const requestedTab=entryPortalTab(searchParams.get('tab'));
  const [tab,setTab]=useState<'prepare'|'progress'>(requestedTab);
  function selectTab(next:'prepare'|'progress'){
    setTab(next);router.replace(next==='progress'?'/entry-test/nat?tab=progress':'/entry-test/nat',{scroll:false});
  }
  const accept=useCallback((a:EntryAttemptPublic|null,reset=false)=>{
    currentAttempt.current=a;
    setAttempt(a);
    if(a){setNow(Date.now());setOffset(Date.parse(a.serverNow)-Date.now());}
    if(reset){setQuestionIndex(0);setOnlyMistakes(false);}
    setConfirmSubmit(false);
  },[]);
  const refresh=useCallback(async(showAttempt=true)=>{
    try{const d=await request<Data>('?action=dashboard');setData(d);if(showAttempt)accept(d.attempt,true);}
    catch(e){setError(e instanceof Error?e.message:'Unable to load entry tests.');}
    finally{setInitial(false);}
  },[accept]);
  useEffect(()=>{
    setTab(requestedTab);
    if(requestedTab==='progress')accept(null,true);
    void refresh(requestedTab==='prepare');
  },[requestedTab,accept,refresh]);
  useEffect(()=>{if(attempt?.status!=='in_progress'||!attempt.deadline_at)return;
    const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);
  },[attempt?.id,attempt?.status,attempt?.deadline_at]);
  const remaining=attempt?.deadline_at?Math.max(0,Math.ceil((Date.parse(attempt.deadline_at)-(now+offset))/1000)):null;
  const expired=remaining===0&&attempt?.status==='in_progress';
  const reloadAttempt=useCallback(async(id:string)=>{
    try{const d=await request<{attempt:EntryAttemptPublic}>('?action=attempt&id='+encodeURIComponent(id));accept(d.attempt);if(d.attempt.status==='completed')void refresh(false);}
    catch(e){setError(e instanceof Error?e.message:'Could not reload attempt.');}
  },[accept,refresh]);
  useEffect(()=>{if(expired&&attempt&&!busy)void reloadAttempt(attempt.id);},[expired,attempt,busy,reloadAttempt]);
  async function begin(body:unknown){
    setBusy(true);setError('');
    try{const d=await request<{attempt:EntryAttemptPublic}>('',body);accept(d.attempt,true);}
    catch(e){setError(e instanceof Error?e.message:'Unable to start.');}
    finally{setBusy(false);}
  }
  async function action(body:unknown,advance?:{index:number;option:number}){
    // A ref closes the gap before React commits the disabled buttons.
    if(!attempt||busy||actionInFlight.current)return;
    const id=attempt.id;
    actionInFlight.current=true;
    setBusy(true);setError('');
    try{
      const d=await request<{attempt:EntryAttemptPublic}>('',body);
      if(currentAttempt.current?.id!==id)return;
      accept(d.attempt);
      if(d.attempt.status==='completed')void refresh(false);
      // Only a confirmed, persisted nonblank answer advances. Do not submit
      // automatically, advance after a failed/stale save, or advance on Clear.
      if(advance&&d.attempt.id===id&&d.attempt.status==='in_progress'&&
        d.attempt.answers[String(advance.index)]===advance.option&&
        advance.index+1<d.attempt.questions.length){
        focusAfterAdvance.current=true;
        setQuestionIndex(advance.index+1);
      }
    }
    catch(e){
      if(currentAttempt.current?.id===id){
        setError(e instanceof Error?e.message:'Could not save answer.');
        await reloadAttempt(id);
      }
    }
    finally{actionInFlight.current=false;setBusy(false);}
  }
  async function viewResult(id:string){setBusy(true);setError('');try{const d=await request<{attempt:EntryAttemptPublic}>('?action=attempt&id='+encodeURIComponent(id));accept(d.attempt,true);}
    catch(e){setError(e instanceof Error?e.message:'Could not open result.');}finally{setBusy(false);}}
  if(initial)return <div className="max-w-4xl mx-auto rounded-2xl border bg-card p-8 text-muted-foreground">Loading verified entry-test preparation…</div>;
  const alert=error?<div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="h-4 w-4 mt-0.5 shrink-0"/>{error}</div>:null;
  if(attempt){
    const finished=attempt.status==='completed';
    const actualMinutes=attempt.deadline_at?(Date.parse(attempt.deadline_at)-Date.parse(attempt.started_at))/60000:null;
    const timingLabel=actualMinutes===null?'Untimed':actualMinutes===NAT_BLUEPRINT.durationSeconds/60?`Official timing · ${actualMinutes} minutes`:`Custom timing · ${actualMinutes} minutes`;
    const answered=countAnswered(attempt);
    const reviewIndices=attempt.questions.map((_,i)=>i).filter(i=>!onlyMistakes||attempt.answers[String(i)]!==attempt.questions[i]?.correctIndex);
    const displayIndex=reviewIndices.includes(questionIndex)?questionIndex:(reviewIndices[0]??0);
    const reviewPosition=reviewIndices.indexOf(displayIndex);
    const q=attempt.questions[displayIndex] || attempt.questions[0]!;
    return <main className="mx-auto max-w-6xl space-y-5">
      <header className="rounded-2xl border bg-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Entry preparation · NAT-I practice</p><h1 className="text-xl md:text-2xl font-bold">{labelAttempt(attempt)} {finished?'result':attempt.mode==='mock'?'mock exam':'practice'}</h1><p className="text-xs text-muted-foreground mt-1">{timingLabel}</p></div>
        <div className="flex gap-3 items-center">{!finished&&remaining!==null&&<div className="flex items-center gap-2 rounded-lg border px-3 py-2"><Clock3 className="h-4 w-4"/><span className="font-mono text-lg font-bold" aria-label="Time remaining">{fmtClock(remaining)}</span></div>}
          <button className={secondary} disabled={busy} onClick={()=>{accept(null,true);void refresh(false);}}> {finished?'Back to entry preparation':'Save & exit'}</button></div>
      </header>{alert}
      {finished&&<section className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="Result summary">
        {[[`${attempt.score}/${attempt.maxMarks}`,'Score'],[attempt.correct_count,'Correct'],[attempt.incorrect_count,'Incorrect'],[attempt.skipped_count,'Unanswered']].map(([v,l])=><div className="rounded-xl border bg-card p-4" key={l}><p className="text-muted-foreground text-sm">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}
      </section>}
      <div className="grid lg:grid-cols-[1fr_280px] gap-4">
        <section className="rounded-xl border bg-card p-5 space-y-5">
          {finished&&onlyMistakes&&!reviewIndices.length&&<p className="text-sm font-medium text-emerald-600">All answers correct. No wrong or skipped items to review.</p>}
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="text-sm text-muted-foreground">{SUBJECT_LABELS[q.subject]} · Grade {q.grade} · {q.chapter}</div><div className="font-semibold">{displayIndex+1} / {attempt.questions.length}</div></div>
          {q.passageText&&<article className="rounded-xl border bg-muted/30 p-4 space-y-2"><h3 className="font-semibold">English comprehension passage</h3><p className="whitespace-pre-wrap leading-relaxed break-words">{q.passageText}</p></article>}<h2 ref={questionHeading} tabIndex={-1} className="text-lg font-semibold whitespace-pre-wrap break-words focus:outline-none"><span className="sr-only">Question {displayIndex+1} of {attempt.questions.length}: </span><EntryText text={q.stem}/></h2>
          <div className="space-y-2" role="group" aria-label="Answer options">{q.options.map((option,index)=>{
            const selected=attempt.answers[String(displayIndex)]===index,correct=finished&&q.correctIndex===index,wrong=finished&&selected&&!correct;
            return <button key={displayIndex+':'+index} type="button" disabled={finished||busy||expired} aria-pressed={selected} className={`w-full text-left flex gap-3 rounded-xl border p-3 whitespace-pre-wrap break-words transition ${correct?'border-emerald-500 bg-emerald-500/10':wrong?'border-destructive bg-destructive/10':selected?'border-primary bg-primary/10':'hover:bg-muted'}`}
              onClick={event=>{if(event.detail>1)return;void action({action:'answer',id:attempt.id,revision:attempt.revision,index:displayIndex,option:index},{index:displayIndex,option:index});}}><span className="font-bold shrink-0">{String.fromCharCode(65+index)}.</span><span><EntryText text={option}/></span>{correct&&<CheckCircle2 className="h-4 w-4 ml-auto text-emerald-600 shrink-0"/>}</button>;
          })}</div>
          {finished?<div className="rounded-lg border bg-muted/30 p-4 text-sm"><strong>Answer review</strong><p className="mt-1">Correct answer: {q.correctIndex===undefined?'Unavailable':<EntryText text={q.options[q.correctIndex]||''}/>}</p><p className="mt-2 whitespace-pre-wrap break-words">{q.explanation?<EntryText text={q.explanation}/>: 'No detailed explanation is supplied in the verified source for this item.'}</p><p className="mt-2 text-xs text-muted-foreground">Source: {q.source}</p></div>:null}
          <div className="flex flex-wrap gap-2 justify-between">
            <button className={secondary} disabled={busy||reviewPosition<=0} onClick={()=>setQuestionIndex(reviewIndices[reviewPosition-1]??displayIndex)}>Previous</button>
            {!finished&&<button className={secondary} disabled={busy||expired||attempt.answers[String(displayIndex)]===undefined} onClick={()=>void action({action:'answer',id:attempt.id,revision:attempt.revision,index:displayIndex,option:null})}>Clear answer</button>}
            <button className={button} disabled={busy||reviewPosition<0||reviewPosition>=reviewIndices.length-1} onClick={()=>setQuestionIndex(reviewIndices[reviewPosition+1]??displayIndex)}>Next</button>
          </div>
        </section>
        <aside className="rounded-xl border bg-card p-4 space-y-4">
          <div className="flex justify-between"><h3 className="font-semibold">Question map</h3><span className="text-xs text-muted-foreground">{answered} answered</span></div>
          {finished&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={onlyMistakes} onChange={e=>setOnlyMistakes(e.target.checked)}/> Wrong & skipped only</label>}
          <div className="grid grid-cols-5 gap-1.5">{reviewIndices.map(i=>{
            const selected=questionIndex===i,answer=attempt.answers[String(i)],wasCorrect=finished&&answer===attempt.questions[i]?.correctIndex;
            return <button className={`h-9 rounded border text-xs font-semibold ${selected?'ring-2 ring-primary': ''} ${wasCorrect?'bg-emerald-500/15':finished&&answer!==undefined?'bg-destructive/10':answer!==undefined?'bg-primary/15':'bg-background'}`} disabled={busy} key={i} aria-label={'Question '+(i+1)} onClick={()=>setQuestionIndex(i)}>{i+1}</button>})}</div>
          {!finished&&!confirmSubmit&&<button className={button+' w-full'} disabled={busy} onClick={()=>setConfirmSubmit(true)}>{expired?'Finish expired test':'Submit test'}</button>}
          {!finished&&confirmSubmit&&<div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-2"><p>Submit your saved answers? Unanswered questions earn 0 marks. Your answers cannot be changed afterward.</p><button disabled={busy} className={button+' w-full'} onClick={()=>void action({action:'submit',id:attempt.id,revision:attempt.revision})}>Confirm submit</button><button className={secondary+' w-full'} disabled={busy} onClick={()=>setConfirmSubmit(false)}>Continue test</button></div>}
          {!finished&&<p className="text-xs text-muted-foreground">Each answer is saved before advancing. Use Previous to revise an answer. The server enforces the timed mock deadline, if selected.</p>}
        </aside>
      </div>
    </main>;
  }
  if(!data)return <main className="mx-auto max-w-4xl space-y-4">{alert}<button className={button} onClick={()=>void refresh()}>Try again</button></main>;
  const selectedCombination=getCombination(combination);
  const available=Boolean(combination&&data.catalogue.mockReady[combination]);
  const matchingTopics=data.catalogue.topics.filter(t=>t.subject===subject);
  const availablePractice=topic?matchingTopics.find(t=>t.id===topic)?.count||0:matchingTopics.filter(t=>t.label!=='Comprehension'||subject!=='english').reduce((sum,t)=>sum+t.count,0);
  const compPractice=subject==='english'&&topic.endsWith(':comprehension');
  const actualPracticeCount=compPractice?5:practiceCount;
  const p=data.progress, accuracy=percentage(p.correct,p.correct+p.incorrect);
  const weak=[...p.chapters].filter(c=>c.attempted>=5).sort((a,b)=>percentage(a.correct,a.attempted)-percentage(b.correct,b.attempted)||b.attempted-a.attempted).slice(0,8);
  const activeMock=p.recentMocks.filter(m=>m.combination===combination).at(-1);
  return <main className="max-w-6xl mx-auto space-y-6">
    <header className="rounded-2xl border bg-gradient-to-br from-violet-600/10 via-card to-emerald-500/10 p-6 md:p-8">
      <div className="flex items-center gap-2 text-primary text-sm font-semibold"><GraduationCap className="h-5 w-5"/> Entry Test Portal · Preparation</div>
      <h1 className="mt-2 text-3xl md:text-4xl font-bold tracking-tight">Prepare for your next step.</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Practice subject by subject, then attempt a realistic timed NAT mock. Your entry-test results stay entirely separate from your regular student, college, and board progress.</p>
      <div className="flex flex-wrap gap-2 mt-4 text-xs"><span className="rounded-full border bg-card px-3 py-1.5">NAT-I practice format</span><span className="rounded-full border bg-card px-3 py-1.5">90 questions · 120 minutes</span><span className="rounded-full border bg-card px-3 py-1.5">Practice scoring · +1 correct · 0 incorrect/blank</span></div>
      <a href={NAT_SOURCE} target="_blank" rel="noreferrer" className="text-xs inline-block mt-3 underline text-muted-foreground">Official NTS Category One paper pattern ↗</a>
    </header>
    <nav aria-label="Entry exam" className="flex gap-2"><Link className={secondary} href="/entry-test">ECAT</Link><Link className={secondary} href="/entry-test/mdcat">MDCAT</Link><span aria-current="page" className={button}>NAT-I</span></nav>
    <Link className={secondary+" inline-flex items-center gap-2"} href="/entry-test/study?exam=nat"><BookOpen className="h-4 w-4"/> Study MCQ notes</Link>
    {alert}
    <div className="flex gap-2"><button className={tab==='prepare'?button:secondary} onClick={()=>selectTab('prepare')}><BookOpen className="h-4 w-4 inline mr-1"/>Prepare</button><button className={tab==='progress'?button:secondary} onClick={()=>selectTab('progress')}><BarChart3 className="h-4 w-4 inline mr-1"/>My entry progress</button></div>
    {data.attempt?.status==='in_progress'&&<div className="flex items-center justify-between gap-2 rounded-xl border bg-primary/5 p-4"><span><strong>Unfinished attempt</strong><br/><span className="text-sm text-muted-foreground">{labelAttempt(data.attempt)}</span></span><button className={button} onClick={()=>void viewResult(data.attempt!.id)}>Resume attempt</button></div>}
    {tab==='prepare'?<>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border bg-card p-5 space-y-4"><div className="flex gap-3"><div className="rounded-xl bg-primary/10 p-3"><Clock3 className="h-5 w-5 text-primary"/></div><div><h2 className="font-bold text-lg">Full NAT Mock</h2><p className="text-sm text-muted-foreground">Exact published subject and subtopic quotas.</p></div></div>
          <label className="block text-sm font-medium">NAT-I variant<select className={field+' mt-1'} value={variant} onChange={e=>{setVariant(e.target.value as NATVariant);setIaChoice('');}}>{NAT_VARIANTS.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
          {variant==='nat-ia'&&<label className="block text-sm font-medium">Choose the NAT-IA subject<select className={field+' mt-1'} value={iaChoice} onChange={e=>setIaChoice(e.target.value as NATIAChoice|'')}><option value="">Choose Islamiyat or Ethics</option><option value="islamiyat">Islamiyat</option><option value="ethics">Ethics</option></select></label>}
          {selectedCombination&&<div className="space-y-2">{(data.catalogue.requirements[combination]||[]).map(r=><div key={r.subject+':'+r.chapter} className="flex justify-between gap-2 text-sm"><span>{SUBJECT_LABELS[r.subject]}{r.chapter?' · '+r.chapter:''}</span><span className={r.count<r.quota?'text-destructive':'text-muted-foreground'}>{r.quota} required · {r.count} ready</span></div>)}</div>}
          <p className="text-xs text-muted-foreground">English comprehension uses one complete original passage with five linked MCQs. No invented difficulty quota. Practice mock, not an official admission test.</p>
          <label className="block text-sm font-medium">Mock timing<select className={field+' mt-1'} value={mockTiming} onChange={e=>setMockTiming(e.target.value as typeof mockTiming)}><option value="official">Official timing (120 minutes)</option><option value="custom">Custom practice timing</option><option value="untimed">Untimed (no time limit)</option></select></label>
          {mockTiming==='custom'&&<label className="block text-sm font-medium">Custom minutes<input className={field+' mt-1'} type="number" inputMode="numeric" min={1} max={ENTRY_MAX_CUSTOM_MINUTES} step={1} value={customMinutes} onChange={e=>setCustomMinutes(e.target.value)} aria-invalid={!validDuration}/><span className="text-xs text-muted-foreground">Enter 1–{ENTRY_MAX_CUSTOM_MINUTES} minutes, or choose Untimed for no deadline.</span></label>}
          <button className={button+' w-full'} disabled={busy||!available||!validDuration} onClick={()=>void begin({action:'mock',combination,durationMinutes})}>{mockTiming==='untimed'?'Start untimed mock':mockTiming==='custom'?(validDuration?`Start ${durationMinutes}-minute mock`:'Enter valid custom minutes'):'Start 120-minute mock'}</button>
          {!available&&<p className="text-xs text-destructive">A full mock requires reviewed questions for every published subtopic quota and one complete English passage.</p>}
        </section>
        <section className="rounded-xl border bg-card p-5 space-y-4"><div className="flex gap-3"><div className="rounded-xl bg-emerald-500/10 p-3"><Target className="h-5 w-5 text-emerald-600"/></div><div><h2 className="font-bold text-lg">Subject & chapter practice</h2><p className="text-sm text-muted-foreground">Untimed practice with answer review.</p></div></div>
          <label className="block text-sm font-medium">Subject<select className={field+' mt-1'} value={subject} onChange={e=>{setSubject(e.target.value as NATSubject);setTopic('');}}>{NAT_SUBJECTS.map(s=><option key={s} value={s}>{SUBJECT_LABELS[s]} ({data.catalogue.counts[s]})</option>)}</select></label>
          <label className="block text-sm font-medium">Chapter / topic<select className={field+' mt-1'} value={topic} onChange={e=>setTopic(e.target.value)}><option value="">All available chapters</option>{matchingTopics.map(t=><option key={t.id} value={t.id}>Grade {t.grade} · {t.label} ({t.count})</option>)}</select></label>
          <label className="block text-sm font-medium">Questions<select className={field+' mt-1'} value={actualPracticeCount} disabled={compPractice} onChange={e=>setPracticeCount(Number(e.target.value))}>{(compPractice?[5]:[5,10,20,30]).map(n=><option key={n} value={n}>{n} questions</option>)}</select></label>
          <button className={button+' w-full'} disabled={busy||availablePractice<actualPracticeCount} onClick={()=>void begin({action:'practice',subject,topic:topic||null,count:actualPracticeCount})}>Start practice</button>
          {availablePractice<actualPracticeCount&&<p className="text-xs text-destructive">Only {availablePractice} verified questions are available for this selection.</p>}
        </section>
      </div>
      <section className="rounded-xl border bg-card p-5"><h2 className="font-bold text-lg">Verified question stock</h2><p className="text-sm text-muted-foreground mb-4">Only reviewed NAT-specific questions. The bank is separate from ECAT, MDCAT and regular studies. Questions are not advertised as past NAT papers.</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-2">{NAT_SUBJECTS.map(s=><div className="rounded-lg border p-3" key={s}><p className="text-xs text-muted-foreground">{SUBJECT_LABELS[s]}</p><p className="text-xl font-bold">{data.catalogue.counts[s]}</p></div>)}</div>
</section>
    </>:<>
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">{[[p.completed,'Completed entry attempts'],[p.mocks,'Full mocks'],[accuracy+'%','Accuracy on answered'],[Math.round(p.elapsedSeconds/60),'Elapsed minutes']].map(([v,l])=><div key={l} className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}</section>
      <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold flex items-center gap-2"><Sparkles className="h-4 w-4"/>NAT readiness evidence</h2><p className="text-sm text-muted-foreground">Recent mock results, not an admission prediction or guaranteed score.</p>
        {NAT_COMBINATIONS.map(c=>{const m=p.streams.find(s=>s.combination===c.id);return <div className="flex flex-wrap gap-2 justify-between py-2 border-b last:border-0 text-sm" key={c.id}><span>{c.label}</span><span className="font-medium">{m?`${m.completed} mock(s) · Best ${m.best_score}/90`:'No completed mocks yet'}</span></div>})}
        {activeMock&&<p className="text-xs text-muted-foreground">Latest mock: {activeMock.score}/90 in {Math.round(activeMock.elapsed_seconds/60)} minutes.</p>}
      </section>
      <div className="grid md:grid-cols-2 gap-4">
        <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold">Subject performance</h2>{p.subjects.length?p.subjects.map(s=><div key={s.subject}><div className="flex justify-between text-sm"><span>{SUBJECT_LABELS[s.subject]}</span><span>{s.correct}/{s.attempted} correct · {s.total-s.attempted} skipped</span></div><div className="h-2 mt-1 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{width:percentage(s.correct,s.attempted)+'%'}}/></div></div>):<p className="text-sm text-muted-foreground">Complete an entry practice session to see subject results.</p>}</section>
        <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold">Chapters to revisit</h2><p className="text-xs text-muted-foreground">Based on at least five answered questions per chapter.</p>{weak.length?weak.map(c=><div key={c.subject+':'+c.grade+':'+c.chapter} className="flex justify-between gap-2 border-b pb-2 text-sm"><span>{SUBJECT_LABELS[c.subject]} · {c.chapter}</span><span className="font-semibold">{percentage(c.correct,c.attempted)}%</span></div>):<p className="text-sm text-muted-foreground">Not enough chapter-level evidence yet.</p>}</section>
      </div>
      <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold">Recent mock score trend</h2>{p.recentMocks.length?<div className="flex items-end gap-1 h-32 overflow-x-auto border-b">{p.recentMocks.map(m=><div className="flex flex-col justify-end min-w-7 flex-1 h-full text-center" key={m.id} title={m.score+'/90 · '+NAT_COMBINATIONS.find(c=>c.id===m.combination)?.label}><span className="text-[10px]">{m.score}</span><div className="bg-violet-500/75 rounded-t" style={{height:Math.max(2,percentage(m.score,90))+'%'}}/></div>)}</div>:<p className="text-sm text-muted-foreground">Complete a full mock to start your score trend.</p>}</section>
      <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold">Attempt history</h2><p className="text-xs text-muted-foreground">Most recent 100 completed entry attempts. Open any result to review wrong and skipped questions.</p>
        {data.history.length?data.history.map(h=><div key={h.id} className="flex flex-wrap justify-between items-center gap-3 border-b pb-3 last:border-0"><div><p className="font-medium">{labelAttempt(h)}</p><p className="text-xs text-muted-foreground">{h.completed_at?new Date(h.completed_at).toLocaleDateString():''} · {h.correct_count} correct, {h.incorrect_count} wrong, {h.skipped_count} skipped</p></div><button className={secondary} disabled={busy} onClick={()=>void viewResult(h.id)}><RotateCcw className="h-3 w-3 inline mr-1"/>Review result</button></div>):<p className="text-sm text-muted-foreground">No attempts yet.</p>}</section>
    </>}
  </main>;
}
