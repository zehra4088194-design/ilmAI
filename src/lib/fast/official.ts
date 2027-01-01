// FAST publishes undergraduate section weights and negative marking, but not exact
// question counts, duration or deduction rate here. All simulations below are editorial.
export const FAST_VERSION='fast-nu-2027-practice';
export const FAST_SOURCE='https://www.nu.edu.pk/Admissions/TestPattern';
export const FAST_DURATION_SECONDS=0; // no asserted official duration; default untimed
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const FAST_SUBJECTS=['english','analytical','basic-math','advanced-math'] as const;
export type FASTSubject=typeof FAST_SUBJECTS[number];
export const SUBJECT_LABELS:Record<FASTSubject,string>={english:'English',analytical:'Analytical Skills & IQ','basic-math':'Basic Mathematics','advanced-math':'Advanced Mathematics'};
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:FASTSubject;chapter:null;quota:number};
const req=(subject:FASTSubject,quota:number):Requirement=>({subject,chapter:null,quota});
export const FAST_VARIANTS=[
 {id:'fast-computing-engineering',label:'FAST · BS Computing / Engineering',defaultCount:100,mockCounts:[40,60,80,100],essayWeight:0,weights:{english:10,analytical:20,'basic-math':20,'advanced-math':50},requirements:[req('english',10),req('analytical',20),req('basic-math',20),req('advanced-math',50)]},
 {id:'fast-business',label:'FAST · BBA / BS AF, BA, FinTech',defaultCount:85,mockCounts:[34,51,68,85],essayWeight:15,weights:{english:10,analytical:25,'basic-math':50,essay:15},requirements:[req('english',10),req('analytical',25),req('basic-math',50)]},
] as const;
export type FASTVariant=typeof FAST_VARIANTS[number]['id'];
export const getCombination=(id:unknown)=>FAST_VARIANTS.find(v=>v.id===id);
export function mockRequirements(id:unknown,count?:number):Requirement[]|null{
 const c=getCombination(id);if(!c)return null;
 const n=count??c.defaultCount;
 if(!(c.mockCounts as readonly number[]).includes(n))return null;
 return c.requirements.map(r=>({...r,quota:r.quota*n/c.defaultCount}));
}
export const FAST_COMBINATIONS=FAST_VARIANTS;
export const FAST_BLUEPRINT={version:FAST_VERSION,examCode:'fast',durationSeconds:FAST_DURATION_SECONDS,questions:100,marksCorrect:1,marksIncorrect:-.25,marksBlank:0,source:FAST_SOURCE,combinations:FAST_VARIANTS,editorial:true,officialTiming:false,calculatorAllowed:false,essaySeparate:true} as const;
export const validCaseGroupId=(s:unknown):s is string => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s);
export type EntryQuestion={id:string;subject:FASTSubject;chapter:string;topicId:string;grade:11|12;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;caseGroupId?:string};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:FASTSubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string;marksIncorrect:number};
export type EntryTopic={id:string;subject:FASTSubject;label:string;grade:11|12;count:number;independentCount:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<FASTSubject,number>;independentCounts:Record<FASTSubject,number>;requirements:Record<string,{subject:FASTSubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
