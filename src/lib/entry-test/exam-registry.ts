import {ECAT_BLUEPRINT,ECAT_SUBJECTS,SUBJECT_LABELS as ECAT_LABELS} from './official';
import {MDCAT_BLUEPRINT,MDCAT_SUBJECTS,MDCAT_COMBINATIONS,SUBJECT_LABELS as MDCAT_LABELS} from '@/lib/mdcat/official';
import {NAT_BLUEPRINT,NAT_SUBJECTS,SUBJECT_LABELS as NAT_LABELS} from '@/lib/nat/official';
import {NET_BLUEPRINT,NET_SUBJECTS,SUBJECT_LABELS as NET_LABELS} from '@/lib/net/official';
import {FAST_BLUEPRINT,FAST_SUBJECTS,SUBJECT_LABELS as FAST_LABELS} from '@/lib/fast/official';
import {USAT_BLUEPRINT,USAT_SUBJECTS,SUBJECT_LABELS as USAT_LABELS} from '@/lib/usat/official';
import {LAT_BLUEPRINT,LAT_SUBJECTS,SUBJECT_LABELS as LAT_LABELS} from '@/lib/lat/official';
import {GIKI_BLUEPRINT,GIKI_SUBJECTS,SUBJECT_LABELS as GIKI_LABELS} from '@/lib/giki/official';
import {PIEAS_BLUEPRINT,PIEAS_SUBJECTS,SUBJECT_LABELS as PIEAS_LABELS} from '@/lib/pieas/official';
import {IBA_BLUEPRINT,IBA_SUBJECTS,SUBJECT_LABELS as IBA_LABELS} from '@/lib/iba/official';
export const ENTRY_EXAMS=['ecat','mdcat','nat','net','fast','usat','lat','giki','pieas','iba'] as const;
export type EntryExam=typeof ENTRY_EXAMS[number];
export const ENTRY_EXAM_NAV={
 ecat:{label:'ECAT',path:'/entry-test',subjects:ECAT_SUBJECTS,labels:ECAT_LABELS,action:'entry-ecat',pastPapers:true,passageSize:10},
 mdcat:{label:'MDCAT',path:'/entry-test/mdcat',subjects:MDCAT_SUBJECTS,labels:MDCAT_LABELS,action:'entry-mdcat',pastPapers:true,passageSize:0},
 nat:{label:'NAT-I',path:'/entry-test/nat',subjects:NAT_SUBJECTS,labels:NAT_LABELS,action:'entry-nat',pastPapers:false,passageSize:5},
 net:{label:'NUST NET',path:'/entry-test/net',subjects:NET_SUBJECTS,labels:NET_LABELS,action:'entry-net',pastPapers:false,passageSize:0},
 fast:{label:'FAST NU',path:'/entry-test/fast',subjects:FAST_SUBJECTS,labels:FAST_LABELS,action:'entry-fast',pastPapers:false,passageSize:0},
 usat:{label:'HEC USAT',path:'/entry-test/usat',subjects:USAT_SUBJECTS,labels:USAT_LABELS,action:'entry-usat',pastPapers:false,passageSize:0},
 lat:{label:'HEC LAT',path:'/entry-test/lat',subjects:LAT_SUBJECTS,labels:LAT_LABELS,action:'entry-lat',pastPapers:false,passageSize:0},
 giki:{label:'GIKI',path:'/entry-test/giki',subjects:GIKI_SUBJECTS,labels:GIKI_LABELS,action:'entry-giki',pastPapers:false,passageSize:0},
 iba:{label:'IBA',path:'/entry-test/iba',subjects:IBA_SUBJECTS,labels:IBA_LABELS,action:'entry-iba',pastPapers:false,passageSize:0},
 pieas:{label:'PIEAS',path:'/entry-test/pieas',subjects:PIEAS_SUBJECTS,labels:PIEAS_LABELS,action:'entry-pieas',pastPapers:false,passageSize:0},
} as const;
export function resolveEntryExam(code:unknown):EntryExam{return ENTRY_EXAMS.find(x=>x===code)||'ecat';}
export function examDefinitions(){
 return [
  {...ECAT_BLUEPRINT,examCode:'ecat',combinations:ECAT_BLUEPRINT.combinations.map(c=>({id:c.id,label:c.label,requirements:c.subjects.map(subject=>({subject,chapter:null,quota:ECAT_BLUEPRINT.quotas[subject]}))}))},
  {...MDCAT_BLUEPRINT,examCode:'mdcat',combinations:MDCAT_COMBINATIONS.map(c=>({id:c.id,label:c.label,requirements:c.subjects.map(subject=>({subject,chapter:null,quota:MDCAT_BLUEPRINT.quotas[subject]}))}))},
  {...NAT_BLUEPRINT,examCode:'nat'},
  {...NET_BLUEPRINT,examCode:'net'},
  {...FAST_BLUEPRINT,examCode:'fast'},
  {...USAT_BLUEPRINT,examCode:'usat'},
  {...LAT_BLUEPRINT,examCode:'lat'},
  {...GIKI_BLUEPRINT,examCode:'giki'},
  {...PIEAS_BLUEPRINT,examCode:'pieas'},
  {...IBA_BLUEPRINT,examCode:'iba'},
 ].map(b=>({examCode:b.examCode,version:b.version,source:b.source,durationSeconds:b.durationSeconds,questions:b.questions,marksCorrect:b.marksCorrect,marksIncorrect:b.marksIncorrect,marksBlank:b.marksBlank,combinations:b.combinations,...(b.examCode==='fast'?{editorial:true,officialTiming:false,calculatorAllowed:false,essaySeparate:true}:b.examCode==='usat'?{editorial:false,officialTiming:true,essaySeparate:true,essayMinutes:40,essayMarks:25}:b.examCode==='lat'?{editorial:false,officialTiming:true,essaySeparate:true,essayMinutes:40,essayMarks:25,essayMaxWords:200}:b.examCode==='giki'?{editorial:true,officialTiming:false,essaySeparate:false}:b.examCode==='pieas'?{editorial:false,officialTiming:true,essaySeparate:false}:b.examCode==='iba'?{editorial:true,officialTiming:false,essaySeparate:false}:{}),...ENTRY_EXAM_NAV[b.examCode as EntryExam]}));
}
