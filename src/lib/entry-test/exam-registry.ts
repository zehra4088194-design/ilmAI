import {ECAT_BLUEPRINT,ECAT_SUBJECTS,SUBJECT_LABELS as ECAT_LABELS} from './official';
import {MDCAT_BLUEPRINT,MDCAT_SUBJECTS,MDCAT_COMBINATIONS,SUBJECT_LABELS as MDCAT_LABELS} from '@/lib/mdcat/official';
import {NAT_BLUEPRINT,NAT_SUBJECTS,SUBJECT_LABELS as NAT_LABELS} from '@/lib/nat/official';
import {NET_BLUEPRINT,NET_SUBJECTS,SUBJECT_LABELS as NET_LABELS} from '@/lib/net/official';
export const ENTRY_EXAMS=['ecat','mdcat','nat','net'] as const;
export type EntryExam=typeof ENTRY_EXAMS[number];
export const ENTRY_EXAM_NAV={
 ecat:{label:'ECAT',path:'/entry-test',subjects:ECAT_SUBJECTS,labels:ECAT_LABELS,action:'entry-ecat',pastPapers:true,passageSize:10},
 mdcat:{label:'MDCAT',path:'/entry-test/mdcat',subjects:MDCAT_SUBJECTS,labels:MDCAT_LABELS,action:'entry-mdcat',pastPapers:true,passageSize:0},
 nat:{label:'NAT-I',path:'/entry-test/nat',subjects:NAT_SUBJECTS,labels:NAT_LABELS,action:'entry-nat',pastPapers:false,passageSize:5},
 net:{label:'NUST NET',path:'/entry-test/net',subjects:NET_SUBJECTS,labels:NET_LABELS,action:'entry-net',pastPapers:false,passageSize:0},
} as const;
export function resolveEntryExam(code:unknown):EntryExam{return ENTRY_EXAMS.find(x=>x===code)||'ecat';}
export function examDefinitions(){
 return [
  {...ECAT_BLUEPRINT,examCode:'ecat',combinations:ECAT_BLUEPRINT.combinations.map(c=>({id:c.id,label:c.label,requirements:c.subjects.map(subject=>({subject,chapter:null,quota:ECAT_BLUEPRINT.quotas[subject]}))}))},
  {...MDCAT_BLUEPRINT,examCode:'mdcat',combinations:MDCAT_COMBINATIONS.map(c=>({id:c.id,label:c.label,requirements:c.subjects.map(subject=>({subject,chapter:null,quota:MDCAT_BLUEPRINT.quotas[subject]}))}))},
  {...NAT_BLUEPRINT,examCode:'nat'},
  {...NET_BLUEPRINT,examCode:'net'},
 ].map(b=>({examCode:b.examCode,version:b.version,source:b.source,durationSeconds:b.durationSeconds,questions:b.questions,marksCorrect:b.marksCorrect,marksIncorrect:b.marksIncorrect,marksBlank:b.marksBlank,combinations:b.combinations,...ENTRY_EXAM_NAV[b.examCode as EntryExam]}));
}
