'use client';
import {useState} from 'react';
type Subject={id:string;name:string;grade_levels?:string[];boards?:string[]};
type Candidate={id:string;title:string;chapterId:string;chapterTitle:string};
type Preview={questions:number;topics:number;chapters:number;reviewCount:number;inquisitiveCount:number;counts:{mcq:number;short:number;long:number};files:{filename:string;chapter:number;chapterTitle:string;sourceType:string;count:number;candidates:Candidate[]}[]};
const field='w-full rounded-lg border bg-background p-2';
const button='rounded-lg border px-3 py-2 disabled:opacity-50';
export function SourceBankUpload({subjects,onImported}:{subjects:Subject[];onImported:(id:string,message:string)=>void}){
 const [raw,setRaw]=useState(''),[fileName,setFileName]=useState(''),[subjectId,setSubjectId]=useState(''),[title,setTitle]=useState(''),[grade,setGrade]=useState(''),[board,setBoard]=useState('');
 const [preview,setPreview]=useState<Preview|null>(null),[links,setLinks]=useState<Record<string,string>>({}),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const subject=subjects.find(s=>s.id===subjectId);
 const invalidate=()=>{setPreview(null);setLinks({});setConfirm(false);setMessage('');};
 const book={title,subjectId,grade,board};
 async function send(action:'previewSource'|'replaceSource'){
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/admin/syllabus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,raw,book,links,confirm})});
   const data=await response.json();if(!response.ok)throw Error(data.error||'Import failed');
   if(action==='previewSource'){
    setPreview(data);setLinks(Object.fromEntries((data as Preview).files.filter(f=>f.candidates.length===1).map(f=>[f.filename,f.candidates[0]!.id])));setConfirm(false);
   }else{onImported(data.bookId,`Imported ${data.questions} source records, ${data.nodes} nodes and ${data.files} resource links. Retired older records are excluded; review and enable the new content.`);setPreview(null);setRaw('');setFileName('');setConfirm(false);}
  }catch(e){setMessage(e instanceof Error?e.message:'Unable to process file');}
  finally{setBusy(false);}
 }
 const complete=!!preview&&preview.files.every(f=>!!links[f.filename])&&new Set(Object.values(links)).size===preview.files.length;
 return <section className="rounded-xl border bg-card p-4 space-y-4">
  <header><h2 className="font-semibold">Source question bank (.txt)</h2><p className="text-sm text-muted-foreground">Preview the complete categorized question bank. Every original occurrence keeps its own topic, source filename, line range, wording and answer. Textbook reference material is not re-imported as questions.</p></header>
  <div className="grid gap-3 sm:grid-cols-2">
   <label>Subject<select className={field} disabled={busy} value={subjectId} onChange={e=>{setSubjectId(e.target.value);setGrade('');setBoard('');invalidate();}}><option value="">Select subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   <label>Class<select className={field} disabled={busy} value={grade} onChange={e=>{setGrade(e.target.value);invalidate();}}><option value="">Select class</option>{(subject?.grade_levels??[]).filter(g=>/^GRADE_(9|10|11|12)$/.test(g)).map(g=><option key={g} value={g}>{g.replace('GRADE_','Class ')}</option>)}</select></label>
   <label>Board<select className={field} disabled={busy} value={board} onChange={e=>{setBoard(e.target.value);invalidate();}}><option value="">Select board</option>{(subject?.boards??[]).map(b=><option key={b} value={b}>{b}</option>)}</select></label>
   <label>Book title<input className={field} disabled={busy} value={title} onChange={e=>{setTitle(e.target.value);invalidate();}} placeholder="Exact existing book title for replacement" /></label>
  </div>
  <label className="block">Question bank TXT<input className={field} type="file" accept=".txt,text/plain" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];invalidate();setRaw('');setFileName('');if(file){if(file.size>10_000_000){setMessage('TXT exceeds 10 MB.');return;}try{setRaw(await file.text());setFileName(file.name);}catch{setMessage('Unable to read TXT file');}}}} /></label>
  {fileName&&<p className="text-xs text-muted-foreground break-all">{fileName}</p>}
  <button className={button} disabled={busy||!raw||!subjectId||!grade||!board||!title.trim()} onClick={()=>void send('previewSource')}>Preview source &amp; resource mappings</button>
  {message&&<p role="alert" className="text-sm">{message}</p>}
  {preview&&<div className="space-y-3 rounded-lg border p-3">
   <p className="font-medium">{preview.questions} records · {preview.chapters} chapters · {preview.topics} headings · {preview.files.length} source files</p>
   <p className="text-sm">{preview.counts.mcq} MCQs · {preview.counts.short} shorts · {preview.counts.long} longs (including {preview.inquisitiveCount} inquisitive). {preview.reviewCount} records have review flags.</p>
   <p className="text-sm text-muted-foreground">Confirm the exact existing resource for each original file. Ambiguous or missing links must be resolved before replacement. Original source type may differ from the final question category.</p>
   <div className="max-h-[36rem] overflow-auto space-y-2">{preview.files.map(f=><label className="block rounded border p-2 text-sm" key={f.filename}><span className="font-medium break-all">{f.filename}</span><span className="block text-xs text-muted-foreground">Chapter {f.chapter}: {f.chapterTitle} · {f.sourceType} source · {f.count} records</span><select className={field} value={links[f.filename]||''} disabled={busy} onChange={e=>{setLinks(l=>({...l,[f.filename]:e.target.value}));setConfirm(false);}}><option value="">{f.candidates.length?'Choose exact resource':'No matching resource — resolve in Library first'}</option>{f.candidates.map(c=><option key={c.id} value={c.id}>{c.chapterTitle} — {c.title}</option>)}</select></label>)}</div>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirm} disabled={busy||!complete} onChange={e=>setConfirm(e.target.checked)}/> I verified these mappings and want to replace this exact book&apos;s active bank. Missing old records will be retired, not deleted. New/changed records require approval; disabled topics stay skipped.</label>
   <button className={button} disabled={busy||!complete||!confirm} onClick={()=>void send('replaceSource')}>Replace question bank</button>
  </div>}
 </section>;
}
