'use client';
import {useEffect,useMemo,useState} from 'react';
import {questionTypes,emptyChapterCounts,combineChapterCounts,type ChapterCounts} from '@/lib/syllabus/policy';

type Book={id:string;title:string;grade_level:string;board:string;subject_id:string;subject_name:string};
type Node={id:string;parent_id:string|null;number:string|null;title:string;effective_enabled:boolean;depth:number;ancestor_ids:string[]};
type PublicQuestion={id:string;question_type:(typeof questionTypes)[number];question_text:string;options:string[];marks:number};
type Test={attemptId:string;bookId?:string;questions:PublicQuestion[]};
type TestResult={score:number;total:number;details:{id:string;correctIndex:number|null;modelAnswer:string;explanation:string}[]};
const btn='rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50';
const field='w-full rounded-lg border bg-background p-3';
const labels={mcq:'MCQs',short:'Short questions',long:'Long questions',numerical:'Numericals'};
const caps={mcq:50,short:30,long:20,numerical:20};
const sum=(c:ChapterCounts)=>Object.values(c).reduce((a,b)=>a+b,0);
const gradeLabel=(g:string)=>'Class '+g.replace(/^GRADE_/,'');
const chapterLabel=(n:Node)=>n.number&&!n.title.startsWith(n.number+' ')?n.number+' '+n.title:n.title;
async function request(url:string,init?:RequestInit){const r=await fetch(url,{cache:'no-store',...init});const j=await r.json();if(!r.ok)throw Error((j.error||'Request failed')+(j.shortages?' Missing: '+Object.entries(j.shortages).map(([t,n])=>t+': '+n).join(', '):''));return j;}

