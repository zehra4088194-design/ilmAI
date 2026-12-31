'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {z} from 'zod';
import {groupPastPapers,pastPaperSchema,safePastPaperUrl,type PastPaper} from '@/lib/entry-test/past-papers';
export function PastPapers({exam}:{exam:'mdcat'|'ecat'|'nat'}){
  const [rows,setRows]=useState<PastPaper[]|null>(null);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    setRows(null);setError(false);
    void (async()=>{try{
      const response=await fetch('/api/entry-test/past-papers?exam='+exam,{cache:'no-store',signal:abort.signal});
      if(!response.ok)throw Error('Unavailable');
      const data=z.object({papers:z.array(pastPaperSchema)}).parse(await response.json());
      if(data.papers.some(r=>r.exam!==exam))throw Error('Invalid response');
      if(!abort.signal.aborted)setRows(data.papers);
    }catch{if(!abort.signal.aborted)setError(true);}})();
    return ()=>abort.abort();
  },[exam,retry]);
  return <main className="mx-auto max-w-5xl space-y-5">
    <header className="rounded-2xl border bg-card p-5 sm:p-8 space-y-3">
      <Link href={exam==='ecat'?'/entry-test':'/entry-test/'+exam} className="text-sm text-primary underline">Back to preparation</Link>
      <h1 className="text-2xl font-bold sm:text-3xl">{exam.toUpperCase()} Past Papers</h1>
      <p className="text-sm text-muted-foreground">Open the original source and its matching answer key where available. These external study references are separate from your practice bank, mock tests and progress.</p>
      <p className="text-sm text-muted-foreground">Legacy papers follow older syllabi. ECAT source indexes may contain unofficial reconstructions, and the official demonstration is not a released paper. Different codes may contain reordered questions; they are not counted as new practice questions. No questions are copied or scored here.</p>
    </header>
    {error?<div role="alert" className="rounded-xl border p-4">Past papers could not be loaded. <button className="ml-2 underline text-primary" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:
    rows===null?<p role="status">Loading past papers…</p>:rows.length===0?<p>No verified source links are currently available.</p>:
    groupPastPapers(rows).map(group=><section aria-label={group.body+' '+group.year} key={group.id} className="rounded-2xl border bg-card p-4 sm:p-6 space-y-3">
      <div className="flex items-center flex-wrap gap-2"><h2 className="text-lg font-semibold">{group.body}{exam==='mdcat'?' · '+group.year:''}</h2><span className="rounded-full border px-2 py-1 text-xs">{group.syllabus==='legacy'?'Legacy syllabus':group.syllabus==='current'?'Current syllabus':'Syllabus not verified'}</span></div>
      {group.distinctCount!==null&&<p className="text-sm text-muted-foreground">{group.distinctCount} distinct questions across {group.versions.length} versions</p>}
      <div className="grid gap-3 sm:grid-cols-2">{group.versions.map(row=><article key={row.version} className="rounded-xl border p-4 space-y-2">
        <h3 className="font-semibold">{exam==='mdcat'?'Version ':''}{row.version}</h3>
        <p className="text-sm">{({official:'Official source',partial_scan:'Incomplete third-party scan',reviewed_scan:'Reviewed third-party scan',official_demo:'Official mock demonstration',official_pattern:'Official format reference',reconstruction:'Third-party reconstruction',external_archive:'Third-party archive'})[row.source_type]}</p>
        <p className="text-sm text-muted-foreground">{row.question_count!==null?row.question_count+' numbered questions':row.expected_count!==null?row.expected_count+' expected questions; incomplete source':'Reference only; question count not verified'}</p>
        <p className="text-xs text-muted-foreground">{row.verification_note}</p>
        <div className="flex flex-wrap gap-2">
          {safePastPaperUrl(row.paper_url)&&<a href={row.paper_url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Open source ↗</a>}
          {row.key_status==='verified'&&row.key_url&&safePastPaperUrl(row.key_url)?<a href={row.key_url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="rounded-lg border px-3 py-2 text-sm">Official answer key ↗</a>:<span className="px-2 py-2 text-xs text-muted-foreground">{exam==='mdcat'?'Matching key unavailable':'No verified official key'}</span>}
        </div>
      </article>)}</div>
    </section>)}
  </main>;
}
