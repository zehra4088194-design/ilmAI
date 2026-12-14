'use client';

import { useEffect,useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { clonePaper,recalculatePaper,editMcq,editWritten,draftErrors,writtenSections,sectionLabels,sectionLimits,type WrittenSection } from '@/lib/teacher/paper-draft';
import type { Paper,Question,Mcq } from './types';
import type { SyllabusQuestion } from '@/lib/syllabus/policy';
import { bankMcq,bankWritten,bankSection,draftBankIds } from '@/lib/teacher/paper-bank-policy';
import { TestPaper } from './TestPaper';

export function PaperEditor({ original,onSaved,onDirty }: { original:Paper;onSaved:()=>void;onDirty:(value:boolean)=>void }) {
 const [draft,setDraft]=useState(()=>clonePaper(original.editorDraft??original));
 const [preview,setPreview]=useState(false);
 const [dirty,setDirty]=useState(false);
 const [saving,setSaving]=useState(false);
 const [notice,setNotice]=useState('');
 const [sourceId,setSourceId]=useState(original.testId??null);
 const [bankType,setBankType]=useState<SyllabusQuestion['question_type']>('mcq');
 const [bankSearch,setBankSearch]=useState('');
 const [bankRows,setBankRows]=useState<SyllabusQuestion[]>([]);
 const [bankPage,setBankPage]=useState(0);
 const [bankTotal,setBankTotal]=useState(0);
 const [bankBusy,setBankBusy]=useState(false);
 const [bankMessage,setBankMessage]=useState('');
 async function loadBank(page=0){
  if(!sourceId||bankBusy)return;setBankBusy(true);setBankMessage('');setBankRows([]);
  try{const r=await fetch('/api/teacher/tests/'+encodeURIComponent(sourceId)+'/bank?'+new URLSearchParams({type:bankType,q:bankSearch,page:String(page)}),{cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error||'Bank unavailable');setBankRows(j.questions||[]);setBankTotal(j.total||0);setBankPage(j.page||0);if(!j.questions?.length)setBankMessage('No matching approved questions.');}catch(e){setBankMessage(e instanceof Error?e.message:'Bank unavailable');}finally{setBankBusy(false);}
 }
 function addBankQuestion(q:SyllabusQuestion){
  if(draftBankIds(draft).includes(q.id))return;
  if(q.question_type==='mcq'){if(draft.mcqs.length>=100)return;update(p=>({...p,mcqs:[...p.mcqs,bankMcq(q)]}));return;}
  const k=bankSection[q.question_type];if(!k||draft[k].length>=sectionLimits[k])return;update(p=>({...p,[k]:[...p[k],bankWritten(q)]}));
 }
 useEffect(()=>{onDirty(dirty);},[dirty,onDirty]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 async function save(){if(!sourceId||saving)return;setSaving(true);setNotice('');try{const response=await fetch('/api/teacher/tests/'+encodeURIComponent(sourceId)+'/drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});const data=await response.json();if(!response.ok)throw Error(data.error||'Could not save draft');setSourceId(data.id);setDirty(false);setNotice('New private revision saved. Original paper unchanged.');onSaved();}catch(e){setNotice(e instanceof Error?e.message:'Could not save draft');}finally{setSaving(false);}}
 const update=(fn:(p:Paper)=>Paper)=>{setDraft(p=>recalculatePaper({...fn(p),teacherDraft:true}));setDirty(true);setPreview(false);};
 const errors=draftErrors(draft);
 function patchMcq(i:number,patch:Partial<Mcq>){update(p=>({...p,mcqs:p.mcqs.map((q,j)=>j===i?editMcq(q,patch):q)}));}
 function patchWritten(k:WrittenSection,i:number,patch:Partial<Question>){update(p=>({...p,[k]:p[k].map((q,j)=>i===j?editWritten(q,patch):q)}));}
 function addWritten(k:WrittenSection){update(p=>({...p,[k]:[...p[k],{q:'',marks:3,modelAnswer:'',keyPoints:[],teacherEdited:true}]}));}
 function move<T>(list:T[],i:number,d:number){const next=list.slice();const j=i+d;if(j>=0&&j<next.length)[next[i],next[j]]=[next[j],next[i]];return next;}
 function reset(){if(!dirty||window.confirm('Discard edits and restore the original generated paper?')){setDraft(clonePaper(original));setDirty(true);setPreview(false);}}
 return <section className="space-y-4">
  <div className="space-y-4 rounded-xl border bg-card p-4 print:hidden">
   <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-bold">Edit your test paper</h2><p className="text-xs text-muted-foreground">Private working copy. The approved question bank and original saved paper are unchanged. Save a new private revision without overwriting your original. Customized papers are PDF-only.</p></div><div className="font-semibold">{draft.totalMarks} marks</div></div>
   <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Paper title<Input maxLength={120} value={draft.title} onChange={e=>update(p=>({...p,title:e.target.value}))}/></label><label className="text-sm">Time (minutes)<Input type="number" min={1} max={240} value={draft.timeAllowed} onChange={e=>update(p=>({...p,timeAllowed:Number(e.target.value)}))}/></label></div>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.includeAnswerKey} onChange={e=>update(p=>({...p,includeAnswerKey:e.target.checked}))}/>Include reviewed teacher answer key in PDF</label>
   {sourceId&&original.syllabusBookId&&<div className="space-y-3 rounded-lg border p-3">
    <h3 className="font-semibold">Add from approved question bank</h3><p className="text-xs text-muted-foreground">Only active questions from the original selected book, chapters and topic are available. A copy is added to your private draft.</p>
    <div className="grid gap-2 sm:grid-cols-3"><select aria-label="Bank question type" className="rounded-md border bg-background p-2 text-sm" value={bankType} disabled={bankBusy} onChange={e=>{setBankType(e.target.value as SyllabusQuestion['question_type']);setBankRows([]);setBankTotal(0);setBankPage(0);}}>{['mcq','short','long','numerical'].map(t=><option key={t} value={t}>{t.toUpperCase()}</option>)}</select><Input aria-label="Search approved question text" placeholder="Search question text" value={bankSearch} disabled={bankBusy} onChange={e=>{setBankSearch(e.target.value);setBankRows([]);setBankTotal(0);setBankPage(0);}}/><Button variant="outline" disabled={bankBusy} onClick={()=>void loadBank()}>{bankBusy?'Loading…':'Search bank'}</Button></div>
    {bankMessage&&<p role="status" className="text-sm">{bankMessage}</p>}
    {bankRows.length>0&&<div className="max-h-96 space-y-2 overflow-auto">{bankRows.map(q=>{const added=draftBankIds(draft).includes(q.id),full=q.question_type==='mcq'?draft.mcqs.length>=100:draft[bankSection[q.question_type]].length>=sectionLimits[bankSection[q.question_type]];return <div key={q.id} className="flex items-start justify-between gap-2 rounded-md border p-2 text-sm"><div><p dir="auto" className="whitespace-pre-wrap">{q.question_text}</p><p className="text-xs text-muted-foreground">{q.marks} mark(s)</p></div><Button variant="outline" size="sm" disabled={added||full} onClick={()=>addBankQuestion(q)}>{added?'Added':full?'Section full':'Add'}</Button></div>;})}</div>}
    {bankTotal>25&&<div className="flex items-center justify-between text-xs"><Button size="sm" variant="outline" disabled={bankBusy||bankPage===0} onClick={()=>void loadBank(bankPage-1)}>Previous</Button><span>{bankPage+1} / {Math.ceil(bankTotal/25)}</span><Button size="sm" variant="outline" disabled={bankBusy||(bankPage+1)*25>=bankTotal} onClick={()=>void loadBank(bankPage+1)}>Next</Button></div>}
   </div>}
   <div className="space-y-3"><div className="flex items-center justify-between"><h3 className="font-semibold">MCQs ({draft.mcqs.length})</h3><Button type="button" variant="outline" size="sm" disabled={draft.mcqs.length>=100} onClick={()=>update(p=>({...p,mcqs:[...p.mcqs,{q:'',opts:['','','',''],correct:-1,exp:'',teacherEdited:true}]}))}>Add MCQ</Button></div>
    {draft.mcqs.map((q,i)=><div key={i} className="space-y-2 rounded-lg border p-3"><div className="flex flex-wrap items-center gap-2 text-sm"><strong>Question {i+1}</strong>{q.teacherEdited&&<span className="text-xs text-muted-foreground">Teacher edited</span>}<Button size="sm" variant="outline" disabled={!i} onClick={()=>update(p=>({...p,mcqs:move(p.mcqs,i,-1)}))}>Up</Button><Button size="sm" variant="outline" disabled={i===draft.mcqs.length-1} onClick={()=>update(p=>({...p,mcqs:move(p.mcqs,i,1)}))}>Down</Button><Button size="sm" variant="outline" onClick={()=>update(p=>({...p,mcqs:p.mcqs.filter((_,j)=>i!==j)}))}>Remove</Button></div>
     <Textarea aria-label={'MCQ '+(i+1)} value={q.q} maxLength={1000} onChange={e=>patchMcq(i,{q:e.target.value})}/>
     {q.opts.map((o,j)=><label key={j} className="flex items-center gap-2 text-sm"><input type="radio" name={'answer-'+i} checked={q.correct===j} onChange={()=>patchMcq(i,{correct:j})}/>{String.fromCharCode(65+j)}<Input aria-label={'Option '+String.fromCharCode(65+j)} value={o} maxLength={300} onChange={e=>patchMcq(i,{opts:q.opts.map((v,k)=>k===j?e.target.value:v)})}/></label>)}
     <label className="text-xs">Explanation<Textarea value={q.exp} maxLength={1000} onChange={e=>patchMcq(i,{exp:e.target.value})}/></label>
    </div>)}
   </div>
   {writtenSections.map(k=><div key={k} className="space-y-3 border-t pt-3"><div className="flex items-center justify-between"><h3 className="font-semibold">{sectionLabels[k]} ({draft[k].length})</h3><Button size="sm" variant="outline" disabled={draft[k].length>=sectionLimits[k]} onClick={()=>addWritten(k)}>Add question</Button></div>
    {draft[k].map((q,i)=><div key={i} className="space-y-2 rounded-lg border p-3"><div className="flex flex-wrap items-center gap-2 text-sm"><strong>Question {i+1}</strong>{q.teacherEdited&&<span className="text-xs text-muted-foreground">Teacher edited</span>}<Button size="sm" variant="outline" disabled={!i} onClick={()=>update(p=>({...p,[k]:move(p[k],i,-1)}))}>Up</Button><Button size="sm" variant="outline" disabled={i===draft[k].length-1} onClick={()=>update(p=>({...p,[k]:move(p[k],i,1)}))}>Down</Button><Button size="sm" variant="outline" onClick={()=>update(p=>({...p,[k]:p[k].filter((_,j)=>i!==j)}))}>Remove</Button></div>
     <Textarea aria-label={sectionLabels[k]+' '+(i+1)} value={q.q} maxLength={3000} onChange={e=>patchWritten(k,i,{q:e.target.value})}/>
     <label className="text-xs">Marks<Input type="number" min={1} max={100} disabled={!!q.parts?.length} value={q.marks} onChange={e=>patchWritten(k,i,{marks:Number(e.target.value),teacherEdited:true})}/></label>
     {(q.parts??[]).map((part,j)=><div key={j} className="space-y-2 rounded-md border p-2"><div className="flex items-center justify-between text-sm">Part ({String.fromCharCode(97+j)})<Button size="sm" variant="outline" onClick={()=>patchWritten(k,i,{parts:q.parts!.filter((_,a)=>a!==j),teacherEdited:true,modelAnswer:'',keyPoints:[]})}>Remove part</Button></div><Textarea aria-label={'Part '+(j+1)} value={part.q} maxLength={2000} onChange={e=>patchWritten(k,i,{parts:q.parts!.map((v,a)=>a===j?{...v,q:e.target.value,answer:''}:v),teacherEdited:true,modelAnswer:'',keyPoints:[]})}/><label className="text-xs">Part marks<Input type="number" min={1} max={50} value={part.marks} onChange={e=>patchWritten(k,i,{parts:q.parts!.map((v,a)=>a===j?{...v,marks:Number(e.target.value)}:v),teacherEdited:true})}/></label><label className="text-xs">Part answer<Textarea value={part.answer} maxLength={3000} onChange={e=>patchWritten(k,i,{parts:q.parts!.map((v,a)=>a===j?{...v,answer:e.target.value}:v),teacherEdited:true})}/></label></div>)}
     <Button size="sm" variant="outline" disabled={(q.parts?.length??0)>=12} onClick={()=>patchWritten(k,i,{parts:[...(q.parts??[]),{q:'',marks:1,answer:''}],teacherEdited:true,modelAnswer:'',keyPoints:[]})}>Add part / juz</Button>
     <label className="text-xs">Model answer<Textarea value={q.modelAnswer} maxLength={3000} onChange={e=>patchWritten(k,i,{modelAnswer:e.target.value})}/></label>
    </div>)}
   </div>)}
   {errors.length>0&&<div role="alert" className="rounded-lg border p-3 text-sm text-muted-foreground">{errors.slice(0,5).map(e=><p key={e}>{e}</p>)}{errors.length>5&&<p>And {errors.length-5} more.</p>}</div>}
   <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={reset}>Restore original</Button><Button variant="outline" disabled={!sourceId||saving||!dirty} onClick={()=>void save()}>{saving?'Saving…':'Save new revision'}</Button><Button disabled={errors.length>0} onClick={()=>setPreview(true)}>Preview final paper</Button>{preview&&<Button disabled={errors.length>0} onClick={()=>window.print()}>Print / Save PDF</Button>}</div>
   {notice&&<p role="status" className="text-sm">{notice}</p>}
   {!sourceId&&<p className="text-xs text-muted-foreground">Original could not be saved on the server. You can edit and print, but cloud revisions are unavailable.</p>}
  </div>
  {preview&&errors.length===0&&<TestPaper paper={draft}/>}
 </section>;
}
