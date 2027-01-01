/*! PIEAS latest published official 2026 HSSC variants. Subject-level quotas only; authored topic categories are editorial. */
export const PIEAS_VERSION='pieas-2026';
export const PIEAS_SOURCE='https://admissions.pieas.edu.pk/Admissions/Contents/Information%20leaflet%20BS-Programs-Updated_02012026.pdf#page=3';
export const PIEAS_DURATION_SECONDS=10800;
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const PIEAS_SUBJECTS=["english","mathematics-hssc","mathematics-ssc","physics-hssc","physics-ssc","chemistry-hssc","computer-science-hssc"] as const;
export type PIEASSubject=typeof PIEAS_SUBJECTS[number];
export type PIEASGrade=9|10|11|12;
export const SUBJECT_LABELS:Record<PIEASSubject,string>={"english":"English","mathematics-hssc":"Mathematics (HSSC)","mathematics-ssc":"Mathematics (SSC)","physics-hssc":"Physics (HSSC)","physics-ssc":"Physics (SSC)","chemistry-hssc":"Chemistry (HSSC)","computer-science-hssc":"Computer Science (HSSC)"};
const ENGLISH_CHAPTERS=['Reading Comprehension','Vocabulary','Language Structure and Correct Usage'];
export function validGrade(subject:PIEASSubject,grade:number):grade is PIEASGrade{return subject.endsWith('-ssc')?[9,10].includes(grade):[11,12].includes(grade);}
export function validChapter(subject:PIEASSubject,chapter:string){return PIEAS_SUBJECTS.includes(subject)&&typeof chapter==='string'&&chapter.trim().length>0&&chapter.length<=150&&(subject!=='english'||ENGLISH_CHAPTERS.includes(chapter));}
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:PIEASSubject;chapter:null;quota:number};
const req=(subject:PIEASSubject,quota:number):Requirement=>({subject,chapter:null,quota});
export const PIEAS_VARIANTS=[
 {id:'pieas-pre-engineering',label:'PIEAS · Pre-Engineering',defaultCount:100,mockCounts:[100],defaultDurationMinutes:180,requirements:[req('english',10),req('mathematics-hssc',30),req('physics-hssc',30),req('chemistry-hssc',30)]},
 {id:'pieas-pre-medical',label:'PIEAS · Pre-Medical',defaultCount:100,mockCounts:[100],defaultDurationMinutes:180,requirements:[req('english',10),req('mathematics-ssc',30),req('physics-hssc',30),req('chemistry-hssc',30)]},
 {id:'pieas-ics',label:'PIEAS · ICS (Maths, Physics, Computer Science)',defaultCount:100,mockCounts:[100],defaultDurationMinutes:180,requirements:[req('english',10),req('mathematics-hssc',30),req('physics-hssc',30),req('computer-science-hssc',30)]},
 {id:'pieas-science-general',label:'PIEAS · Science General with Maths',defaultCount:100,mockCounts:[100],defaultDurationMinutes:180,requirements:[req('english',10),req('mathematics-hssc',60),req('physics-ssc',30)]},
] as const;
export type PIEASVariant=typeof PIEAS_VARIANTS[number]['id'];
export const getCombination=(id:unknown)=>PIEAS_VARIANTS.find(v=>v.id===id);
export function mockRequirements(id:unknown,count?:number):Requirement[]|null{
 const c=getCombination(id);if(!c||(count!==undefined&&count!==c.defaultCount))return null;return [...c.requirements];
}
export const PIEAS_COMBINATIONS=PIEAS_VARIANTS;
export const PIEAS_BLUEPRINT={version:PIEAS_VERSION,examCode:'pieas',durationSeconds:PIEAS_DURATION_SECONDS,questions:100,marksCorrect:1,marksIncorrect:0,marksBlank:0,source:PIEAS_SOURCE,combinations:PIEAS_VARIANTS,editorial:false,officialTiming:true,essaySeparate:false} as const;
export const validCaseGroupId=(s:unknown):s is string => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s);
export type EntryQuestion={id:string;subject:PIEASSubject;chapter:string;topicId:string;grade:PIEASGrade;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;caseGroupId?:string};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:PIEASSubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string;marksIncorrect:number};
export type EntryTopic={id:string;subject:PIEASSubject;label:string;grade:PIEASGrade;count:number;independentCount:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<PIEASSubject,number>;independentCounts:Record<PIEASSubject,number>;requirements:Record<string,{subject:PIEASSubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
