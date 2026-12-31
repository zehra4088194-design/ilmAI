'use client';
import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';
import {AlertCircle,CheckCircle2,ClipboardCheck,FileJson,GraduationCap,ShieldCheck} from 'lucide-react';
import type {EntryImportQuestion,EntryPassageImport,ImportIssue} from '@/lib/entry-test/admin-validation';
type Blueprint={version:string;exam_code:string;label:string;status:string;revision:number;source_url:string;configuration:{durationSeconds?:number;questions?:number;marksCorrect?:number;combinations?:Array<{id:string;sections:Record<string,number>}>}};
type Batch={id:string;label:string;exam_version:string;status:'draft'|'approved'|'rejected'|'retired';item_count:number;created_at:string;review_note:string|null;retirement_note?:string|null};
type Details={batch:Batch;passage?:EntryPassageImport|null;items:{position:number;question:EntryImportQuestion}[]};
type Dashboard={blueprints:Blueprint[];batches:Batch[];catalogueCount:number;englishPassageGroups:number};
const primary='rounded-lg bg-primary px-4 py-2 font-semibold text-sm text-primary-foreground disabled:opacity-40';
const secondary='rounded-lg border px-4 py-2 font-semibold text-sm hover:bg-muted disabled:opacity-40';
const field='w-full rounded-lg border bg-background p-3 text-sm';
const issueLabel:Record<string,string>={invalid_batch:'Upload a JSON array of 1–100 records.',invalid_question:'Malformed question or required provenance missing.',invalid_options:'Four distinct nonempty choices required.',invalid_explanation:'A reviewed explanation is required.',duplicate_in_batch:'Duplicate stem in this import.',duplicate_existing:'Already in the entry catalogue or another pending batch.',invalid_passage:'Supply one authorized passage (80–4000 characters), source and rights evidence.',passage_requires_ten:'A passage needs exactly ten English questions at the same grade.',duplicate_passage:'The same passage is already pending or active.'};
async function api<T>(query='',body?:unknown):Promise<T>{
 const r=await fetch('/api/admin/entry-test'+query,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await r.json();if(!r.ok&&!Array.isArray(result.errors))throw Error(result.error||'Entry Test administration unavailable.');return result;
}
export function EntryBankAdministration(){
 const [data,setData]=useState<Dashboard|null>(null),[details,setDetails]=useState<Details|null>(null);
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [json,setJson]=useState(''),[label,setLabel]=useState(''),[rights,setRights]=useState(false);
 const [kind,setKind]=useState<'standalone'|'passage'>('standalone'),[passageJson,setPassageJson]=useState('');
 const [checked,setChecked]=useState(false),[issues,setIssues]=useState<ImportIssue[]>([]),[validatedCount,setValidatedCount]=useState(0);
 const [review,setReview]=useState(false),[note,setNote]=useState('');
 const reload=useCallback(async()=>{try{setData(await api<Dashboard>());}catch(e){setError(e instanceof Error?e.message:'Unable to load');}},[]);
 useEffect(()=>{void reload();},[reload]);
 function resetValidation(){setChecked(false);setIssues([]);setValidatedCount(0);}
 async function validate(stage=false){
  setBusy(true);setError('');setMessage('');setIssues([]);
  try{
   const items:unknown=JSON.parse(json);
   const passage=kind==='passage'?JSON.parse(passageJson):undefined;
   if(stage&&!checked)throw Error('Validate the current import first.');
   const result=await api<{valid:boolean;errors?:ImportIssue[];batchId?:string}>('',stage?{action:'stage',label,items,rightsConfirmed:rights,...(passage?{passage}:{})}:{action:'validate',items,...(passage?{passage}:{})});
   if(!result.valid){setChecked(false);setIssues(result.errors||[]);return;}
   if(stage){setMessage('Draft saved. Nothing is available to students until an explicit review approval.');setJson('');setPassageJson('');setLabel('');setRights(false);resetValidation();await reload();if(result.batchId)await loadBatch(result.batchId);}
   else {setChecked(true);setValidatedCount(Array.isArray(items)?items.length:0);setMessage('Structural and duplicate checks passed. A human must still review every answer, explanation and source.');}
  }catch(e){resetValidation();setError(e instanceof Error?e.message:'Unable to validate import.');}
  finally{setBusy(false);}
 }
 async function loadBatch(id:string){
  setNote('');setReview(false);setError('');
  try{setDetails(await api<Details>('?batch='+encodeURIComponent(id)));}catch(e){setError(e instanceof Error?e.message:'Unable to open draft.');}
 }
 async function reviewBatch(decision:'approved'|'rejected'|'retired'){
  if(!details||!review)return;
  setBusy(true);setError('');setMessage('');setIssues([]);
  try{
   const result=await api<{valid:boolean;errors?:ImportIssue[]}>('',{action:'review',batchId:details.batch.id,decision,expectedCount:details.batch.item_count,note,reviewConfirmed:review});
   if(!result.valid){setIssues(result.errors||[]);return;}
   setMessage(decision==='approved'?'Reviewed draft approved for the entry catalog only. Student availability refreshes shortly.':decision==='retired'?'Approved batch retired for future tests. Prior submitted records are preserved.':'Draft rejected. No questions activated.');
   await loadBatch(details.batch.id);await reload();
  }catch(e){setError(e instanceof Error?e.message:'Review failed.');}finally{setBusy(false);}
 }
 return <div className="mx-auto max-w-6xl space-y-6">
  <header className="rounded-2xl border bg-card p-6"><p className="text-xs uppercase tracking-widest text-muted-foreground">Standalone Entry Preparation</p><h1 className="flex items-center gap-3 text-2xl font-bold mt-2"><GraduationCap className="h-7 w-7 text-primary"/>Entry Test Bank Administration</h1><p className="text-sm text-muted-foreground mt-2">Manage a separate question inventory and review workflow. Nothing in the College, Smart Syllabus, board progress or wallet is changed here.</p></header>
  <nav aria-label="Exam bank" className="flex gap-2"><span aria-current="page" className={primary}>ECAT bank</span><Link className={secondary} href="/admin/entry-test/mdcat">MDCAT bank</Link><Link className={secondary} href="/admin/entry-test/nat">NAT-I bank</Link></nav>
  {error&&<p role="alert" className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="h-4 w-4 inline mr-2"/>{error}</p>}
  {message&&<p role="status" className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm"><CheckCircle2 className="h-4 w-4 inline mr-2"/>{message}</p>}
  {issues.length>0&&<div role="alert" className="rounded-lg border border-destructive/50 p-4"><h2 className="font-semibold">Validation issues</h2><ul className="mt-2 space-y-1 text-sm">{issues.map((i,index)=><li key={index}>{i.row?('Row '+i.row+': '):''}{issueLabel[i.code]||i.code}</li>)}</ul></div>}
  {!data?<button className={secondary} disabled={busy} onClick={()=>void reload()}>Reload admin catalogue</button>:<>
   <div className="grid sm:grid-cols-4 gap-3">
    <section className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Current eligible catalogue</p><strong className="text-2xl">{data.catalogueCount}</strong></section>
    <section className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Ready English passage groups</p><strong className="text-2xl">{data.englishPassageGroups}</strong></section>
    <section className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Recent pending drafts</p><strong className="text-2xl">{data.batches.filter(b=>b.status==='draft').length}</strong></section>
    <section className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Blueprint versions</p><strong className="text-2xl">{data.blueprints.length}</strong></section>
   </div>
   <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold"><ShieldCheck className="inline h-5 w-5 mr-2"/>Versioned exam blueprints</h2><p className="text-sm text-muted-foreground">Only the existing ECAT practice version is implemented. Future exams require a verified official pattern and tested scoring adapter before activation.</p>
    {data.blueprints.map(b=><div className="rounded-lg border p-4" key={b.version}><strong>{b.label}</strong> <span className="rounded border px-2 py-0.5 text-xs">{b.status}</span><p className="text-sm text-muted-foreground">{b.version} · revision {b.revision} · {b.configuration.questions??'Unconfigured'} questions · {b.configuration.durationSeconds?b.configuration.durationSeconds/60+' minutes':'Not configured'}</p><p className="text-xs break-all text-muted-foreground mt-1">{b.source_url}</p></div>)}
   </section>
   <section className="rounded-xl border bg-card p-5 space-y-4"><h2 className="font-bold text-lg"><FileJson className="inline h-5 w-5 mr-2"/>Validate & stage a batch</h2>
    <p className="text-sm text-muted-foreground">Submit 1–100 original, licensed or public-domain MCQs per JSON array. No scraping or automatic generation. Validation does not activate questions.</p>
    <details className="rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-semibold">Required fields</summary><p className="mt-2">Each record: subject, grade (11 or 12), chapter, stem, options (exactly four strings), correctIndex (0–3), explanation, source, rights (original / licensed / public-domain), rightsEvidence. Subject values: math, physics, chemistry, computer-science, biology, statistics, english.</p><p className="mt-1">Rights evidence should identify how the original wording was authored or the applicable permission/license.</p></details>
    <label className="block text-sm font-medium">Import kind<select aria-label="Import kind" className={field} value={kind} onChange={e=>{setKind(e.target.value as 'standalone'|'passage');resetValidation();}}><option value="standalone">Standalone practice MCQs</option><option value="passage">ECAT English comprehension group (1 paragraph + 10 questions)</option></select></label>
    {kind==='passage'&&<label className="block text-sm font-medium space-y-1">Passage metadata JSON<span className="block text-xs text-muted-foreground">Fields: text (one paragraph), source, rights, rightsEvidence. The question JSON must contain exactly ten English questions based on this paragraph.</span><textarea aria-label="Passage metadata JSON" className={field+' min-h-36 font-mono'} value={passageJson} onChange={e=>{setPassageJson(e.target.value);resetValidation();}} placeholder="Paste authorized passage metadata"/></label>}
    <label className="block text-sm font-medium">Draft label<input aria-label="Draft label" className={field} value={label} onChange={e=>setLabel(e.target.value)} maxLength={120} placeholder="Name your import"/></label>
    <label className="block text-sm font-medium">Question JSON<textarea aria-label="Question JSON" className={field+' min-h-48 font-mono'} value={json} onChange={e=>{setJson(e.target.value);resetValidation();}} placeholder="Paste a JSON array of authorized questions"/></label>
    <div className="flex flex-wrap items-center gap-2"><button disabled={busy||!json.trim()||(kind==='passage'&&!passageJson.trim())} className={secondary} onClick={()=>void validate()}>Validate JSON</button>{checked&&<span className="text-sm text-emerald-600 font-semibold">{validatedCount} structurally valid</span>}</div>
    <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)} className="mt-1"/>I have permission to use every question and supplied the evidence.</label>
    <button disabled={busy||!checked||!rights||!label.trim()} className={primary} onClick={()=>void validate(true)}>Save as private draft</button>
   </section>
   <section className="rounded-xl border bg-card p-5 space-y-3"><h2 className="font-bold text-lg"><ClipboardCheck className="inline h-5 w-5 mr-2"/>Recent import batches</h2><p className="text-xs text-muted-foreground">Latest 100 batches. Questions remain private until approved.</p>{data.batches.length?data.batches.map(b=><div key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"><div><strong>{b.label}</strong><p className="text-xs text-muted-foreground">{b.status} · {b.item_count} questions</p></div><button className={secondary} disabled={busy} onClick={()=>void loadBatch(b.id)}>Open batch</button></div>):<p className="text-sm text-muted-foreground">No import batches yet.</p>}</section>
   {details&&<section className="rounded-xl border bg-card p-5 space-y-4"><h2 className="font-bold text-lg">Review {details.batch.label}</h2><p className="text-sm text-muted-foreground">{details.batch.status} · {details.batch.item_count} questions · {details.batch.exam_version}</p>
    {details.passage&&<article className="rounded-lg border bg-muted/30 p-4 space-y-2"><h3 className="font-semibold">One shared English paragraph</h3><p className="whitespace-pre-wrap">{details.passage.text}</p><p className="text-xs">Source: {details.passage.source} · {details.passage.rights} · {details.passage.rightsEvidence}</p></article>}{details.items.map(i=><article className="rounded-lg border p-4 space-y-2 text-sm" key={i.position}><p className="text-muted-foreground">{i.position}. {i.question.subject} · Grade {i.question.grade} · {i.question.chapter}</p><p className="font-semibold whitespace-pre-wrap">{i.question.stem}</p><ol className="list-decimal ml-5 space-y-1">{i.question.options.map((v,n)=><li key={n} className={n===i.question.correctIndex?'font-semibold text-emerald-600':''}>{v}{n===i.question.correctIndex?' (key)':''}</li>)}</ol><p><strong>Explanation:</strong> {i.question.explanation}</p><p><strong>Provenance:</strong> {i.question.source}</p><p><strong>Rights:</strong> {i.question.rights} · {i.question.rightsEvidence}</p></article>)}
    {(details.batch.status==='draft'||details.batch.status==='approved')&&<div className="space-y-3 border-t pt-4"><label className="block text-sm font-medium">Review note<textarea aria-label="Review note" className={field} value={note} maxLength={1000} onChange={e=>setNote(e.target.value)} placeholder="Document the review and decision"/></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)} className="mt-1"/>I reviewed the full draft, answer keys, explanations and source rights, and confirm this decision.</label><div className="flex flex-wrap gap-3">{details.batch.status==='draft'?<><button disabled={busy||!review||note.trim().length<8} className={primary} onClick={()=>void reviewBatch('approved')}>Approve & activate batch</button><button disabled={busy||!review||note.trim().length<8} className={secondary} onClick={()=>void reviewBatch('rejected')}>Reject batch</button></>:<button disabled={busy||!review||note.trim().length<8} className={secondary} onClick={()=>void reviewBatch('retired')}>Retire approved batch</button>}</div></div>}
    {details.batch.review_note&&<p className="text-sm text-muted-foreground">Review note: {details.batch.review_note}</p>}{details.batch.retirement_note&&<p className="text-sm text-muted-foreground">Retirement note: {details.batch.retirement_note}</p>}</section>}
  </>}
 </div>;
}
