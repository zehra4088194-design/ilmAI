/** Current GIKI syllabus scope; editorial simulations, not a claim of 2027 official timing/count/scoring. */
export const GIKI_VERSION='giki-2027-practice';
export const GIKI_SOURCE='https://giki.edu.pk/admissions/admissions-undergraduates/undergraduate-admission-test-syllabus/';
export const GIKI_SAMPLE_SOURCE='https://giki.edu.pk/wp-content/uploads/2019/10/SAMPAPER2013.pdf';
export const GIKI_DURATION_SECONDS=0;
export {ENTRY_MAX_CUSTOM_MINUTES} from '@/lib/entry-test/official';
export const GIKI_SUBJECTS=['mathematics','physics','management-mathematics','english'] as const;
export type GIKISubject=typeof GIKI_SUBJECTS[number];
export const SUBJECT_LABELS:Record<GIKISubject,string>={mathematics:'Engineering Mathematics',physics:'Physics','management-mathematics':'Management Mathematics',english:'English'};
export const GIKI_CHAPTERS:Record<GIKISubject,readonly string[]>={
 mathematics:['Number Systems, Set Theory, Functions','Quadratic Equations','Sequence & Series','Mathematical Induction','Trigonometry','Differential Calculus','Integral Calculus','Analytic Geometry','Vectors'],
 physics:['Measurements & Vectors','Motion & Work','Waves & Oscillation','Optics','Heat & Thermodynamics','Electricity','Modern Physics'],
 'management-mathematics':['Basic Arithmetic Concepts','Basic Algebra','Coordinate Geometry','Statistics and Probability','Basic Calculus','Miscellaneous'],
 english:['Reading Comprehension','Vocabulary','Language Structure and Correct Usage']
};
export const DIFFICULTIES=['easy','moderate','difficult'] as const;
export type Difficulty=typeof DIFFICULTIES[number];
export type Requirement={subject:GIKISubject;chapter:null;quota:number};
const req=(subject:GIKISubject,quota:number):Requirement=>({subject,chapter:null,quota});
export const GIKI_VARIANTS=[
 {id:'giki-engineering-computing',label:'GIKI · Engineering / Computing practice',defaultCount:80,mockCounts:[80],defaultDurationMinutes:120,requirements:[req('mathematics',30),req('physics',30),req('english',20)]},
 {id:'giki-management',label:'GIKI · Management Sciences practice',defaultCount:60,mockCounts:[60],defaultDurationMinutes:null,requirements:[req('management-mathematics',40),req('english',20)]},
] as const;
export type GIKIVariant=typeof GIKI_VARIANTS[number]['id'];
export const getCombination=(id:unknown)=>GIKI_VARIANTS.find(v=>v.id===id);
export function mockRequirements(id:unknown,count?:number):Requirement[]|null{
 const c=getCombination(id);if(!c||(count!==undefined&&count!==c.defaultCount))return null;return [...c.requirements];
}
export function validChapter(subject:GIKISubject,chapter:string){return GIKI_CHAPTERS[subject]?.includes(chapter)??false;}
export const GIKI_COMBINATIONS=GIKI_VARIANTS;
export const GIKI_BLUEPRINT={version:GIKI_VERSION,examCode:'giki',durationSeconds:GIKI_DURATION_SECONDS,questions:80,marksCorrect:1,marksIncorrect:0,marksBlank:0,source:GIKI_SOURCE,combinations:GIKI_VARIANTS,editorial:true,officialTiming:false,calculatorAllowed:false,essaySeparate:false} as const;
export const validCaseGroupId=(s:unknown):s is string => typeof s==='string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s);
export type EntryQuestion={id:string;subject:GIKISubject;chapter:string;topicId:string;grade:11|12;stem:string;options:string[];correctIndex:number;explanation:string;source:string;difficulty:Difficulty;caseGroupId?:string};
export type EntryMode='mock'|'practice';
export type EntryAttempt={id:string;mode:EntryMode;combination:string|null;subject:GIKISubject|null;topic:string|null;version:string;status:'in_progress'|'completed';revision:number;started_at:string;deadline_at:string|null;completed_at:string|null;questions:EntryQuestion[];answers:Record<string,number>;score:number|null;correct_count:number|null;incorrect_count:number|null;skipped_count:number|null};
export type EntryAttemptPublic=Omit<EntryAttempt,'questions'>&{questions:(Pick<EntryQuestion,'subject'|'chapter'|'grade'|'stem'|'options'>&{correctIndex?:number;explanation?:string;source?:string;difficulty?:Difficulty})[];maxMarks:number;serverNow:string;marksIncorrect:number};
export type EntryTopic={id:string;subject:GIKISubject;label:string;grade:11|12;count:number;independentCount:number};
export type EntryCatalogue={topics:EntryTopic[];counts:Record<GIKISubject,number>;independentCounts:Record<GIKISubject,number>;requirements:Record<string,{subject:GIKISubject;chapter:string|null;quota:number;count:number}[]>;mockReady:Record<string,boolean>};