export type SyllabusMode='test'|'full'|'guess'|'practice'|'diagnostic'|'flashcards';
const modes:Record<SyllabusMode,{title:string;description:string;counts:{mcq:number;short:number;long:number;numerical:number}}> = {
 test:{title:'Smart Syllabus',description:'Create a test from approved questions in your selected book or topic.',counts:{mcq:10,short:0,long:0,numerical:0}},
 full:{title:'Full Test',description:'Choose an entire approved book or chapter and customize every question count. Marks are calculated from the approved questions.',counts:{mcq:15,short:6,long:3,numerical:0}},
 guess:{title:'Guess Paper / Revision',description:'A revision paper sampled from approved questions, not an AI prediction or a guarantee of exam appearance.',counts:{mcq:8,short:5,long:3,numerical:0}},
 practice:{title:'Adaptive Practice',description:'Select your book, topic and question categories. Only approved source questions are included.',counts:{mcq:10,short:0,long:0,numerical:0}},
 diagnostic:{title:'Syllabus Self-assessment',description:'Assess one approved book at a time. This replaces the legacy diagnostic question source; a cross-subject mastery report is not generated here.',counts:{mcq:5,short:0,long:0,numerical:0}},
 flashcards:{title:'Syllabus Flashcard Review',description:'Review approved question and answer pairs. This is a review session, not a saved spaced-repetition deck.',counts:{mcq:5,short:5,long:0,numerical:0}},
};
export function SyllabusStudyHub({mode='test'}:{mode?:SyllabusMode}){
 const config=modes[mode];
 const [topicId,setTopicId]=useState('');
 const [selectionMode,setSelectionMode]=useState<'individual'|'wholeGroup'>('individual');
 const [history,setHistory]=useState<Array<{id:string;title:string;createdAt:string;submittedAt:string|null}>>([]);
 async function refreshHistory(){try{const j=await request('/api/syllabus?history=1');setHistory(j.history||[]);}catch{/* history is optional */}}
 useEffect(()=>{void refreshHistory();},[]);
 const [books,setBooks]=useState<Book[]>([]),[grade,setGrade]=useState(''),[book,setBook]=useState('');
 const [nodes,setNodes]=useState<Node[]>([]),[availability,setAvailability]=useState<Record<string,ChapterCounts>>({}),[chapterIds,setChapterIds]=useState<string[]>([]);
 const [counts,setCounts]=useState<ChapterCounts>(config.counts);
 const [test,setTest]=useState<Test|null>(null),[answers,setAnswers]=useState<Record<string,number|string>>({}),[result,setResult]=useState<TestResult|null>(null);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[catalogLoading,setCatalogLoading]=useState(true),[chaptersLoading,setChaptersLoading]=useState(false);
 const chosenBook=books.find(b=>b.id===book),activeGrade=grade||chosenBook?.grade_level||'';
 const grades=useMemo(()=>[...new Set(books.map(b=>b.grade_level))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),[books]);
 const subjects=books.filter(b=>b.grade_level===activeGrade).sort((a,b)=>a.subject_name.localeCompare(b.subject_name));
 const chapters=nodes.filter(n=>n.parent_id===null);
 const usable=chapters.filter(n=>n.effective_enabled&&sum(availability[n.id]??emptyChapterCounts())>0);
 const selected=chapterIds.filter(id=>usable.some(n=>n.id===id));
 const topics=selected.length===1?nodes.filter(n=>n.id!==selected[0]&&n.ancestor_ids?.includes(selected[0]!)):[];
 const activeTopic=topics.find(n=>n.id===topicId&&n.effective_enabled&&sum(availability[n.id]??emptyChapterCounts())>0);
 const available=activeTopic?(availability[activeTopic.id]??emptyChapterCounts()):combineChapterCounts(selected,availability);
 const shortages=questionTypes.filter(t=>counts[t]>available[t]);
 const canGenerate=!busy&&!catalogLoading&&!chaptersLoading&&!!book&&selected.length>0&&(selectionMode==='wholeGroup'||(sum(counts)>0&&!shortages.length));

 function clearTest(){setTest(null);setResult(null);setAnswers({});setMessage('');}
 function clearChapters(){setNodes([]);setAvailability({});setChapterIds([]);setTopicId('');}
 useEffect(()=>{let live=true;request('/api/syllabus').then(j=>{if(live)setBooks(j.books??[]);}).catch(e=>{if(live)setMessage(e.message);}).finally(()=>{if(live)setCatalogLoading(false);});return()=>{live=false;};},[]);
 useEffect(()=>{const id=new URLSearchParams(window.location.search).get('attemptId');if(!id)return;let live=true;setBusy(true);request('/api/syllabus?attemptId='+encodeURIComponent(id)).then(j=>{if(live){setBook(j.bookId);setTest(j);setAnswers({});setResult(j.result||null);}}).catch(e=>{if(live)setMessage(e.message);}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[]);
 useEffect(()=>{if(!book){setChaptersLoading(false);return;}let live=true;setChaptersLoading(true);request('/api/syllabus?bookId='+encodeURIComponent(book)).then(j=>{if(live){setBooks(j.books??[]);setNodes(j.nodes??[]);setAvailability(j.availability??{});}}).catch(e=>{if(live)setMessage(e.message);}).finally(()=>{if(live)setChaptersLoading(false);});return()=>{live=false;};},[book]);

 async function openSaved(id:string){setBusy(true);setMessage('');try{const j=await request('/api/syllabus?attemptId='+encodeURIComponent(id));setBook(j.bookId);setTest(j);setAnswers({});setResult(j.result||null);}catch(e){setMessage(e instanceof Error?e.message:'Attempt unavailable');}finally{setBusy(false);}}
 async function run(body:unknown,submit=false){setBusy(true);setMessage('');try{const j=await request('/api/syllabus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(submit)setResult(j.result);else{setTest(j);setAnswers({});setResult(null);}void refreshHistory();}catch(e){setMessage(e instanceof Error?e.message:'Unable to complete request');}finally{setBusy(false);}}
 return <main className="mx-auto max-w-4xl p-4 space-y-5">
 <header><h1 className="text-2xl font-bold">{config.title}</h1><p className="text-muted-foreground">{config.description} Choose one or more chapters. Disabled topics are skipped.</p></header>
 {message&&<p role="alert" className="rounded-lg border p-3">{message}</p>}
 <section className="rounded-xl border p-4 space-y-5">
 <div className="grid gap-3 sm:grid-cols-2">
 <label className="block space-y-1"><span>1. Class</span><select className={field} value={activeGrade} disabled={busy||catalogLoading} onChange={e=>{setGrade(e.target.value);setBook('');clearChapters();clearTest();}}><option value="">{catalogLoading?'Loading classes…':'Select class'}</option>{grades.map(g=><option key={g} value={g}>{gradeLabel(g)}</option>)}</select></label>
 <label className="block space-y-1"><span>2. Subject</span><select className={field} value={book} disabled={busy||!activeGrade} onChange={e=>{setGrade(activeGrade);setBook(e.target.value);clearChapters();clearTest();}}><option value="">Select subject</option>{subjects.map(b=><option key={b.id} value={b.id}>{b.subject_name}{subjects.filter(x=>x.subject_id===b.subject_id).length>1?' — '+b.title+' · '+b.board:''}</option>)}</select></label>
 </div>
 <fieldset className="space-y-2" disabled={!book||busy||chaptersLoading}>
 <div className="flex flex-wrap items-center justify-between gap-2"><legend className="font-medium">3. Chapters</legend>{usable.length>0&&<div className="flex gap-2 text-sm"><button type="button" className="rounded border px-2 py-1" onClick={()=>{setChapterIds(usable.map(n=>n.id));setTopicId('');clearTest();}}>Select all</button><button type="button" className="rounded border px-2 py-1" onClick={()=>{setChapterIds([]);setTopicId('');clearTest();}}>Clear</button></div>}</div>
 {!book?<p className="text-sm text-muted-foreground">Choose a class and subject first.</p>:chaptersLoading?<p className="text-sm text-muted-foreground">Loading chapters and approved question counts…</p>:!chapters.length?<p className="text-sm text-muted-foreground">No chapters available for this subject.</p>:<div className="max-h-80 overflow-auto rounded-lg border divide-y">{chapters.map(n=>{const c=availability[n.id]??emptyChapterCounts(),enabled=n.effective_enabled&&sum(c)>0;return <label key={n.id} className={'flex items-start gap-3 p-3 '+(!enabled?'opacity-60':'cursor-pointer')}><input className="mt-1" type="checkbox" checked={selected.includes(n.id)} disabled={!enabled} onChange={e=>{const checked=e.target.checked;setChapterIds(ids=>checked?[...new Set([...ids,n.id])]:ids.filter(id=>id!==n.id));setTopicId('');clearTest();}}/><span className="min-w-0 flex-1"><span className="block" dir="auto">{chapterLabel(n)}</span><span className="block text-xs text-muted-foreground">{!n.effective_enabled?'Excluded or unavailable':!sum(c)?'No approved questions yet':questionTypes.map(t=>labels[t]+': '+c[t]).join(' · ')}</span></span></label>;})}</div>}
 {book&&!chaptersLoading&&!usable.length&&<p role="status" className="text-sm text-muted-foreground">This subject has no approved questions from active chapters yet. It cannot generate a test until the question bank is ready.</p>}
 {selected.length>0&&<p className="text-sm text-muted-foreground">{selected.length} chapter(s) selected · {sum(available)} questions available</p>}
 </fieldset>
 {selected.length===1&&<label className="block space-y-1"><span>Topic / sub-topic / exercise / juz (optional)</span><select className={field} value={activeTopic?.id??''} disabled={busy} onChange={e=>{setTopicId(e.target.value);clearTest();}}><option value="">Entire selected chapter</option>{topics.map(n=><option key={n.id} value={n.id} disabled={!n.effective_enabled||!sum(availability[n.id]??emptyChapterCounts())}>{'  '.repeat(Math.min(n.depth,8))}{chapterLabel(n)}{!n.effective_enabled?' — Skipped':!sum(availability[n.id]??emptyChapterCounts())?' — No approved questions':''}</option>)}</select></label>}
 <label className="block space-y-1"><span>Selection mode</span><select className={field} value={selectionMode} disabled={busy} onChange={e=>{setSelectionMode(e.target.value as 'individual'|'wholeGroup');clearTest();}}><option value="individual">Individual questions</option><option value="wholeGroup">Complete question / all juz</option></select></label>
 {selectionMode==='individual'&&<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{questionTypes.map(t=><label key={t} className="block space-y-1"><span>{labels[t]}</span><input type="number" min={0} max={Math.min(caps[t],available[t])} disabled={!selected.length||busy} className={field} value={counts[t]} onChange={e=>setCounts(c=>({...c,[t]:Math.max(0,Math.min(caps[t],Math.trunc(Number(e.target.value)||0)))}))}/><span className="block text-xs text-muted-foreground">Available: {available[t]}</span></label>)}</div>}
 {selectionMode==='individual'&&!!selected.length&&!!shortages.length&&<div role="status" className="rounded-lg border p-3 text-sm">Requested counts exceed the approved pool: {shortages.map(t=>labels[t]+' '+counts[t]+'/'+available[t]).join(', ')}. <button type="button" className="underline" disabled={busy} onClick={()=>setCounts(c=>({...c,...Object.fromEntries(questionTypes.map(t=>[t,Math.min(c[t],available[t])]))}))}>Use available counts</button></div>}
 <button className={btn} disabled={!canGenerate} onClick={()=>run({bookId:book,chapterIds:selected,nodeId:activeTopic?.id,counts,mode:selectionMode})}>{busy?'Working…':mode==='flashcards'?'Start review':mode==='guess'?'Generate revision paper':'Generate test'}</button>
 </section>
 <section className="rounded-xl border p-4 space-y-2"><h2 className="font-semibold">Saved approved attempts</h2>{history.length===0&&<p className="text-xs text-muted-foreground">No approved attempts yet.</p>}{history.map(a=><button key={a.id} type="button" disabled={busy} onClick={()=>void openSaved(a.id)} className="block w-full rounded-lg border px-3 py-2 text-left text-sm">{a.title} · {a.submittedAt?'Submitted':'In progress'} · {new Date(a.createdAt).toLocaleDateString()}</button>)}</section>
  {test&&<section className="space-y-3"><h2 className="text-xl font-semibold">{mode==='flashcards'?'Your review cards':'Your test'}</h2><p className="text-sm text-muted-foreground">Total marks: {test.questions.reduce((sum,q)=>sum+q.marks,0)}</p>{test.questions.map((q:PublicQuestion,i:number)=><article className="rounded-xl border p-4 space-y-2" key={q.id}><p dir="auto" className="font-medium whitespace-pre-wrap">{i+1}. {q.question_text}</p><p className="text-xs text-muted-foreground">{q.question_type.toUpperCase()} · {q.marks} mark(s)</p>{mode==='flashcards'&&!result?null:q.question_type==='mcq'?q.options.map((o:string,j:number)=><label key={j} className="block"><input type="radio" name={q.id} checked={answers[q.id]===j} disabled={!!result} onChange={()=>setAnswers(a=>({...a,[q.id]:j}))}/> {o}</label>):<textarea dir="auto" aria-label="Your written answer" className="w-full rounded-lg border bg-background p-2" value={answers[q.id]??''} disabled={!!result} onChange={e=>setAnswers(a=>({...a,[q.id]:e.target.value}))}/>} {result&&(()=>{const d=result.details.find((x:TestResult['details'][number])=>x.id===q.id);return d?<div className="rounded-lg border p-2 text-sm">{d.correctIndex!==null?<p>Correct option: {q.options[d.correctIndex]}</p>:<p dir="auto" className="whitespace-pre-wrap">Model answer: {d.modelAnswer||'Teacher review required.'}</p>}<p>{d.explanation}</p></div>:null;})()}</article>)}{result?<div className="rounded-xl border p-4">MCQ score: {result.score}/{result.total}. Written answers require self-review or teacher review.</div>:<button className={btn} disabled={busy} onClick={()=>run({action:'submit',attemptId:test.attemptId,answers},true)}>{mode==='flashcards'?'Reveal approved answers':'Submit test'}</button>}</section>}
 </main>;
}
