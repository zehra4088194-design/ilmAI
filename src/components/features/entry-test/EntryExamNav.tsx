import Link from 'next/link';
import {ENTRY_EXAMS,ENTRY_EXAM_NAV,type EntryExam} from '@/lib/entry-test/exam-registry';
export function EntryExamNav({exam,active,secondary,study=false,admin=false}:{exam:EntryExam;active:string;secondary:string;study?:boolean;admin?:boolean}){
 return <nav aria-label={admin?"Exam bank":"Entry exam"} className="flex flex-wrap gap-2">{ENTRY_EXAMS.map(code=>{
  const {label,path}=ENTRY_EXAM_NAV[code],href=study?'/entry-test/study?exam='+code:admin?'/admin'+path:path;
  return code===exam?<span key={code} aria-current="page" className={active}>{label}{study?' notes':admin?' bank':''}</span>:<Link key={code} className={secondary} href={href}>{label}{study?' notes':admin?' bank':''}</Link>;
 })}</nav>;
}
