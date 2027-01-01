export type EntryPortalProfile={role?:unknown;isProfileComplete?:unknown}|null|undefined;
export const isEntryPortalPath=(pathname:string|null|undefined)=>pathname==='/entry-test'||Boolean(pathname?.startsWith('/entry-test/'));
export const canShowEntryPortalSwitch=(profile:EntryPortalProfile)=>profile?.role==='student'&&profile.isProfileComplete===true;
export const entryPortalTab=(tab:string|null|undefined):'prepare'|'progress'=>tab==='progress'?'progress':'prepare';

import {ENTRY_EXAMS,ENTRY_EXAM_NAV,resolveEntryExam} from './exam-registry';
/** Keep examination context when moving between preparation, reading and progress. */
export function entryExamNavigationPath(href:string,pathname:string,examParam:string|null){
 const exam=pathname==='/entry-test/study'?resolveEntryExam(examParam):ENTRY_EXAMS.find(e=>e!=='ecat'&&(pathname===ENTRY_EXAM_NAV[e].path||pathname.startsWith(ENTRY_EXAM_NAV[e].path+'/')))||'ecat';
 if(href==='/entry-test/study?exam=ecat')return '/entry-test/study?exam='+exam;
 if(exam!=='ecat'&&href==='/entry-test')return ENTRY_EXAM_NAV[exam].path;
 if(exam!=='ecat'&&href.startsWith('/entry-test?'))return href.replace('/entry-test?',ENTRY_EXAM_NAV[exam].path+'?');
 return href;
}
